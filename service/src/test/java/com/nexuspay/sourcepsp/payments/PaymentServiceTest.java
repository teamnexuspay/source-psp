package com.nexuspay.sourcepsp.payments;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.nexuspay.sourcepsp.core.ApiException;
import com.nexuspay.sourcepsp.core.DemoSenderAccounts;
import com.nexuspay.sourcepsp.ipsclient.SourceIpsClient;
import com.nexuspay.sourcepsp.ipsclient.SourceIpsClient.Status;
import com.nexuspay.sourcepsp.ipsclient.StubSourceIpsClient;
import com.nexuspay.sourcepsp.setup.SetupService;
import java.time.Instant;
import java.util.Map;
import java.util.function.Function;
import org.junit.jupiter.api.Test;

/** Debit, submission, statuses and refunds, with the demo's sample data and a submission that can be made to fail. */
class PaymentServiceTest {

    private final DemoSenderAccounts accounts = new DemoSenderAccounts();
    private final MemoryPaymentStore store = new MemoryPaymentStore();
    private Function<SourceIpsClient.PaymentOrder, String> submit = o -> "MSG-" + o.uetr();
    private final StubSourceIpsClient ips = new StubSourceIpsClient() {
        @Override
        public String submit(PaymentOrder order) {
            return submit.apply(order);
        }
    };
    private final SetupService setup = new SetupService(ips, accounts);

    private PaymentService service(String blocked) {
        return new PaymentService(setup, accounts, ips, store, new Screening(blocked));
    }

    private PaymentService.Payment pay(PaymentService service) {
        String quoteId = setup.quote(new SetupService.QuoteRequest("acc-1", "SG", "SEND", "100.00")).chosen().quoteId();
        String lookupId = setup.lookup(new SetupService.LookupRequest("SG", "SGMBNO", Map.of("proxy", "+65 8123 4567"))).lookupId();
        return service.pay(new PaymentService.PaymentRequest("acc-1", quoteId, lookupId, Map.of(), "ref", false, "123456"));
    }

    private String balance() {
        return accounts.get("acc-1").available().amount();
    }

    @Test
    void debitsAndSubmits() {
        PaymentService.Payment p = pay(service(""));
        assertThat(p.status()).isEqualTo("SUBMITTED");
        assertThat(balance()).isEqualTo("2350.00");
        assertThat(store.uetrByMsgId("MSG-" + p.uetr())).contains(p.uetr());
    }

    @Test
    void aRejectionRefundsOnce() {
        PaymentService s = service("");
        PaymentService.Payment p = pay(s);
        PaymentService.Payment r = s.applyStatus(p.uetr(), new Status("RJCT", "AC04", null, Instant.now())).orElseThrow();
        assertThat(r.refunded()).isTrue();
        assertThat(r.reasonText()).isEqualTo("The recipient's account is closed");
        s.applyStatus(p.uetr(), new Status("RJCT", "AC04", null, Instant.now()));
        s.applyStatus(p.uetr(), new Status("BLCK", null, null, Instant.now()));
        assertThat(balance()).isEqualTo("2450.00");
    }

    @Test
    void pendingThenAccepted() {
        PaymentService s = service("");
        PaymentService.Payment p = pay(s);
        assertThat(s.applyStatus(p.uetr(), new Status("PENDING", null, null, null)).orElseThrow().status()).isEqualTo("PENDING");
        PaymentService.Payment done = s.applyStatus(p.uetr(), new Status("ACCC", null, null, Instant.now())).orElseThrow();
        assertThat(done.status()).isEqualTo("ACCC");
        assertThat(done.refunded()).isNull();
        assertThat(balance()).isEqualTo("2350.00");
        // A late rejection can't undo a final status.
        assertThat(s.applyStatus(p.uetr(), new Status("RJCT", "AB05", null, Instant.now())).orElseThrow().status()).isEqualTo("ACCC");
    }

    @Test
    void unknownPaymentsAreIgnored() {
        assertThat(service("").applyStatus("00000000-0000-4000-8000-000000000000", new Status("ACCC", null, null, Instant.now()))).isEmpty();
    }

    @Test
    void screeningStopsBeforeTheDebit() {
        assertThatThrownBy(() -> pay(service("W** L***"))).isInstanceOfSatisfying(ApiException.class,
                e -> assertThat(e.reasonCode()).isEqualTo("RR04"));
        assertThat(balance()).isEqualTo("2450.00");
    }

    @Test
    void aRefusedSubmissionRefunds() {
        submit = o -> { throw new ApiException(403, "AG01", "not allowed"); };
        assertThatThrownBy(() -> pay(service(""))).isInstanceOf(ApiException.class);
        assertThat(balance()).isEqualTo("2450.00");
    }

    @Test
    void anUncertainSubmissionKeepsTheDebitForFollowUp() {
        submit = o -> { throw new SourceIpsClient.SubmissionUncertainException("MSG-X", "no answer", null); };
        PaymentService.Payment p = pay(service(""));
        assertThat(p.status()).isEqualTo("SUBMITTED");
        assertThat(balance()).isEqualTo("2350.00");
        assertThat(store.uetrByMsgId("MSG-X")).contains(p.uetr());
        assertThat(store.open(Instant.now().plusSeconds(1), Instant.now().plusSeconds(1)))
                .singleElement().satisfies(o -> assertThat(o.accepted()).isFalse());
    }
}
