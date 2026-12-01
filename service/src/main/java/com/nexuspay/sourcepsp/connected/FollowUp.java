package com.nexuspay.sourcepsp.connected;

import com.nexuspay.sourcepsp.payments.PaymentStore;
import java.time.Duration;
import java.time.Instant;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

/**
 * Follows up payments with no final status (README 6.4): one that source-ips-operator may not have received is sent
 * again (same Message ID, so it is never paid twice); one it took but that has no pacs.002 after {@code after} is asked
 * about with pacs.028, at most {@code max} times, one per {@code after}. The answer is a pacs.002 like any other.
 */
@Configuration(proxyBeanMethods = false)
@EnableScheduling
@Connected
public class FollowUp {

    private static final Logger log = LoggerFactory.getLogger(FollowUp.class);

    private final PaymentStore store;
    private final HttpSourceIpsClient ips;
    private final Duration after;
    private final int max;

    public FollowUp(PaymentStore store, HttpSourceIpsClient ips,
                    @Value("${source-psp.follow-up.after:60s}") Duration after,
                    @Value("${source-psp.follow-up.max-status-requests:5}") int max) {
        this.store = store;
        this.ips = ips;
        this.after = after;
        this.max = max;
    }

    @Scheduled(fixedDelayString = "${source-psp.follow-up.every-ms:15000}", initialDelayString = "${source-psp.follow-up.every-ms:15000}")
    public void scheduled() {
        run(after);
    }

    /** Returns how many payments it acted on. */
    public int run(Duration olderThan) {
        Instant now = Instant.now();
        int acted = 0;
        for (PaymentStore.Open p : store.open(now.minus(olderThan), now.minus(olderThan))) {
            try {
                if (!p.accepted()) {
                    if (p.msgId() == null) {
                        continue;
                    }
                    ips.resend(p.msgId(), p.testMode());
                    store.accepted(p.uetr());
                } else if (p.statusRequests() < max) {
                    ips.pacs028(p.uetr(), p.testMode());
                } else {
                    continue;
                }
                acted++;
            } catch (RuntimeException e) {
                log.info("Follow-up of {} failed: {}", p.uetr(), e.toString());
            } finally {
                store.statusRequested(p.uetr());
            }
        }
        return acted;
    }
}
