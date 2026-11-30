package com.nexuspay.sourcepsp.api;

import com.nexuspay.sourcepsp.core.SenderAccounts;
import com.nexuspay.sourcepsp.core.TestMode;
import com.nexuspay.sourcepsp.ipsclient.SourceIpsClient;
import com.nexuspay.sourcepsp.payments.PaymentService;
import com.nexuspay.sourcepsp.setup.SetupService;
import java.util.Arrays;
import java.util.List;
import org.springframework.core.env.Environment;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * The sender API the React screens call (contract: ui/src/api/types.ts and README section 6.1).
 * Errors come back as {@code {reasonCode, description}} through {@link ApiErrors}.
 */
@RestController
@RequestMapping("/api")
public class SenderApiController {

    /** Who the screens are talking to: demo is on when nothing leaves this service. */
    public record Me(boolean demo, boolean testMode) { }

    private final SenderAccounts accounts;
    private final SourceIpsClient ips;
    private final SetupService setup;
    private final PaymentService payments;
    private final boolean demo;

    public SenderApiController(SenderAccounts accounts, SourceIpsClient ips, SetupService setup, PaymentService payments,
                               Environment env) {
        this.accounts = accounts;
        this.ips = ips;
        this.setup = setup;
        this.payments = payments;
        this.demo = Arrays.asList(env.getActiveProfiles()).contains("demo");
    }

    @GetMapping("/me")
    public Me me() {
        return new Me(demo, TestMode.isOn());
    }

    @GetMapping("/accounts")
    public List<SenderAccounts.Account> accounts() {
        return accounts.list();
    }

    @GetMapping("/countries")
    public List<SourceIpsClient.Country> countries() {
        return ips.countries();
    }

    @GetMapping("/countries/{country}/address-types")
    public List<SourceIpsClient.AddressType> addressTypes(@PathVariable String country) {
        return ips.addressTypes(country);
    }

    @GetMapping("/countries/{country}/requirements")
    public List<SourceIpsClient.Requirement> requirements(@PathVariable String country) {
        return ips.requirements(country);
    }

    @PostMapping("/quotes")
    public SetupService.QuoteResponse quotes(@RequestBody SetupService.QuoteRequest req) {
        return setup.quote(req);
    }

    @PostMapping("/recipients/lookup")
    public SetupService.LookupResponse lookup(@RequestBody SetupService.LookupRequest req) {
        return setup.lookup(req);
    }

    @PostMapping("/payments")
    public PaymentService.Payment pay(@RequestBody PaymentService.PaymentRequest req) {
        return payments.pay(req);
    }

    @GetMapping("/payments/{uetr}")
    public PaymentService.Payment payment(@PathVariable String uetr) {
        return payments.get(uetr);
    }
}
