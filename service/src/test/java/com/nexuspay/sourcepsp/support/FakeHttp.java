package com.nexuspay.sourcepsp.support;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedDeque;
import java.util.concurrent.CopyOnWriteArrayList;

/** A tiny HTTP server standing in for source-ips-operator: records requests, answers by path prefix or a one-shot queue. */
public final class FakeHttp implements AutoCloseable {

    public record Request(String method, String path, Map<String, String> headers, String body) {
        public String header(String name) { return headers.get(name.toLowerCase()); }
    }

    public record Answer(int status, String contentType, String body) {
        public static Answer json(int status, String body) { return new Answer(status, "application/json", body); }
        public static Answer xml(int status, String body) { return new Answer(status, "application/xml", body); }
    }

    private final HttpServer server;
    private final List<Request> received = new CopyOnWriteArrayList<>();
    private final Map<String, Answer> routes = new ConcurrentHashMap<>();
    private final Deque<Answer> queue = new ConcurrentLinkedDeque<>();
    /** When true, connections are dropped without an answer. */
    public volatile boolean down;

    public FakeHttp() {
        try {
            server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
        server.createContext("/", ex -> {
            if (down) {
                ex.close();
                return;
            }
            Map<String, String> h = new HashMap<>();
            ex.getRequestHeaders().forEach((k, v) -> h.put(k.toLowerCase(), v.getFirst()));
            String path = ex.getRequestURI().toString();
            received.add(new Request(ex.getRequestMethod(), path, h, new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8)));
            Answer a = queue.poll();
            if (a == null) {
                a = routes.entrySet().stream().filter(e -> path.startsWith(e.getKey()))
                        .max(java.util.Comparator.comparingInt(e -> e.getKey().length())).map(Map.Entry::getValue)
                        .orElse(Answer.json(202, "{\"status\":\"ACCEPTED_FOR_PROCESSING\"}"));
            }
            byte[] out = a.body().getBytes(StandardCharsets.UTF_8);
            ex.getResponseHeaders().add("Content-Type", a.contentType());
            ex.sendResponseHeaders(a.status(), out.length == 0 ? -1 : out.length);
            if (out.length > 0) {
                ex.getResponseBody().write(out);
            }
            ex.close();
        });
        server.start();
    }

    public String url() { return "http://127.0.0.1:" + server.getAddress().getPort(); }

    public void route(String prefix, Answer a) { routes.put(prefix, a); }

    public void once(Answer a) { queue.add(a); }

    public List<Request> received() { return new ArrayList<>(received); }

    public List<Request> to(String pathPrefix) {
        return received.stream().filter(r -> r.path().startsWith(pathPrefix)).toList();
    }

    public void reset() {
        received.clear();
        routes.clear();
        queue.clear();
        down = false;
    }

    @Override
    public void close() { server.stop(0); }

    public static String resource(String name) {
        try (var in = FakeHttp.class.getResourceAsStream("/operator/" + name)) {
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }
}
