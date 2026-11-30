package com.nexuspay.sourcepsp.payments;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.nexuspay.sourcepsp.core.ApiException;
import com.nexuspay.sourcepsp.core.Money;
import com.nexuspay.sourcepsp.core.SenderAccounts;
import com.nexuspay.sourcepsp.core.TestMode;
import com.nexuspay.sourcepsp.ipsclient.SourceIpsClient;
import com.nexuspay.sourcepsp.setup.SetupService;
import java.time.Instant;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;

/**
 * Steps 07–09: the sender confirms with a one-time code, the account is debited, the payment goes to
 * NexusPay, and its status is followed until it is accepted (ACCC) or rejected (RJCT, money refunded).
 */
@Service
public class PaymentService {

    public record PaymentRequest(String accountId, String quoteId, String lookupId, Map<String, String> details,
                                 String reference, boolean timeCritical, String otp) { }

    /** The payment as the sender sees it. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Payment(String uetr, String accountId, String status, String displayName, Money send, Money receive,
                          String submittedAt, String completedAt, String reasonCode, String reasonText, Boolean refunded,
                          boolean testMode) { }

    private static final Pattern OTP = Pattern.compile("^[0-9]{6}$");
    private static final Set<String> FINAL = Set.of("ACCC", "RJCT", "BLCK");

    private final SetupService setup;
    private final SenderAccounts accounts;
    private final SourceIpsClient ips;
    private final Map<String, Payment> payments = new ConcurrentHashMap<>();

    public PaymentService(SetupService setup, SenderAccounts accounts, SourceIpsClient ips) {
        this.setup = setup;
        this.accounts = accounts;
        this.ips = ips;
    }

    public Payment pay(PaymentRequest req) {
        SetupService.Quote quote = setup.storedQuote(req.quoteId());
        SetupService.Lookup lookup = setup.storedLookup(req.lookupId());
        // Rule 5: a test quote or lookup can't back a live payment, and the other way round.
        TestMode.requireSame(quote.testMode());
        TestMode.requireSame(lookup.testMode());
        if (!quote.accountId().equals(req.accountId()) || !quote.country().equals(lookup.country())) {
            throw new ApiException(409, "MISMATCH", "The quote and the recipient don't match this payment: start again");
        }
        if (Instant.parse(quote.offer().expiresAt()).isBefore(Instant.now())) {
            throw new ApiException(409, "DS04", "The quote has expired: get a new one");
        }
        if (req.otp() == null || !OTP.matcher(req.otp()).matches()) {
            throw new ApiException(401, "AE001", "The one-time code is not valid");
        }
        Money send = quote.offer().send();
        accounts.debit(req.accountId(), send.minor()); // step 1: 409 AM04 if the balance is short
        String uetr = UUID.randomUUID().toString();
        Payment p = new Payment(uetr, req.accountId(), "SUBMITTED", lookup.displayName(), send, quote.offer().receive(),
                Instant.now().toString(), null, null, null, null, quote.testMode());
        payments.put(uetr, p);
        try {
            ips.submit(uetr, req.reference(), req.timeCritical());
        } catch (RuntimeException e) {
            accounts.refund(req.accountId(), send.minor());
            payments.remove(uetr);
            throw e;
        }
        return p;
    }

    /** The payment's latest state; a rejection refunds the sender once. */
    public synchronized Payment get(String uetr) {
        Payment p = payments.get(uetr);
        if (p == null) {
            throw new ApiException(404, "BE904", "No such payment");
        }
        TestMode.requireSame(p.testMode());
        if (FINAL.contains(p.status())) {
            return p;
        }
        SourceIpsClient.Status s = ips.status(uetr);
        if (s.status().equals(p.status())) {
            return p;
        }
        boolean rejected = "RJCT".equals(s.status()) || "BLCK".equals(s.status());
        if (rejected) {
            accounts.refund(p.accountId(), p.send().minor());
        }
        Payment updated = new Payment(p.uetr(), p.accountId(), s.status(), p.displayName(), p.send(), p.receive(),
                p.submittedAt(), s.completedAt() == null ? null : s.completedAt().toString(), s.reasonCode(), s.reasonText(),
                rejected ? Boolean.TRUE : null, p.testMode());
        payments.put(uetr, updated);
        return updated;
    }
}
