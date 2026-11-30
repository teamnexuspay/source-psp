package com.nexuspay.sourcepsp.ipsclient;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * Everything source-psp asks NexusPay for, through source-ips-operator. Two implementations:
 * {@link StubSourceIpsClient} answers inside the service (demo profile, nothing leaves it), and
 * {@link NotConnectedSourceIpsClient} until the HTTP connector to source-ips-operator exists.
 */
public interface SourceIpsClient {

    /** A destination reachable through NexusPay (Countries API). */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    record Country(String code, String name, String currency, String currencyName, String maxAmount, boolean highPriority) { }

    /** A way to address the recipient in a country (Address types and inputs API). */
    record AddressType(String id, String code, String label, List<AddressInput> inputs) { }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    record AddressInput(String name, String label, String type, String pattern, String placeholder, String value, boolean required) { }

    /** Data the destination requires that a lookup doesn't give. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    record Requirement(String name, String label, String type, List<Option> options, boolean required) { }

    record Option(String value, String label) { }

    /** One FX provider's rate for the pair, and the mid rate it is measured against. */
    record FxRate(String fxpName, BigDecimal rate, BigDecimal mid) { }

    /** The answer to a recipient lookup (acmt.024 behind it). */
    record LookupResult(boolean verified, String displayName, String bankName, String reasonCode, String reasonText) { }

    /** The payment's state at NexusPay (pacs.002 behind it); completedAt is null while it is in flight. */
    record Status(String status, String reasonCode, String reasonText, Instant completedAt) { }

    List<Country> countries();

    List<AddressType> addressTypes(String country);

    List<Requirement> requirements(String country);

    /** Rates from every FX provider that quotes the pair. */
    List<FxRate> rates(String sourceCurrency, String destinationCurrency);

    /** The destination PSP's fee in its own currency, in minor units. */
    long destinationFeeMinor(String destinationCurrency);

    LookupResult lookup(String country, String addressTypeId, Map<String, String> values);

    /** Sends the payment (pacs.008 behind it). */
    void submit(String uetr, String reference, boolean timeCritical);

    Status status(String uetr);
}
