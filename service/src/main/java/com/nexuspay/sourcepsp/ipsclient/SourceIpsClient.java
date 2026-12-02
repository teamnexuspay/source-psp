package com.nexuspay.sourcepsp.ipsclient;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.nexuspay.sourcepsp.core.Money;
import com.nexuspay.sourcepsp.core.SenderAccounts;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * Everything source-psp asks NexusPay for, through source-ips-operator. Three implementations:
 * {@link StubSourceIpsClient} answers inside the service (demo profile, nothing leaves it),
 * {@link HttpSourceIpsClient} talks to source-ips-operator when {@code source-psp.source-ips.url} is set, and
 * {@link NotConnectedSourceIpsClient} answers 503 when it is not.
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

    /**
     * What to quote: the interbank amount in the source currency (after this PSP's fee), or the exact amount the
     * recipient should get in the destination currency.
     */
    record QuoteQuery(String sourceCountry, String sourceCurrency, String destinationCountry, String destinationCurrency,
                      boolean fixDestination, long amountMinor) { }

    /** Where the money goes between the two IPSs: each SAP and the FX provider's account there. */
    record Routing(String sourceSapBic, String sourceSapAccount, String destinationSapBic, String destinationSapAccount) { }

    /**
     * One FX provider's quote (GET /v1/quotes behind it). {@code mid} is the market rate it is measured against, when
     * known (the demo knows it; NexusPay does not give it).
     */
    record NexusQuote(String quoteId, String fxpId, String fxpName, BigDecimal rate, BigDecimal mid, long sourceInterbankMinor,
                      long destinationInterbankMinor, long destinationFeeMinor, long creditMinor, Instant expiresAt, Routing routing) { }

    /**
     * The answer to a recipient lookup (acmt.024 behind it). {@code displayName} is shown to the sender; the creditor
     * fields go into the pacs.008 and never to the browser.
     */
    record LookupResult(boolean verified, String displayName, String bankName, String reasonCode, String reasonText,
                        String creditorName, String creditorAccount, String creditorAgentBic) {
        public static LookupResult failed(String code, String text) {
            return new LookupResult(false, null, null, code, text, null, null, null);
        }
    }

    /** Everything a pacs.008 needs. */
    record PaymentOrder(String uetr, String reference, boolean timeCritical, SenderAccounts.Account account,
                        SenderAccounts.Holder holder, Money send, long sourceFeeMinor, NexusQuote quote, String destinationCountry,
                        String destinationCountryName, String destinationCurrency, LookupResult recipient, Map<String, String> details,
                        com.nexuspay.sourcepsp.core.Mode mode) { }

    /** The payment's state at NexusPay (pacs.002 behind it); completedAt is null while it is in flight. */
    record Status(String status, String reasonCode, String reasonText, Instant completedAt) { }

    /** source-ips-operator may or may not have the payment: keep it debited and try again (never cancel on doubt). */
    class SubmissionUncertainException extends RuntimeException {
        private final String msgId;
        public SubmissionUncertainException(String msgId, String message, Throwable cause) {
            super(message, cause);
            this.msgId = msgId;
        }
        /** The Message ID it was sent under, to send it again. */
        public String msgId() { return msgId; }
    }

    List<Country> countries();

    List<AddressType> addressTypes(String country);

    List<Requirement> requirements(String country);

    /** Quotes from every FX provider that has one for this PSP. */
    List<NexusQuote> quotes(QuoteQuery query);

    LookupResult lookup(String country, String addressTypeId, Map<String, String> values);

    /**
     * Sends the payment (pacs.008 behind it) and returns the Message ID it went under (null in the demo).
     * Throws {@link com.nexuspay.sourcepsp.core.ApiException} if it was refused, {@link SubmissionUncertainException} if
     * it is unknown whether it arrived.
     */
    String submit(PaymentOrder order);

    Status status(String uetr);
}
