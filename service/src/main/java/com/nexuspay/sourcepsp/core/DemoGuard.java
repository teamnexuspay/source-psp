package com.nexuspay.sourcepsp.core;

import java.util.Arrays;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

/**
 * Stops the service from starting in the demo profile where it could be mistaken for the real thing
 * (PoC guide, demo mode): not together with the prod profile, and not with a real source-ips-operator
 * address configured. The demo also forces test mode on.
 */
@Component
@Profile("demo")
public class DemoGuard {

    public DemoGuard(Environment env,
                     @Value("${source-psp.source-ips.url:}") String sourceIpsUrl,
                     @Value("${source-psp.test-mode:false}") boolean testMode) {
        if (Arrays.asList(env.getActiveProfiles()).contains("prod")) {
            throw new IllegalStateException("The demo profile can't run together with the prod profile");
        }
        if (!sourceIpsUrl.isBlank()) {
            throw new IllegalStateException("The demo profile can't run with a real source-ips-operator URL ("
                    + sourceIpsUrl + "): remove source-psp.source-ips.url");
        }
        if (!testMode) {
            throw new IllegalStateException("The demo profile needs source-psp.test-mode=true");
        }
    }
}
