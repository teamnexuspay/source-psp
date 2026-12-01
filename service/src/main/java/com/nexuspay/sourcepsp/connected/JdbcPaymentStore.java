package com.nexuspay.sourcepsp.connected;

import com.nexuspay.sourcepsp.core.Money;
import com.nexuspay.sourcepsp.payments.PaymentService.Payment;
import com.nexuspay.sourcepsp.payments.PaymentStore;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.sql.Types;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.SqlParameterValue;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Payment records in PostgreSQL. */
@Component
@Connected
public class JdbcPaymentStore implements PaymentStore {

    private final JdbcClient jdbc;

    public JdbcPaymentStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void save(Payment p, String msgId, boolean accepted) {
        jdbc.sql("""
                insert into payment (uetr, account_id, status, display_name, send_minor, send_currency, receive_minor, receive_currency,
                                     submitted_at, completed_at, reason_code, reason_text, refunded, test_mode, msg_id, accepted)
                values (:uetr, :acct, :status, :name, :send, :sendCcy, :recv, :recvCcy, :sub, :done, :code, :text, :refunded, :test, :msgId, :accepted)
                on conflict (uetr) do update set status = excluded.status, completed_at = excluded.completed_at,
                    reason_code = excluded.reason_code, reason_text = excluded.reason_text, refunded = excluded.refunded,
                    msg_id = coalesce(excluded.msg_id, payment.msg_id), accepted = payment.accepted or excluded.accepted""")
                .param("uetr", uuid(p.uetr())).param("acct", p.accountId()).param("status", p.status())
                .param("name", new SqlParameterValue(Types.VARCHAR, p.displayName()))
                .param("send", p.send().minor()).param("sendCcy", p.send().currency())
                .param("recv", p.receive().minor()).param("recvCcy", p.receive().currency())
                .param("sub", Timestamp.from(Instant.parse(p.submittedAt())))
                .param("done", new SqlParameterValue(Types.TIMESTAMP_WITH_TIMEZONE, p.completedAt() == null ? null
                        : java.time.OffsetDateTime.ofInstant(Instant.parse(p.completedAt()), java.time.ZoneOffset.UTC)))
                .param("code", new SqlParameterValue(Types.VARCHAR, p.reasonCode()))
                .param("text", new SqlParameterValue(Types.VARCHAR, p.reasonText() == null ? null
                        : p.reasonText().length() > 200 ? p.reasonText().substring(0, 200) : p.reasonText()))
                .param("refunded", new SqlParameterValue(Types.BOOLEAN, p.refunded()))
                .param("test", p.testMode())
                .param("msgId", new SqlParameterValue(Types.VARCHAR, msgId))
                .param("accepted", accepted)
                .update();
    }

    @Override
    public Optional<Payment> find(String uetr) {
        return jdbc.sql("select * from payment where uetr = :u").param("u", uuid(uetr)).query(JdbcPaymentStore::payment).optional();
    }

    @Override
    public Optional<String> uetrByMsgId(String msgId) {
        return msgId == null ? Optional.empty()
                : jdbc.sql("select uetr from payment where msg_id = :m").param("m", msgId).query(String.class).optional();
    }

    @Override
    public void accepted(String uetr) {
        jdbc.sql("update payment set accepted = true where uetr = :u").param("u", uuid(uetr)).update();
    }

    @Override
    public List<Open> open(Instant before, Instant lastBefore) {
        return jdbc.sql("""
                select uetr, msg_id, accepted, status_requests, test_mode from payment
                where status not in ('ACCC', 'RJCT', 'BLCK') and submitted_at < :before
                  and (last_status_request is null or last_status_request < :last) order by submitted_at limit 100""")
                .param("before", Timestamp.from(before)).param("last", Timestamp.from(lastBefore))
                .query((rs, i) -> new Open(rs.getString(1), rs.getString(2), rs.getBoolean(3), rs.getInt(4), rs.getBoolean(5)))
                .list();
    }

    @Override
    public void statusRequested(String uetr) {
        jdbc.sql("update payment set status_requests = status_requests + 1, last_status_request = now() where uetr = :u")
                .param("u", uuid(uetr)).update();
    }

    private static SqlParameterValue uuid(String s) {
        return new SqlParameterValue(Types.OTHER, UUID.fromString(s));
    }

    private static Payment payment(ResultSet rs, int i) throws SQLException {
        Timestamp done = rs.getTimestamp("completed_at");
        Object refunded = rs.getObject("refunded");
        return new Payment(rs.getString("uetr"), rs.getString("account_id"), rs.getString("status"), rs.getString("display_name"),
                Money.ofMinor(rs.getLong("send_minor"), rs.getString("send_currency")),
                Money.ofMinor(rs.getLong("receive_minor"), rs.getString("receive_currency")),
                rs.getTimestamp("submitted_at").toInstant().toString(), done == null ? null : done.toInstant().toString(),
                rs.getString("reason_code"), rs.getString("reason_text"), refunded == null ? null : (Boolean) refunded,
                rs.getBoolean("test_mode"));
    }
}
