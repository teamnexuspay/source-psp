package com.nexuspay.sourcepsp.payments;

import com.nexuspay.sourcepsp.payments.PaymentService.Payment;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

/**
 * Payment records keyed by UETR (README 7), with what this PSP needs to follow them up: the Message ID the pacs.008
 * went under, whether source-ips-operator took it (202), and how often its status was asked for.
 */
public interface PaymentStore {

    /** A payment with no final status, for the follow-up job. */
    record Open(String uetr, String msgId, boolean accepted, int statusRequests, com.nexuspay.sourcepsp.core.Mode mode) { }

    void save(Payment payment, String msgId, boolean accepted);

    Optional<Payment> find(String uetr);

    Optional<String> uetrByMsgId(String msgId);

    /** Marks a submission as taken by source-ips-operator (it answered 202). */
    void accepted(String uetr);

    /** Payments still open and submitted before {@code before}, whose last status request was before {@code lastBefore}. */
    List<Open> open(Instant before, Instant lastBefore);

    void statusRequested(String uetr);
}
