package com.nexuspay.sourcepsp.connected;

import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;
import org.springframework.stereotype.Component;

/**
 * Every ISO 20022 message sent to or received from source-ips-operator, in memory (the prototype's in-memory data):
 * duplicates of a delivery are recognised, and a pacs.008 can be sent again. Also this PSP's ID sequence.
 */
@Component
@Connected
public class MessageJournal {

    private final Map<String, byte[]> messages = new ConcurrentHashMap<>();
    private final AtomicLong sequence = new AtomicLong();

    /** False if a message with this name and Message ID was already recorded in this direction (a duplicate delivery). */
    public boolean record(String direction, String messageName, String msgId, String uetr, byte[] xml) {
        return messages.putIfAbsent(direction + "|" + messageName + "|" + msgId, xml) == null;
    }

    /** A message this PSP sent, to send it again. */
    public Optional<byte[]> sent(String msgId) {
        return messages.entrySet().stream().filter(e -> e.getKey().startsWith("SENT|") && e.getKey().endsWith("|" + msgId))
                .map(Map.Entry::getValue).findFirst();
    }

    public long nextSequence() {
        return sequence.incrementAndGet();
    }
}
