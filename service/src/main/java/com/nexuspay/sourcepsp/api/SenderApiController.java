package com.nexuspay.sourcepsp.api;

import com.nexuspay.sourcepsp.core.SenderAccounts;
import com.nexuspay.sourcepsp.core.Mode;
import com.nexuspay.sourcepsp.ipsclient.SourceIpsClient;
import com.nexuspay.sourcepsp.payments.PaymentService;
import com.nexuspay.sourcepsp.setup.SetupService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.ExampleObject;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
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
 * Errors come back as {@code {reasonCode, description}} through {@link ApiErrors}. The service's
 * overview in the Swagger UI is in {@code config.OpenApiConfig}; each endpoint's summary,
 * description and samples are here. The samples follow the overview's worked example: EUR 100 from
 * Germany arrives as exactly SGD 135.00 in Singapore.
 */
@RestController
@RequestMapping("/api")
public class SenderApiController {

    /** Who is signed in, and in which mode (see {@link Mode}). */
    public record Me(
            @Schema(description = "False until POST /api/session") boolean signedIn,
            @Schema(description = "MOCK (test/test: sample data, nothing sent), DEMO (demo/demo: real calls marked X-Demo-Mode) or LIVE") Mode mode,
            @Schema(description = "True in demo mode") boolean demo,
            @Schema(description = "True in mock mode") boolean testMode) { }

    private static final String ERRORS = "Errors are `{reasonCode, description}`.";

    private static final String QUOTE_SEND = """
            {"accountId": "acc-1", "destinationCountry": "SG", "amountType": "SEND", "amount": "100.00"}""";
    private static final String QUOTE_RECEIVE = """
            {"accountId": "acc-1", "destinationCountry": "SG", "amountType": "RECEIVE", "amount": "135.00"}""";
    private static final String QUOTE_RESPONSE = """
            {
              "chosen": {
                "quoteId": "0b1d6a52-3c8e-4f0a-9e44-7a1f4c2d9b10", "fxpName": "Atlas FX", "rate": "1.37740000", "spreadBps": 8,
                "send": {"amount": "100.00", "currency": "EUR"},
                "sourcePspFee": {"amount": "1.50", "currency": "EUR"},
                "destinationPspFee": {"amount": "0.67", "currency": "SGD"},
                "totalFeesInSourceCurrency": {"amount": "1.99", "currency": "EUR"},
                "effectiveRate": "1.3500",
                "receive": {"amount": "135.00", "currency": "SGD"},
                "expiresAt": "2026-12-01T09:51:00Z"
              },
              "offers": ["… the chosen offer first, then every other FX provider's, highest rate first …"],
              "referenceRate": "1.37850000",
              "mode": "MOCK"
            }""";
    private static final String LOOKUP = """
            {"destinationCountry": "SG", "addressTypeId": "SGMBNO", "values": {"proxy": "+65 8123 4567", "addressTypeCode": "MBNO"}}""";
    private static final String LOOKUP_NOT_FOUND = """
            {"destinationCountry": "SG", "addressTypeId": "SGMBNO", "values": {"proxy": "+65 8123 0000", "addressTypeCode": "MBNO"}}""";
    private static final String LOOKUP_VERIFIED = """
            {"lookupId": "5f2c9e1a-8d47-4b3e-a1c6-2e9d0b7f4a13", "status": "VERIFIED", "displayName": "W** L***",
             "bankName": "Destination PSP", "mode": "MOCK"}""";
    private static final String LOOKUP_FAILED = """
            {"lookupId": "9a7e3c2b-1f60-4d8a-b5e4-6c0d2f8a1e97", "status": "FAILED", "reasonCode": "BE23",
             "reasonText": "No account is registered for this proxy", "mode": "MOCK"}""";
    private static final String PAY = """
            {"accountId": "acc-1", "quoteId": "0b1d6a52-3c8e-4f0a-9e44-7a1f4c2d9b10",
             "lookupId": "5f2c9e1a-8d47-4b3e-a1c6-2e9d0b7f4a13",
             "details": {"purpose": "FAMI"}, "reference": "Rent", "timeCritical": true, "otp": "123456"}""";
    private static final String PAYMENT_SUBMITTED = """
            {"uetr": "6d1f3a7e-2b94-4c58-8e01-9a3b5c7d2f46", "accountId": "acc-1", "status": "SUBMITTED",
             "displayName": "W** L***", "send": {"amount": "100.00", "currency": "EUR"},
             "receive": {"amount": "135.00", "currency": "SGD"}, "submittedAt": "2026-12-01T09:41:12Z", "mode": "MOCK"}""";
    private static final String PAYMENT_ARRIVED = """
            {"uetr": "6d1f3a7e-2b94-4c58-8e01-9a3b5c7d2f46", "accountId": "acc-1", "status": "ACCC",
             "displayName": "W** L***", "send": {"amount": "100.00", "currency": "EUR"},
             "receive": {"amount": "135.00", "currency": "SGD"}, "submittedAt": "2026-12-01T09:41:12Z",
             "completedAt": "2026-12-01T09:41:16Z", "mode": "MOCK"}""";
    private static final String PAYMENT_REJECTED = """
            {"uetr": "6d1f3a7e-2b94-4c58-8e01-9a3b5c7d2f46", "accountId": "acc-1", "status": "RJCT",
             "displayName": "W** L***", "send": {"amount": "100.00", "currency": "EUR"},
             "receive": {"amount": "135.00", "currency": "SGD"}, "submittedAt": "2026-12-01T09:41:12Z",
             "completedAt": "2026-12-01T09:41:16Z", "reasonCode": "AC04", "reasonText": "The recipient's account is closed",
             "refunded": true, "mode": "MOCK"}""";

