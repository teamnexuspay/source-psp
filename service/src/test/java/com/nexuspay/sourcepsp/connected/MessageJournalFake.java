package com.nexuspay.sourcepsp.connected;

import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

/** The journal in memory, for unit tests. */
class MessageJournalFake extends MessageJournal {

    private final Map<String, byte[]> rows = new ConcurrentHashMap<>();
    private final AtomicLong seq = new AtomicLong();

    MessageJournalFake() {
        super(null);
    }

    @Override
    public boolean record(String direction, String messageName, String msgId, String uetr, byte[] xml) {
        return rows.putIfAbsent(direction + "|" + messageName + "|" + msgId, xml) == null;
    }

    @Override
    public Optional<byte[]> sent(String msgId) {
        return rows.entrySet().stream().filter(e -> e.getKey().startsWith("SENT|") && e.getKey().endsWith("|" + msgId))
                .map(Map.Entry::getValue).findFirst();
    }

    @Override
    public long nextSequence() {
        return seq.incrementAndGet();
    }
}
