package com.nexuspay.sourcepsp.ipsclient;

import com.nexuspay.sourcepsp.connected.HttpSourceIpsClient;
import com.nexuspay.sourcepsp.core.Mode;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Component;

/**
 * Routes each call by the request's mode: mock to {@link StubSourceIpsClient} (nothing leaves source-psp), demo and live
 * to source-ips-operator ({@link HttpSourceIpsClient}), or a 503 when it is not configured.
 */
@Component
@Primary
public class ModeRoutingSourceIpsClient implements SourceIpsClient {

    private final StubSourceIpsClient stub;
    private final SourceIpsClient connected;

    public ModeRoutingSourceIpsClient(StubSourceIpsClient stub, Optional<HttpSourceIpsClient> http) {
        this.stub = stub;
        this.connected = http.<SourceIpsClient>map(h -> h).orElseGet(NotConnectedSourceIpsClient::new);
    }

    private SourceIpsClient target() {
        return Mode.current() == Mode.MOCK ? stub : connected;
    }

    @Override public List<Country> countries() { return target().countries(); }
    @Override public List<AddressType> addressTypes(String country) { return target().addressTypes(country); }
    @Override public List<Requirement> requirements(String country) { return target().requirements(country); }
    @Override public List<NexusQuote> quotes(QuoteQuery query) { return target().quotes(query); }
    @Override public LookupResult lookup(String c, String t, Map<String, String> v) { return target().lookup(c, t, v); }
    @Override public String submit(PaymentOrder order) { return target().submit(order); }
    @Override public Status status(String uetr) { return target().status(uetr); }
}
