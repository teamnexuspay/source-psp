package com.nexuspay.sourcepsp.connected;

import java.time.Duration;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;
import org.springframework.stereotype.Component;

/** Lookups waiting for an acmt.024 that source-ips-operator delivers instead of answering in the same call. */
@Component
@Connected
public class LookupWaiters {

    private final Map<String, CompletableFuture<byte[]>> waiting = new ConcurrentHashMap<>();

    public CompletableFuture<byte[]> register(String verificationId) {
        return waiting.computeIfAbsent(verificationId, k -> new CompletableFuture<>());
    }

    public Optional<byte[]> await(String verificationId, CompletableFuture<byte[]> f, Duration timeout) {
        try {
            return Optional.of(f.get(timeout.toMillis(), TimeUnit.MILLISECONDS));
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return Optional.empty();
        } catch (Exception e) {
            return Optional.empty();
        } finally {
            waiting.remove(verificationId, f);
        }
    }

    /** False if nobody waits for it (a late answer). */
    public boolean complete(String verificationId, byte[] acmt024) {
        CompletableFuture<byte[]> f = verificationId == null ? null : waiting.remove(verificationId);
        return f != null && f.complete(acmt024);
    }
}