    private final SenderAccounts accounts;
    private final SourceIpsClient ips;
    private final SetupService setup;
    private final PaymentService payments;

    public SenderApiController(SenderAccounts accounts, SourceIpsClient ips, SetupService setup, PaymentService payments,
                               Environment env) {
        this.accounts = accounts;
        this.ips = ips;
        this.setup = setup;
        this.payments = payments;
    }

    @Tag(name = "1. Session")
    @Operation(summary = "Who is signed in, and in which mode",
            description = "The screens use it to show the mode: mock (sample data), demo (real calls marked as demo) or live.")
    @ApiResponse(responseCode = "200", content = @Content(mediaType = "application/json", examples = @ExampleObject(name = "Demo",
            value = "{\"signedIn\": true, \"mode\": \"MOCK\", \"demo\": false, \"testMode\": true}")))
    @GetMapping("/me")
    public Me me() {
        if (!Mode.CURRENT.isBound()) {
            return new Me(false, null, false, false);
        }
        Mode m = Mode.current();
        return new Me(true, m, m == Mode.DEMO, m == Mode.MOCK);
    }

    @Tag(name = "2. Reference data")
    @Operation(summary = "The sender's own accounts",
            description = "Each account fixes the source country and currency of a payment from it. In the demo: Germany (EUR) "
                    + "and Singapore (SGD), with balances held in memory. " + ERRORS)
    @ApiResponse(responseCode = "200", content = @Content(mediaType = "application/json", examples = @ExampleObject(name = "Demo accounts", value = """
            [{"id": "acc-1", "name": "Everyday account", "maskedNumber": "DE89 •••• 3000", "country": "DE", "countryName": "Germany",
              "currency": "EUR", "available": {"amount": "2450.00", "currency": "EUR"}},
             {"id": "acc-2", "name": "SGD savings", "maskedNumber": "SG •••• 4521", "country": "SG", "countryName": "Singapore",
              "currency": "SGD", "available": {"amount": "3800.00", "currency": "SGD"}}]""")))
    @ApiResponse(responseCode = "503", description = "Core banking not connected (any profile but demo)")
    @GetMapping("/accounts")
    public List<SenderAccounts.Account> accounts() {
        return accounts.list();
    }

