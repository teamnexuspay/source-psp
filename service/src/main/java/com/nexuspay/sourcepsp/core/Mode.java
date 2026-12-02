package com.nexuspay.sourcepsp.core;

import java.util.concurrent.Callable;

/**
 * How a request is served, decided by who signed in (never by the browser):
 * <ul>
 *   <li>{@link #MOCK} ({@code test}/{@code test}): the next service's answers are stubbed inside source-psp; nothing
 *       leaves it. Marked {@code X-Test-Mode: true} in the responses.</li>
 *   <li>{@link #DEMO} ({@code demo}/{@code demo}): in-memory data, real calls to source-ips-operator, each carrying
 *       {@code X-Demo-Mode: true} so the next service runs in demo mode too.</li>
 *   <li>{@link #LIVE}: real calls with no mode header: the next service treats them as live.</li>
 * </ul>
 */
public enum Mode {
    MOCK, DEMO, LIVE;

    /** Marks mock requests and responses. */
    public static final String TEST_HEADER = "X-Test-Mode";
    /** Marks demo requests to the next service, and demo responses. */
    public static final String DEMO_HEADER = "X-Demo-Mode";

    /** The current request's mode; bound by the session filter, so it can't leak to the next request. */
    public static final ScopedValue<Mode> CURRENT = ScopedValue.newInstance();

    /** The current request's mode; LIVE outside a signed-in request. */
    public static Mode current() {
        return CURRENT.isBound() ? CURRENT.get() : LIVE;
    }

    /** Runs work in a given mode, e.g. for a stored payment. */
    public static <T> T as(Mode mode, Callable<T> work) throws Exception {
        return ScopedValue.where(CURRENT, mode).call(work::call);
    }

    /** A request about an existing record must be in the record's mode. */
    public static void requireSame(Mode stored) {
        if (stored != current()) {
            throw new ApiException(409, "MODE_MISMATCH", "This belongs to a " + stored.name().toLowerCase()
                    + " session and can't be used in a " + current().name().toLowerCase() + " one");
        }
    }
}
