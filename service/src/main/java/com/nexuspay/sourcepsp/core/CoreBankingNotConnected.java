package com.nexuspay.sourcepsp.core;

import java.util.List;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/** Outside the demo profile with no source-ips-operator configured: account calls answer 503. */
@Component
@Profile("!demo")
@ConditionalOnExpression("'${source-psp.source-ips.url:}' == ''")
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
    public Holder holder(String id) {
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