    @Tag(name = "2. Reference data")
    @Operation(summary = "Countries NexusPay can send to (Countries API)",
            description = "Each with its currency, the most that can be sent there, and whether payments arrive in seconds. "
                    + "The screens leave out the sender's own country. " + ERRORS)
    @ApiResponse(responseCode = "200", content = @Content(mediaType = "application/json", examples = @ExampleObject(name = "Two of the five demo countries", value = """
            [{"code": "SG", "name": "Singapore", "currency": "SGD", "currencyName": "Singapore dollar", "maxAmount": "200000.00", "highPriority": true},
             {"code": "IN", "name": "India", "currency": "INR", "currencyName": "Indian rupee", "maxAmount": "500000.00", "highPriority": true}]""")))
    @GetMapping("/countries")
    public List<SourceIpsClient.Country> countries() {
        return ips.countries();
    }

    @Tag(name = "4. Recipient")
    @Operation(summary = "How a recipient can be addressed in a country (Address types and inputs API)",
            description = "Mobile number, national ID, company number, UPI ID or account with BIC/IFSC, each with the inputs to "
                    + "ask for and the pattern they must match. Hidden inputs carry a fixed value to send back in the lookup.")
    @ApiResponse(responseCode = "200", content = @Content(mediaType = "application/json", examples = @ExampleObject(name = "Singapore, mobile number", value = """
            [{"id": "SGMBNO", "code": "MBNO", "label": "Mobile number", "inputs": [
              {"name": "proxy", "label": "Mobile phone number, including the country code", "type": "tel",
               "pattern": "^\\\\+65 ?[89][0-9]{3} ?[0-9]{4}$", "placeholder": "+65 8123 4567", "required": true},
              {"name": "addressTypeCode", "label": "", "type": "hidden", "value": "MBNO", "required": true}]}]""")))
    @GetMapping("/countries/{country}/address-types")
    public List<SourceIpsClient.AddressType> addressTypes(
            @Parameter(description = "ISO 3166 country code", example = "SG") @PathVariable String country) {
        return ips.addressTypes(country);
    }

    @Tag(name = "4. Recipient")
    @Operation(summary = "Extra data the destination requires with every payment",
            description = "For example the purpose of the payment, or the recipient's town. Empty when none is needed.")
    @ApiResponse(responseCode = "200", content = @Content(mediaType = "application/json", examples = @ExampleObject(name = "India", value = """
            [{"name": "purpose", "label": "Purpose of the payment (RBI purpose code)", "type": "select",
              "options": [{"value": "P1301", "label": "Family maintenance"}, {"value": "P0103", "label": "Payment for goods"}], "required": true},
             {"name": "creditorTown", "label": "Recipient's town or city", "type": "text", "required": true}]""")))
    @GetMapping("/countries/{country}/requirements")
    public List<SourceIpsClient.Requirement> requirements(
            @Parameter(description = "ISO 3166 country code", example = "IN") @PathVariable String country) {
        return ips.requirements(country);
    }

    @Tag(name = "3. Quotes")
    @Operation(summary = "Quotes from every FX provider; the tightest spread is chosen",
            description = """
                    Give EITHER the amount to send (`SEND`, in the account's currency) OR the exact amount to arrive \
                    (`RECEIVE`, in the destination's currency). Each offer shows this bank's fee, the recipient's bank's fee, \
                    the total in the sender's currency, the rate after fees and exactly what arrives. `chosen` is the offer \
                    with the highest rate. A quote can be used for 10 minutes (`expiresAt`). In RECEIVE mode the recipient \
                    gets at least the amount, and less than one source cent's worth more. """ + ERRORS,
            requestBody = @io.swagger.v3.oas.annotations.parameters.RequestBody(content = @Content(mediaType = "application/json", examples = {
                    @ExampleObject(name = "Send EUR 100 to Singapore", value = QUOTE_SEND),
                    @ExampleObject(name = "Have exactly SGD 135 arrive", value = QUOTE_RECEIVE)})))
    @ApiResponse(responseCode = "200", content = @Content(mediaType = "application/json", examples = @ExampleObject(name = "The worked example", value = QUOTE_RESPONSE)))
    @ApiResponse(responseCode = "400", description = "Bad amount, or above the destination's limit (AM02)")
    @ApiResponse(responseCode = "404", description = "Unknown account, or a country that can't be reached from it")
    @PostMapping("/quotes")
    public SetupService.QuoteResponse quotes(@RequestBody SetupService.QuoteRequest req) {
        return setup.quote(req);
    }

