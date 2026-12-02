package com.nexuspay.sourcepsp.connected;

import static com.nexuspay.sourcepsp.support.FakeHttp.resource;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

import com.nexuspay.sourcepsp.core.Mode;
import com.nexuspay.sourcepsp.core.Money;
import com.nexuspay.sourcepsp.ipsclient.SourceIpsClient.Status;
import com.nexuspay.sourcepsp.payments.MemoryPaymentStore;
import com.nexuspay.sourcepsp.payments.PaymentService;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

/** What happens when source-ips-operator delivers NexusPay's answers. */
class IpsDeliveriesControllerTest {

    private final PaymentService payments = mock(PaymentService.class);
    private final MemoryPaymentStore store = new MemoryPaymentStore();
    private final LookupWaiters waiters = new LookupWaiters();
    private final IpsDeliveriesController controller = new IpsDeliveriesController(PspMessagesTest.VALIDATOR, new MessageJournal(),
            payments, store, waiters);

    private static byte[] pacs002(String uetr, String status) {
        return resource("pacs002-accc.xml").replace("3f2b1c9e-7a4d-4e8b-9c1a-5d6e7f8a9b0c", uetr)
                .replace("<TxSts>ACCC</TxSts>", status).getBytes(StandardCharsets.UTF_8);
    }

    @Test
    void acccIsAppliedOnce() {
        String uetr = UUID.randomUUID().toString();
        byte[] xml = pacs002(uetr, "<TxSts>ACCC</TxSts>");
        assertThat(controller.pacs002(xml).getStatusCode().value()).isEqualTo(202);
        assertThat(controller.pacs002(xml).getStatusCode().value()).isEqualTo(202);
        ArgumentCaptor<Status> s = ArgumentCaptor.forClass(Status.class);
        verify(payments, times(1)).applyStatus(eq(uetr), s.capture());
        assertThat(s.getValue().status()).isEqualTo("ACCC");
        assertThat(s.getValue().completedAt()).isNotNull();
    }

    @Test
    void aRejectionCarriesItsReason() {
        String uetr = UUID.randomUUID().toString();
        controller.pacs002(pacs002(uetr, "<TxSts>RJCT</TxSts><StsRsnInf><Rsn><Cd>AB05</Cd></Rsn></StsRsnInf>"));
        ArgumentCaptor<Status> s = ArgumentCaptor.forClass(Status.class);
        verify(payments).applyStatus(eq(uetr), s.capture());
        assertThat(s.getValue().status()).isEqualTo("RJCT");
        assertThat(s.getValue().reasonCode()).isEqualTo("AB05");
    }

    @Test
    void anInvalidMessageIs400() {
        assertThat(controller.pacs002("<Document/>".getBytes()).getStatusCode().value()).isEqualTo(400);
        assertThat(controller.admi002("<x/>".getBytes()).getStatusCode().value()).isEqualTo(400);
        verify(payments, never()).applyStatus(any(), any());
    }

    @Test
    void aLateRecipientAnswerReachesTheWaitingLookup() throws Exception {
        String vid = "20261128SIPSDEFFXXXSRCPDEFFXXX00001";
        CompletableFuture<byte[]> f = waiters.register(vid);
        byte[] acmt024 = resource("acmt024-verified.xml").getBytes(StandardCharsets.UTF_8);
        assertThat(controller.acmt024(acmt024).getStatusCode().value()).isEqualTo(202);
        assertThat(f.get()).isEqualTo(acmt024);
    }

    @Test
    void aTechnicalRejectionRejectsThePayment() {
        String uetr = UUID.randomUUID().toString();
        store.save(new PaymentService.Payment(uetr, "acc-1", "SUBMITTED", "W** L***", Money.ofMinor(10000, "EUR"),
                Money.ofMinor(13500, "SGD"), Instant.now().toString(), null, null, null, null, Mode.DEMO), "20261128NXPS08100000009SRCPDEFFXXXX", true);
        String admi002 = """
                <?xml version="1.0" encoding="UTF-8"?>
                <Document xmlns="urn:iso:std:iso:20022:tech:xsd:admi.002.001.01">
                  <admi.002.001.01>
                    <RltdRef><Ref>20261128NXPS08100000009SRCPDEFFXXXX</Ref></RltdRef>
                    <Rsn><RjctgPtyRsn>FF02</RjctgPtyRsn><RjctnDtTm>2026-11-28T09:30:00.123Z</RjctnDtTm></Rsn>
                  </admi.002.001.01>
                </Document>
                """;
        assertThat(controller.admi002(admi002.getBytes(StandardCharsets.UTF_8)).getStatusCode().value()).isEqualTo(202);
        ArgumentCaptor<Status> s = ArgumentCaptor.forClass(Status.class);
        verify(payments).applyStatus(eq(uetr), s.capture());
        assertThat(s.getValue().status()).isEqualTo("RJCT");
        assertThat(s.getValue().reasonCode()).isEqualTo("FF02");
    }
}
