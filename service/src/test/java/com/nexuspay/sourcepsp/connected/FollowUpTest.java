package com.nexuspay.sourcepsp.connected;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;

import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.nexuspay.sourcepsp.core.Mode;
import com.nexuspay.sourcepsp.payments.PaymentStore;
import com.nexuspay.sourcepsp.payments.PaymentStore.Open;
import java.time.Duration;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Unsure submissions are sent again; accepted ones without an answer are asked about, up to the limit. */
class FollowUpTest {

    private final PaymentStore store = mock(PaymentStore.class);
    private final HttpSourceIpsClient ips = mock(HttpSourceIpsClient.class);
    private final FollowUp followUp = new FollowUp(store, ips, Duration.ofSeconds(60), 5);

    @Test
    void resendsOrAsks() {
        when(store.open(any(), any())).thenReturn(List.of(
                new Open("u1", "M1", false, 0, Mode.LIVE),
                new Open("u2", "M2", true, 1, Mode.DEMO),
                new Open("u3", "M3", true, 5, Mode.LIVE),
                new Open("u4", null, false, 0, Mode.LIVE)));
        assertThat(followUp.run(Duration.ZERO)).isEqualTo(2);
        verify(ips).resend("M1", Mode.LIVE);
        verify(store).accepted("u1");
        verify(ips).pacs028("u2", Mode.DEMO);
        verify(ips, never()).pacs028("u3", Mode.LIVE);
        verify(store).statusRequested("u3");
    }

    @Test
    void aFailureIsCountedAndTheRestGoOn() {
        when(store.open(any(), any())).thenReturn(List.of(new Open("u1", "M1", false, 0, Mode.LIVE), new Open("u2", "M2", true, 0, Mode.LIVE)));
        doThrow(new RuntimeException("down")).when(ips).resend("M1", Mode.LIVE);
        assertThat(followUp.run(Duration.ZERO)).isEqualTo(1);
        verify(store, never()).accepted("u1");
        verify(store).statusRequested("u1");
        verify(ips).pacs028("u2", Mode.LIVE);
    }
}
