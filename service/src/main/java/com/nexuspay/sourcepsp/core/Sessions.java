package com.nexuspay.sourcepsp.core;

import java.security.SecureRandom;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Sign-in for the prototype: {@code test}/{@code test} is mock, {@code demo}/{@code demo} is demo, and the users in
 * {@code source-psp.live-users} ({@code name:password}, comma separated; none by default) are live. Sessions are held
 * in memory (one replica) and named by a random token in the {@code PSP_SESSION} cookie.
 */
@Component
public class Sessions {

    public static final String COOKIE = "PSP_SESSION";

    public record Session(String user, Mode mode) { }

    private final Map<String, String> passwords = new HashMap<>();
    private final Map<String, Mode> modes = new HashMap<>();
    private final Map<String, Session> sessions = new ConcurrentHashMap<>();
    private final SecureRandom random = new SecureRandom();

    public Sessions(@Value("${source-psp.live-users:}") String liveUsers) {
        add("test", "test", Mode.MOCK);
        add("demo", "demo", Mode.DEMO);
        for (String entry : liveUsers.split(",")) {
            String[] up = entry.trim().split(":", 2);
            if (up.length == 2 && !up[0].isBlank() && !up[1].isBlank()) {
                add(up[0].trim(), up[1].trim(), Mode.LIVE);
            }
        }
    }

    private void add(String user, String password, Mode mode) {
        passwords.put(user, password);
        modes.put(user, mode);
    }

    /** A new session token, or empty for a wrong user name or password. */
    public Optional<String> signIn(String user, String password) {
        if (user == null || password == null || !password.equals(passwords.get(user.trim()))) {
            return Optional.empty();
        }
        byte[] b = new byte[24];
        random.nextBytes(b);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(b);
        sessions.put(token, new Session(user.trim(), modes.get(user.trim())));
        return Optional.of(token);
    }

    public Optional<Session> find(String token) {
        return token == null ? Optional.empty() : Optional.ofNullable(sessions.get(token));
    }

    public void signOut(String token) {
        if (token != null) {
            sessions.remove(token);
        }
    }
}
