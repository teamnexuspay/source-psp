package com.nexuspay.sourcepsp.core;

import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

/** The sender's accounts for the current request's mode: a separate in-memory set per mode, so mock and demo money never mix with live. */
@Component
public class ModeAccounts implements SenderAccounts {

    private final Map<Mode, DemoSenderAccounts> byMode = new EnumMap<>(Mode.class);

    public ModeAccounts() {
        for (Mode m : Mode.values()) {
            byMode.put(m, new DemoSenderAccounts());
        }
    }

    /** The accounts of a mode, for work outside a request (a delivered status). */
    public SenderAccounts of(Mode mode) {
        return byMode.get(mode);
    }

    private SenderAccounts current() {
        return byMode.get(Mode.current());
    }

    @Override public List<Account> list() { return current().list(); }
    @Override public Account get(String id) { return current().get(id); }
    @Override public Holder holder(String id) { return current().holder(id); }
    @Override public void debit(String id, long minor) { current().debit(id, minor); }
    @Override public void refund(String id, long minor) { current().refund(id, minor); }
}
