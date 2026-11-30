package com.nexuspay.sourcepsp.ipsclient;

import com.nexuspay.sourcepsp.core.ApiException;
import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/**
 * Outside the demo profile, until the HTTP connector to source-ips-operator is built: every call
 * answers 503, so the screens show a clear error instead of waiting.
 */
@Component
@Profile("!demo")
public class NotConnectedSourceIpsClient implements SourceIpsClient {

    private static ApiException notConnected() {
        return new ApiException(503, "NOT_CONNECTED",
                "NexusPay is not connected yet: run with the demo profile to use sample data");
    }

    @Override public List<Country> countries() { throw notConnected(); }
    @Override public List<AddressType> addressTypes(String country) { throw notConnected(); }
    @Override public List<Requirement> requirements(String country) { throw notConnected(); }
    @Override public List<FxRate> rates(String src, String dst) { throw notConnected(); }
    @Override public long destinationFeeMinor(String ccy) { throw notConnected(); }
    @Override public LookupResult lookup(String c, String t, Map<String, String> v) { throw notConnected(); }
    @Override public void submit(String uetr, String reference, boolean timeCritical) { throw notConnected(); }
    @Override public Status status(String uetr) { throw notConnected(); }
}
