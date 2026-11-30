package com.nexuspay.sourcepsp.ipsclient;

import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ThreadLocalRandom;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/**
 * Answers inside source-psp in the demo profile: no connection is ever opened, so nothing goes past
 * this service. The data matches the UI's in-browser mock (ui/src/api/mock.ts):
 * <ul>
 * <li>five destinations, mid rates per 1 EUR, and three FX providers quoting random spreads of 5–50 bps;</li>
 * <li>lookups: {@code +65 8123 4567} is "W** L***", anything ending 0000 is not found (BE23);</li>
 * <li>a payment is PENDING after 1.5 s and ACCC after 4 s, or RJCT AC04 if its reference contains "reject".</li>
 * </ul>
 */
@Component
@Profile("demo")
public class StubSourceIpsClient implements SourceIpsClient {

    private static final List<Country> COUNTRIES = List.of(
            new Country("DE", "Germany", "EUR", "Euro", "100000.00", true),
            new Country("IN", "India", "INR", "Indian rupee", "500000.00", true),
            new Country("SG", "Singapore", "SGD", "Singapore dollar", "200000.00", true),
            new Country("MY", "Malaysia", "MYR", "Malaysian ringgit", "50000.00", false),
            new Country("PH", "Philippines", "PHP", "Philippine peso", "50000.00", true));

    /** Mid rates per 1 EUR; a pair's mid is the cross of the two (SGD → INR = 97.8520 / 1.3774). */
    private static final Map<String, BigDecimal> MIDS = Map.of(
            "EUR", BigDecimal.ONE, "SGD", new BigDecimal("1.3774"), "MYR", new BigDecimal("4.9213"),
            "PHP", new BigDecimal("64.3010"), "INR", new BigDecimal("97.8520"));

    /** Destination PSP fees in minor units of the destination currency. */
    private static final Map<String, Long> DEST_FEES = Map.of("EUR", 50L, "SGD", 67L, "MYR", 150L, "PHP", 2500L, "INR", 5000L);

    private static final List<String> FXPS = List.of("Atlas FX", "Borealis Markets", "Cobalt Currency");

    private static final String BIC = "^[A-Z0-9]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$";

    private static final Map<String, List<AddressType>> ADDRESS_TYPES = Map.of(
            "SG", List.of(
                    proxy("SGMBNO", "MBNO", "Mobile number", "Mobile phone number, including the country code", "tel",
                            "^\\+65 ?[89][0-9]{3} ?[0-9]{4}$", "+65 8123 4567"),
                    proxy("SGNIDN", "NIDN", "NRIC / FIN", "NRIC or FIN number", "text", "^[STFGM][0-9]{7}[A-Z]$", "S1234567D"),
                    proxy("SGCINC", "CINC", "Company number (UEN)", "Unique Entity Number", "text",
                            "^[0-9]{8,9}[A-Z]$|^[TSR][0-9]{2}[A-Z]{2}[0-9]{4}[A-Z]$", "201912345K"),
                    account("SGACCT", "Account number with bank", "^[0-9]{9,10}$", "1234567890", "Bank BIC", BIC, "DSTPSGSGXXX")),
            "IN", List.of(
                    proxy("INVPA", "VPA", "UPI ID", "UPI ID (virtual payment address)", "text",
                            "^[a-zA-Z0-9.\\-_]{2,256}@[a-zA-Z]{2,64}$", "name@bank"),
                    proxy("INMBNO", "MBNO", "Mobile number", "Mobile phone number, including the country code", "tel",
                            "^\\+91 ?[6-9][0-9]{4} ?[0-9]{5}$", "+91 98765 43210"),
                    account("INACCT", "Account number with IFSC", "^[0-9]{9,18}$", "000123456789", "IFSC",
                            "^[A-Z]{4}0[A-Z0-9]{6}$", "HDFC0001234")));

