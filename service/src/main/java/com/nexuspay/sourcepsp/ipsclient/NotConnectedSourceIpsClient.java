package com.nexuspay.sourcepsp.ipsclient;

import com.nexuspay.sourcepsp.core.ApiException;
import java.util.List;
import java.util.Map;

/**
 * Demo and live sessions while {@code source-psp.source-ips.url} is empty: every call answers 503, so the screens
 * show a clear error instead of waiting.
 */
public class NotConnectedSourceIpsClient implements SourceIpsClient {

    private static ApiException notConnected() {
        return new ApiException(503, "NOT_CONNECTED",
                "source-ips-operator is not configured (source-psp.source-ips.url): sign in as test to use sample data");
    }

    @Override public List<Country> countries() { throw notConnected(); }
    @Override public List<AddressType> addressTypes(String country) { throw notConnected(); }
    @Override public List<Requirement> requirements(String country) { throw notConnected(); }
    @Override public List<NexusQuote> quotes(QuoteQuery q) { throw notConnected(); }
    @Override public LookupResult lookup(String c, String t, Map<String, String> v) { throw notConnected(); }
    @Override public String submit(PaymentOrder order) { throw notConnected(); }
    @Override public Status status(String uetr) { throw notConnected(); }
}
