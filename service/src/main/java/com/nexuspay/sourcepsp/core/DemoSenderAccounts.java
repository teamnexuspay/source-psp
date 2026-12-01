package com.nexuspay.sourcepsp.core;

import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/**
 * Two sample accounts, the same as the UI's in-browser mock: Germany (EUR) and Singapore (SGD).
 * Balances live in memory, so they reset when the service restarts, and each replica has its own:
 * run the demo with one replica.
 */
@Component
@Profile("demo")
public class DemoSenderAccounts implements SenderAccounts {

    private static final List<Account> SEED = List.of(
            new Account("acc-1", "Everyday account", "DE89 •••• 3000", "DE", "Germany", "EUR", Money.ofMinor(245_000, "EUR")),
            new Account("acc-2", "SGD savings", "SG •••• 4521", "SG", "Singapore", "SGD", Money.ofMinor(380_000, "SGD")));

    private final Map<String, Long> balances = new ConcurrentHashMap<>();

    public DemoSenderAccounts() {
        SEED.forEach(a -> balances.put(a.id(), a.available().minor()));
    }

    @Override
    public List<Account> list() {
        return SEED.stream().map(this::withBalance).toList();
    }

    @Override
    public Account get(String id) {
        return SEED.stream().filter(a -> a.id().equals(id)).findFirst().map(this::withBalance)
                .orElseThrow(() -> new ApiException(404, "UNKNOWN_ACCOUNT", "Unknown account"));
    }

    @Override
    public Holder holder(String id) {
        return get(id).country().equals("DE")
                ? new Holder("Anna Schmidt", "Berlin", "DE89370400440532013000")
                : new Holder("Anna Schmidt", "Singapore", "4521004521");
    }

    @Override
    public synchronized void debit(String id, long minor) {
        long now = balances.getOrDefault(get(id).id(), 0L);
        if (minor > now) {
            throw new ApiException(409, "AM04", "Not enough money in this account");
        }
        balances.put(id, now - minor);
    }

    @Override
    public synchronized void refund(String id, long minor) {
        balances.merge(get(id).id(), minor, Long::sum);
    }

    private Account withBalance(Account a) {
        return new Account(a.id(), a.name(), a.maskedNumber(), a.country(), a.countryName(), a.currency(),
                Money.ofMinor(balances.get(a.id()), a.currency()));
    }
}
