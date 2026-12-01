package com.nexuspay.sourcepsp.payments;

import com.nexuspay.sourcepsp.payments.PaymentService.Payment;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.stereotype.Component;

/** Payments in memory: the demo, and runs without source-ips-operator. One replica only. */
@Component
@ConditionalOnExpression("'${source-psp.source-ips.url:}' == ''")
public class MemoryPaymentStore implements PaymentStore {

    private record Row(Payment payment, String msgId, boolean accepted, int statusRequests, Instant lastRequest) { }

    private final Map<String, Row> rows = new ConcurrentHashMap<>();

    @Override
    public void save(Payment p, String msgId, boolean accepted) {
        rows.compute(p.uetr(), (k, old) -> new Row(p, msgId != null ? msgId : old == null ? null : old.msgId(),
                accepted || (old != null && old.accepted()), old == null ? 0 : old.statusRequests(), old == null ? null : old.lastRequest()));
    }

    @Override
    public Optional<Payment> find(String uetr) {
        return Optional.ofNullable(rows.get(uetr)).map(Row::payment);
    }

    @Override
    public Optional<String> uetrByMsgId(String msgId) {
        return rows.values().stream().filter(r -> msgId != null && msgId.equals(r.msgId())).map(r -> r.payment().uetr()).findFirst();
    }

    @Override
    public void accepted(String uetr) {
        rows.computeIfPresent(uetr, (k, r) -> new Row(r.payment(), r.msgId(), true, r.statusRequests(), r.lastRequest()));
    }

    @Override
    public List<Open> open(Instant before, Instant lastBefore) {
        return rows.values().stream()
                .filter(r -> !PaymentService.FINAL.contains(r.payment().status()))
                .filter(r -> Instant.parse(r.payment().submittedAt()).isBefore(before))
                .filter(r -> r.lastRequest() == null || r.lastRequest().isBefore(lastBefore))
                .map(r -> new Open(r.payment().uetr(), r.msgId(), r.accepted(), r.statusRequests(), r.payment().testMode()))
                .toList();
    }

    @Override
    public void statusRequested(String uetr) {
        rows.computeIfPresent(uetr, (k, r) -> new Row(r.payment(), r.msgId(), r.accepted(), r.statusRequests() + 1, Instant.now()));
    }
}
