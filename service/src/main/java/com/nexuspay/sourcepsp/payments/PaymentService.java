package com.nexuspay.sourcepsp.payments;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.nexuspay.sourcepsp.core.ApiException;
import com.nexuspay.sourcepsp.core.Money;
import com.nexuspay.sourcepsp.core.SenderAccounts;
import com.nexuspay.sourcepsp.core.Mode;
import com.nexuspay.sourcepsp.ipsclient.SourceIpsClient;
import com.nexuspay.sourcepsp.ipsclient.SourceIpsClient.PaymentOrder;
import com.nexuspay.sourcepsp.setup.SetupService;
import java.time.Instant;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Steps 07–09: the sender confirms with a one-time code, the payment is screened, the account is debited, the
 * payment goes to NexusPay, and its status is followed until it is accepted (ACCC) or rejected (RJCT or BLCK, money
 * refunded once). Statuses arrive from source-ips-operator ({@link #applyStatus}) or are polled (demo).
 */
@Service
public class PaymentService {

    private static final Logger log = LoggerFactory.getLogger(PaymentService.class);

    public record PaymentRequest(String accountId, String quoteId, String lookupId, Map<String, String> details,
                                 String reference, boolean timeCritical, String otp) { }

    /** The payment as the sender sees it. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Payment(String uetr, String accountId, String status, String displayName, Money send, Money receive,
                          String submittedAt, String completedAt, String reasonCode, String reasonText, Boolean refunded,
                          Mode mode) { }

    private static final Pattern OTP = Pattern.compile("^[0-9]{6}$");
    static final Set<String> FINAL = Set.of("ACCC", "RJCT", "BLCK");

    private final SetupService setup;
    private final SenderAccounts accounts;
    private final SourceIpsClient ips;
    private final PaymentStore store;
    private final Screening screening;

    public PaymentService(SetupService setup, SenderAccounts accounts, SourceIpsClient ips, PaymentStore store, Screening screening) {
        this.setup = setup;
        this.accounts = accounts;
        this.ips = ips;
        this.store = store;
        this.screening = screening;
    }

    public Payment pay(PaymentRequest req) {
        SetupService.Quote quote = setup.storedQuote(req.quoteId());
        SetupService.Lookup lookup = setup.storedLookup(req.lookupId());
        // Rule 5: a test quote or lookup can't back a live payment, and the other way round.
        Mode.requireSame(quote.mode());
        Mode.requireSame(lookup.mode());
        if (!quote.accountId().equals(req.accountId()) || !quote.country().equals(lookup.country())) {
            throw new ApiException(409, "MISMATCH", "The quote and the recipient don't match this payment: start again");
        }
        if (Instant.parse(quote.offer().expiresAt()).isBefore(Instant.now())) {
            throw new ApiException(409, "DS04", "The quote has expired: get a new one");
        }
        if (req.otp() == null || !OTP.matcher(req.otp()).matches()) {
            throw new ApiException(401, "AE001", "The one-time code is not valid");
        }
        SourceIpsClient.LookupResult recipient = lookup.result();
        screening.check(lookup.displayName(), recipient == null ? null : recipient.creditorName());
        Money send = quote.offer().send();
        SenderAccounts.Account account = accounts.get(req.accountId());
        accounts.debit(req.accountId(), send.minor()); // step 1: 409 AM04 if the balance is short
        String uetr = UUID.randomUUID().toString();
        Payment p = new Payment(uetr, req.accountId(), "SUBMITTED", lookup.displayName(), send, quote.offer().receive(),
                Instant.now().toString(), null, null, null, null, quote.mode());
        store.save(p, null, false);
        String countryName = ips.countries().stream().filter(c -> c.code().equals(quote.country())).findFirst()
                .map(SourceIpsClient.Country::name).orElse(quote.country());
        PaymentOrder order = new PaymentOrder(uetr, req.reference(), req.timeCritical(), account, accounts.holder(req.accountId()),
                send, send.minor() - quote.nexus().sourceInterbankMinor(), quote.nexus(), quote.country(), countryName,
                quote.offer().receive().currency(), recipient, req.details() == null ? Map.of() : req.details(), quote.mode());
        try {
            String msgId = ips.submit(order);
            store.save(p, msgId, true);
        } catch (SourceIpsClient.SubmissionUncertainException e) {
            // Never cancel on doubt: keep the debit; the follow-up job sends it again and then asks for its status.
            log.warn("Payment {} submission uncertain: {}", uetr, e.getMessage());
            store.save(p, e.msgId(), false);
        } catch (RuntimeException e) {
            accounts.refund(req.accountId(), send.minor());
            store.save(new Payment(uetr, p.accountId(), "RJCT", p.displayName(), send, p.receive(), p.submittedAt(),
                    Instant.now().toString(), e instanceof ApiException a ? a.reasonCode() : "DS28",
                    "Not sent: " + e.getMessage(), Boolean.TRUE, p.mode()), null, false);
            throw e;
        }
        return p;
    }

    /** The payment's latest state; a rejection refunds the sender once. */
    public Payment get(String uetr) {
        Payment p = store.find(uetr).orElseThrow(() -> new ApiException(404, "BE904", "No such payment"));
        Mode.requireSame(p.mode());
        if (FINAL.contains(p.status())) {
            return p;
        }
        SourceIpsClient.Status s = ips.status(uetr);
        return s.status().equals(p.status()) ? p : applyStatus(uetr, s).orElse(p);
    }

    /** Refunds in the payment's own mode: a delivered status has no session. */
    private void refund(Payment p) {
        try {
            Mode.as(p.mode(), () -> {
                accounts.refund(p.accountId(), p.send().minor());
                return null;
            });
        } catch (RuntimeException e) {
            throw e;
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    /**
     * A status for a payment (a pacs.002 or admi.002 from source-ips-operator, or a poll). A final status is applied
     * once: RJCT and BLCK refund the sender. Unknown payments are ignored.
     */
    public synchronized java.util.Optional<Payment> applyStatus(String uetr, SourceIpsClient.Status s) {
        java.util.Optional<Payment> found = store.find(uetr);
        if (found.isEmpty()) {
            return found;
        }
        Payment p = found.get();
        if (FINAL.contains(p.status()) || s.status().equals(p.status())) {
            return found;
        }
        boolean rejected = "RJCT".equals(s.status()) || "BLCK".equals(s.status());
        if (rejected) {
            refund(p);
        }
        String reasonText = s.reasonText() != null ? s.reasonText() : ReasonTexts.of(s.reasonCode());
        Payment updated = new Payment(p.uetr(), p.accountId(), s.status(), p.displayName(), p.send(), p.receive(),
                p.submittedAt(), s.completedAt() == null ? null : s.completedAt().toString(), s.reasonCode(), reasonText,
                rejected ? Boolean.TRUE : null, p.mode());
        store.save(updated, null, false);
        return java.util.Optional.of(updated);
    }
}
