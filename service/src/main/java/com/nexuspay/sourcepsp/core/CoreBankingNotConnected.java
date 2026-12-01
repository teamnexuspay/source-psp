package com.nexuspay.sourcepsp.core;

import java.util.List;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/** Outside the demo profile: core banking isn't connected yet, so account calls answer 503. */
@Component
@Profile("!demo")
public class CoreBankingNotConnected implements SenderAccounts {

    private static ApiException notConnected() {
        return new ApiException(503, "NOT_CONNECTED",
                "Sender accounts are not available yet: run with the demo profile to use sample accounts");
    }

    @Override
    public List<Account> list() {
        throw notConnected();
    }

    @Override
    public Account get(String id) {
        throw notConnected();
    }

    @Override
    public void debit(String id, long minor) {
        throw notConnected();
    }

    @Override
    public void refund(String id, long minor) {
        throw notConnected();
    }
}