    private static final Map<String, List<Requirement>> REQUIREMENTS = Map.of(
            "IN", List.of(
                    new Requirement("purpose", "Purpose of the payment (RBI purpose code)", "select", List.of(
                            new Option("P1301", "Family maintenance"), new Option("P0103", "Payment for goods"),
                            new Option("P1006", "Business services"), new Option("P1302", "Personal gift or donation")), true),
                    new Requirement("creditorTown", "Recipient's town or city", "text", null, true)),
            "SG", List.of(
                    new Requirement("purpose", "Purpose of the payment", "select", List.of(
                            new Option("FAMI", "Family support"), new Option("GDDS", "Goods"), new Option("SALA", "Salary"),
                            new Option("SUPP", "Supplier payment"), new Option("OTHR", "Other")), true),
                    new Requirement("creditorTown", "Recipient's town or city", "text", null, false)));

    private record Sent(Instant at, boolean reject) { }

    private final Map<String, Sent> sent = new ConcurrentHashMap<>();

    @Override
    public List<Country> countries() {
        return COUNTRIES;
    }

    @Override
    public List<AddressType> addressTypes(String country) {
        return ADDRESS_TYPES.getOrDefault(country, List.of(account(country + "ACCT", "Account number with bank",
                "^[0-9]{6,16}$", "000123456789", "Bank BIC", BIC, null)));
    }

    @Override
    public List<Requirement> requirements(String country) {
        return REQUIREMENTS.getOrDefault(country, List.of());
    }

    @Override
    public List<FxRate> rates(String src, String dst) {
        BigDecimal mid = MIDS.get(dst).divide(MIDS.get(src), MathContext.DECIMAL64).setScale(8, RoundingMode.HALF_UP);
        return FXPS.stream().map(fxp -> {
            double spread = (5 + ThreadLocalRandom.current().nextDouble() * 45) / 10_000;
            BigDecimal rate = mid.multiply(BigDecimal.valueOf(1 - spread)).setScale(8, RoundingMode.HALF_UP);
            return new FxRate(fxp, rate, mid);
        }).toList();
    }

    @Override
    public long destinationFeeMinor(String ccy) {
        return DEST_FEES.getOrDefault(ccy, 0L);
    }

    @Override
    public LookupResult lookup(String country, String addressTypeId, Map<String, String> values) {
        String v = values.getOrDefault("proxy", values.getOrDefault("accountNumber", "")).replaceAll("\\s", "");
        if (v.endsWith("0000")) {
            return new LookupResult(false, null, null, "BE23", "No account is registered for this proxy");
        }
        return new LookupResult(true, v.equals("+6581234567") ? "W** L***" : "T** W** L***", "Destination PSP", null, null);
    }

    @Override
    public void submit(String uetr, String reference, boolean timeCritical) {
        sent.put(uetr, new Sent(Instant.now(), reference != null && reference.toLowerCase().contains("reject")));
    }

    @Override
    public Status status(String uetr) {
        Sent s = sent.get(uetr);
        if (s == null) {
            return new Status("SUBMITTED", null, null, null);
        }
        Duration age = Duration.between(s.at(), Instant.now());
        if (age.toMillis() > 4000) {
            Instant done = s.at().plusSeconds(4);
            return s.reject()
                    ? new Status("RJCT", "AC04", "The recipient's account is closed", done)
                    : new Status("ACCC", null, null, done);
        }
        return new Status(age.toMillis() > 1500 ? "PENDING" : "SUBMITTED", null, null, null);
    }

    private static AddressType proxy(String id, String code, String label, String inputLabel, String type,
                                     String pattern, String placeholder) {
        return new AddressType(id, code, label, List.of(
                new AddressInput("proxy", inputLabel, type, pattern, placeholder, null, true),
                new AddressInput("addressTypeCode", "", "hidden", null, null, code, true)));
    }

    private static AddressType account(String id, String label, String pattern, String placeholder,
                                       String bankLabel, String bankPattern, String bankPlaceholder) {
        return new AddressType(id, "ACCT", label, List.of(
                new AddressInput("accountNumber", "Account number", "text", pattern, placeholder, null, true),
                new AddressInput("finInstId", bankLabel, "text", bankPattern, bankPlaceholder, null, true),
                new AddressInput("addressTypeCode", "", "hidden", null, null, "ACCT", true)));
    }
}
