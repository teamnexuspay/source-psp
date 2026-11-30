package com.nexuspay.sourcepsp.core;

import java.util.concurrent.Callable;

/**
 * The PoC test flag for the request being served (see the PoC guide, "Rules every service follows").
 * source-psp decides it from the sender, never from the browser; every record created while it is on
 * stores {@code testMode = true}, and later steps read the stored value.
 */
public final class TestMode {

    public static final String HEADER = "X-Test-Mode";

    /** Bound per request by {@link TestModeFilter}; a ScopedValue, so it can't leak to the next request. */
    public static final ScopedValue<Boolean> CURRENT = ScopedValue.newInstance();

    private TestMode() { }

    public static boolean isOn() {
        return CURRENT.isBound() && CURRENT.get();
    }

    /** Runs work with the flag of a stored record, e.g. a status check for an existing payment. */
    public static <T> T as(boolean on, Callable<T> work) throws Exception {
        return ScopedValue.where(CURRENT, on).call(work::call);
    }

    /** Rule 4: a request about an existing record must be in the record's mode. */
    public static void requireSame(boolean stored) {
        if (stored != isOn()) {
            throw new ApiException(409, "TEST_MODE_MISMATCH", "This belongs to a " + (stored ? "test" : "live")
                    + " payment and can't be used in " + (isOn() ? "test" : "live") + " mode");
        }
    }
}
