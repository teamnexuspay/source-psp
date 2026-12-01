package com.nexuspay.sourcepsp.connected;

import java.nio.charset.StandardCharsets;
import java.sql.Types;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.SqlParameterValue;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** The message_log table (every ISO 20022 message sent or received) and this PSP's ID sequence. */
@Component
@Connected
public class MessageJournal {

    private final JdbcClient jdbc;

    public MessageJournal(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** False if a message with this Message ID was already recorded in this direction (a duplicate delivery). */
    public boolean record(String direction, String messageName, String msgId, String uetr, byte[] xml) {
        return jdbc.sql("""
                insert into message_log (direction, message_name, msg_id, uetr, xml) values (:d, :n, :m, :u, :x)
                on conflict do nothing""")
                .param("d", direction).param("n", messageName).param("m", msgId)
                .param("u", new SqlParameterValue(Types.OTHER, uetr == null ? null : UUID.fromString(uetr)))
                .param("x", new String(xml, StandardCharsets.UTF_8)).update() == 1;
    }

    /** A message this PSP sent, to send it again. */
    public Optional<byte[]> sent(String msgId) {
        return jdbc.sql("select xml from message_log where direction = 'SENT' and msg_id = :m").param("m", msgId)
                .query(String.class).optional().map(s -> s.getBytes(StandardCharsets.UTF_8));
    }

    public long nextSequence() {
        return jdbc.sql("select nextval('message_seq')").query(Long.class).single();
    }
}