    @Tag(name = "4. Recipient")
    @Operation(summary = "Check the recipient (acmt.023 out, acmt.024 back)",
            description = """
                    Sends the proxy or account to the destination's directory. `VERIFIED` comes with a masked display name \
                    for the sender to confirm (a mandatory fraud control) and a `lookupId` for the payment; `FAILED` with a \
                    reason code. Use `values` as `GET /countries/{country}/address-types` describes, hidden inputs included.""",
            requestBody = @io.swagger.v3.oas.annotations.parameters.RequestBody(content = @Content(mediaType = "application/json", examples = {
                    @ExampleObject(name = "Mobile number that resolves", value = LOOKUP),
                    @ExampleObject(name = "Mobile number not registered", value = LOOKUP_NOT_FOUND)})))
    @ApiResponse(responseCode = "200", content = @Content(mediaType = "application/json", examples = {
            @ExampleObject(name = "Verified", value = LOOKUP_VERIFIED),
            @ExampleObject(name = "Not found", value = LOOKUP_FAILED)}))
    @PostMapping("/recipients/lookup")
    public SetupService.LookupResponse lookup(@RequestBody SetupService.LookupRequest req) {
        return setup.lookup(req);
    }

    @Tag(name = "5. Payment")
    @Operation(summary = "Send the payment (pacs.008)",
            description = """
                    Checks, in order: the quote and lookup exist and are in the same test mode as this sender, the quote \
                    hasn't expired (DS04), the one-time code (AE001), and the balance (AM04). Then the account is debited and \
                    the pacs.008 goes to NexusPay. The answer is `SUBMITTED`; follow it with `GET /payments/{uetr}`. \
                    In the demo, any 6 digits are a valid code, and a `reference` containing `reject` is rejected.""",
            requestBody = @io.swagger.v3.oas.annotations.parameters.RequestBody(content = @Content(mediaType = "application/json", examples =
                    @ExampleObject(name = "Pay with the chosen quote", value = PAY))))
    @ApiResponse(responseCode = "200", content = @Content(mediaType = "application/json", examples = @ExampleObject(name = "Submitted", value = PAYMENT_SUBMITTED)))
    @ApiResponse(responseCode = "401", description = "Wrong one-time code (AE001)")
    @ApiResponse(responseCode = "409", description = "Quote expired (DS04), not enough money (AM04), unknown or mismatched "
            + "quote or lookup, or TEST_MODE_MISMATCH")
    @PostMapping("/payments")
    public PaymentService.Payment pay(@RequestBody PaymentService.PaymentRequest req) {
        return payments.pay(req);
    }

    @Tag(name = "5. Payment")
    @Operation(summary = "Follow a payment until it arrives or is rejected (pacs.002)",
            description = """
                    Poll about once a second. `SUBMITTED` and `PENDING` are in flight; `ACCC` means accepted and credited; \
                    `RJCT` (or `BLCK`) means rejected, with a reason code, and the sender is refunded (`refunded: true`). \
                    In the demo a payment is PENDING after 1.5 s and final after 4 s.""")
    @ApiResponse(responseCode = "200", content = @Content(mediaType = "application/json", examples = {
            @ExampleObject(name = "Arrived", value = PAYMENT_ARRIVED),
            @ExampleObject(name = "Rejected and refunded", value = PAYMENT_REJECTED)}))
    @ApiResponse(responseCode = "404", description = "No such payment (BE904)")
    @GetMapping("/payments/{uetr}")
    public PaymentService.Payment payment(
            @Parameter(description = "The payment's UETR, from the POST /payments answer",
                    example = "6d1f3a7e-2b94-4c58-8e01-9a3b5c7d2f46") @PathVariable String uetr) {
        return payments.get(uetr);
    }
}
