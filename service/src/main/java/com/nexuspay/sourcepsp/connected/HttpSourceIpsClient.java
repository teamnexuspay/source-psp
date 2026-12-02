package com.nexuspay.sourcepsp.connected;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.nexuspay.sourcepsp.core.ApiException;
import com.nexuspay.sourcepsp.core.Money;
import com.nexuspay.sourcepsp.core.Mode;
import com.nexuspay.sourcepsp.ipsclient.SourceIpsClient;
import com.nexuspay.sourcepsp.iso20022.NexusMessage;
import com.nexuspay.sourcepsp.iso20022.XsdValidator;
import com.nexuspay.sourcepsp.payments.PaymentStore;
import com.nexuspay.sourcepsp.payments.ReasonTexts;
import java.io.IOException;
import java.math.BigDecimal;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/**
 * source-psp's connector to source-ips-operator (README 4): the NexusPay setup APIs it relays, acmt.023 (answered in
 * the same call with {@code Prefer: wait=10}, or delivered later), pacs.008 and pacs.028. Every message carries
 * {@code X-Demo-Mode: true} in demo sessions and no mode header in live ones. Statuses arrive at {@link IpsDeliveriesController}.
 */
@Component
@Connected
public class HttpSourceIpsClient implements SourceIpsClient {

    // ---- NexusPay's JSON (only the fields used) ----
    @JsonIgnoreProperties(ignoreUnknown = true)
    record HubCurrency(String currencyCode, String maxAmount) { }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record HubCountry(String countryCode, String name, List<HubCurrency> currencies, Map<String, List<String>> requiredMessageElements,
                      List<String> supportedInstructionPriorities) { }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record HubLabel(String code, Map<String, String> title) { }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record HubAttributes(String name, String type, String pattern, String placeholder, String value, Boolean required) { }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record HubInput(HubLabel label, HubAttributes attributes) { }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record HubAddressType(String addressTypeId, String addressTypeCode, List<HubInput> inputs) { }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record HubMoney(String amount, String currency) { }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record HubAgent(String bic) { }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record HubAccount(String other, String iban) { }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record HubDebtorAgent(HubMoney interbankSettlementAmount) { }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record HubCreditorAgent(HubMoney interbankSettlementAmount, HubMoney chargesAmount, String creditorAccountAmount) { }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record HubQuote(String quoteId, String expiryDateTime, String fxpFinInstId, String exchangeRate, HubDebtorAgent debtorAgent,
                    HubAgent intermediaryAgent1, HubAccount intermediaryAgent1Account, HubAgent intermediaryAgent2,
                    HubAccount intermediaryAgent2Account, HubCreditorAgent creditorAgent) { }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record HubQuotes(List<HubQuote> quotes) { }

    private static final Pattern REASON = Pattern.compile("\"reasonCode\"\\s*:\\s*\"([^\"]+)\"");
    private static final Map<String, String> LABELS = Map.of("MBNO", "Mobile number", "NIDN", "National ID", "EMAL", "Email address",
            "ACCT", "Account number with bank", "CINC", "Company number", "VPA", "UPI ID", "TXID", "Tax ID");

    private final String base;
    private final Duration timeout;
    private final HttpClient http;
    private final JsonMapper json = JsonMapper.builder().build();
    private final PspMessages messages;
    private final MessageJournal journal;
    private final LookupWaiters waiters;
    private final PaymentStore store;
    private final XsdValidator validator;

    public HttpSourceIpsClient(@Value("${source-psp.source-ips.url}") String url,
                               @Value("${source-psp.source-ips.timeout:15s}") Duration timeout,
                               PspMessages messages, MessageJournal journal, LookupWaiters waiters, PaymentStore store,
                               XsdValidator validator) {
        this.base = url.trim().replaceAll("/+$", "");
        this.timeout = timeout;
        this.http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).connectTimeout(Duration.ofSeconds(5)).build();
        this.messages = messages;
        this.journal = journal;
        this.waiters = waiters;
        this.store = store;
        this.validator = validator;
    }

    // ---- reference data ----

    @Override
    public List<Country> countries() {
        HubCountry[] all = json.readValue(getOk("/v1/countries"), HubCountry[].class);
        List<Country> out = new ArrayList<>();
        for (HubCountry c : all) {
            if (c.currencies() == null || c.currencies().isEmpty()) {
                continue;
            }
            HubCurrency ccy = c.currencies().getFirst();
            String ccyName;
            try {
                ccyName = java.util.Currency.getInstance(ccy.currencyCode()).getDisplayName(java.util.Locale.ENGLISH);
            } catch (IllegalArgumentException e) {
                ccyName = ccy.currencyCode();
            }
            boolean high = c.supportedInstructionPriorities() != null && c.supportedInstructionPriorities().contains("HIGH");
            out.add(new Country(c.countryCode(), c.name(), ccy.currencyCode(), ccyName, ccy.maxAmount(), high));
        }
        return out;
    }

    @Override
    public List<AddressType> addressTypes(String country) {
        HubAddressType[] types = json.readValue(getOk("/v1/countries/" + code(country) + "/address-types-and-inputs"), HubAddressType[].class);
        List<AddressType> out = new ArrayList<>();
        for (HubAddressType t : types) {
            List<AddressInput> inputs = new ArrayList<>();
            for (HubInput in : t.inputs() == null ? List.<HubInput>of() : t.inputs()) {
                HubAttributes a = in.attributes();
                if (a == null) {
                    continue;
                }
                String label = in.label() == null || in.label().title() == null ? "" : in.label().title().getOrDefault("en", "");
                inputs.add(new AddressInput(a.name(), label, a.type(), a.pattern(), a.placeholder(), a.value(), Boolean.TRUE.equals(a.required())));
            }
            out.add(new AddressType(t.addressTypeId(), t.addressTypeCode(), LABELS.getOrDefault(t.addressTypeCode(), t.addressTypeCode()), inputs));
        }
        return out;
    }

    /** The pacs.008 elements the destination requires, as text inputs (purpose and the recipient's town have names the PSP knows). */
    @Override
    public List<Requirement> requirements(String country) {
        return countries0().stream().filter(c -> c.countryCode().equals(country)).findFirst()
                .map(c -> c.requiredMessageElements() == null ? List.<String>of() : c.requiredMessageElements().getOrDefault("pacs008", List.of()))
                .orElse(List.of()).stream()
                .map(e -> e.contains("Purp") ? new Requirement("purpose", "Purpose of the payment (ISO code, e.g. GDDS)", "text", null, true)
                        : e.contains("Cdtr") && e.contains("TwnNm") ? new Requirement("creditorTown", "Recipient's town or city", "text", null, true)
                        : new Requirement(e, e, "text", null, true))
                .toList();
    }

    private List<HubCountry> countries0() {
        return List.of(json.readValue(getOk("/v1/countries"), HubCountry[].class));
    }

    @Override
    public List<NexusQuote> quotes(QuoteQuery q) {
        String amountCcy = q.fixDestination() ? q.destinationCurrency() : q.sourceCurrency();
        String query = "sourceCountry=" + code(q.sourceCountry()) + "&sourceCurrency=" + code(q.sourceCurrency())
                + "&destinationCountry=" + code(q.destinationCountry()) + "&destinationCurrency=" + code(q.destinationCurrency())
                + "&amountCurrency=" + code(amountCcy) + "&amount=" + BigDecimal.valueOf(q.amountMinor(), 2).toPlainString()
                + "&finInstIdType=BICFI&finInstId=" + messages.bic();
        HubQuotes r = json.readValue(getOk("/v1/quotes?" + query), HubQuotes.class);
        List<NexusQuote> out = new ArrayList<>();
        for (HubQuote h : r.quotes() == null ? List.<HubQuote>of() : r.quotes()) {
            out.add(new NexusQuote(h.quoteId(), h.fxpFinInstId(), h.fxpFinInstId(), new BigDecimal(h.exchangeRate()), null,
                    Money.toMinor(h.debtorAgent().interbankSettlementAmount().amount()),
                    Money.toMinor(h.creditorAgent().interbankSettlementAmount().amount()),
                    Money.toMinor(h.creditorAgent().chargesAmount().amount()),
                    Money.toMinor(h.creditorAgent().creditorAccountAmount()),
                    h.expiryDateTime() == null ? null : Instant.parse(h.expiryDateTime()),
                    new Routing(h.intermediaryAgent1().bic(), account(h.intermediaryAgent1Account()),
                            h.intermediaryAgent2().bic(), account(h.intermediaryAgent2Account()))));
        }
        return out;
    }

    private static String account(HubAccount a) {
        return a == null ? null : a.other() != null ? a.other() : a.iban();
    }

    // ---- recipient lookup ----

    @Override
    public LookupResult lookup(String country, String addressTypeId, Map<String, String> values) {
        String id = first(values, "accountOrProxyId", "proxy", "accountNumber");
        if (id == null || id.isBlank()) {
            return LookupResult.failed("BE23", "Enter the recipient's details");
        }
        String code = Optional.ofNullable(values.get("addressTypeCode")).orElseGet(() ->
                addressTypes(country).stream().filter(t -> t.id().equals(addressTypeId)).map(AddressType::code).findFirst().orElse(""));
        id = id.trim();
        PspMessages.Built m = "ACCT".equals(code)
                ? messages.acmt023(country, null, null, id.replaceAll("\\s", ""), first(values, "finInstId", "bicfi", "bic"))
                : messages.acmt023(country, code, id, null, null);
        journal.record("SENT", "acmt.023.001.04", m.msgId(), null, m.xml());
        CompletableFuture<byte[]> later = waiters.register(m.verificationId());
        HttpResponse<byte[]> r = send(post("/v1/iso20022/acmt023", m.xml()).header("Prefer", "wait=10").build());
        byte[] answer;
        if (r.statusCode() == 200) {
            answer = r.body();
            waiters.complete(m.verificationId(), answer);
        } else if (r.statusCode() == 202) {
            answer = waiters.await(m.verificationId(), later, Duration.ofSeconds(5)).orElse(null);
            if (answer == null) {
                return LookupResult.failed("AB05", "The recipient's bank did not answer in time: try again");
            }
        } else {
            waiters.complete(m.verificationId(), new byte[0]);
            return LookupResult.failed(reason(r.body(), "DS28"), "The recipient check could not be made");
        }
        return readAcmt024(answer);
    }

    LookupResult readAcmt024(byte[] xml) {
        if (!validator.validate(xml, NexusMessage.ACMT_024_OUTBOUND).valid()) {
            return LookupResult.failed("FF02", "The answer to the recipient check was not valid");
        }
        XmlFields f = XmlFields.of(xml);
        if (!"true".equals(f.text("Rpt", "Vrfctn"))) {
            String code = f.text("Rpt", "Rsn", "Cd");
            return LookupResult.failed(code == null ? "NORR" : code, ReasonTexts.of(code == null ? "NORR" : code));
        }
        String name = f.text("UpdtdPtyAndAcctId", "Pty", "Nm");
        String acct = Optional.ofNullable(f.text("UpdtdPtyAndAcctId", "Acct", "Id", "Othr", "Id")).orElse(f.text("UpdtdPtyAndAcctId", "Acct", "Id", "IBAN"));
        String agent = f.text("UpdtdPtyAndAcctId", "Agt", "FinInstnId", "BICFI");
        return new LookupResult(true, name, agent, null, null, name, acct, agent);
    }

    // ---- payments ----

    @Override
    public String submit(PaymentOrder order) {
        PspMessages.Built m = messages.pacs008(order);
        journal.record("SENT", "pacs.008.001.13", m.msgId(), order.uetr(), m.xml());
        send008(m.msgId(), m.xml(), order.mode());
        return m.msgId();
    }

    /** Sends a journaled pacs.008 again (the follow-up job, after an uncertain submission). */
    public void resend(String msgId, Mode mode) {
        byte[] xml = journal.sent(msgId).orElseThrow(() -> new IllegalStateException("no pacs.008 " + msgId));
        send008(msgId, xml, mode);
    }

    private void send008(String msgId, byte[] xml, Mode mode) {
        HttpResponse<byte[]> r;
        try {
            r = http.send(post("/v1/iso20022/pacs008", xml, mode).build(), HttpResponse.BodyHandlers.ofByteArray());
        } catch (IOException e) {
            throw new SubmissionUncertainException(msgId, "source-ips-operator unreachable: " + e.getMessage(), e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new SubmissionUncertainException(msgId, "interrupted", e);
        }
        if (r.statusCode() == 202) {
            return;
        }
        if (r.statusCode() >= 500 || r.statusCode() == 429) {
            throw new SubmissionUncertainException(msgId, "source-ips-operator answered " + r.statusCode(), null);
        }
        String code = reason(r.body(), "FF02");
        throw new ApiException(r.statusCode() == 403 ? 403 : 422, code, ReasonTexts.of(code));
    }

    /** A pacs.028 for a payment with no final status. */
    public void pacs028(String uetr, Mode mode) {
        PspMessages.Built m = messages.pacs028(uetr);
        journal.record("SENT", "pacs.028.001.06", m.msgId(), uetr, m.xml());
        HttpResponse<byte[]> r = send(post("/v1/iso20022/pacs028", m.xml(), mode).build());
        if (r.statusCode() / 100 != 2) {
            throw new IllegalStateException("pacs.028 refused: " + r.statusCode());
        }
    }

    @Override
    public Status status(String uetr) {
        return store.find(uetr)
                .map(p -> new Status(p.status(), p.reasonCode(), p.reasonText(), p.completedAt() == null ? null : Instant.parse(p.completedAt())))
                .orElse(new Status("SUBMITTED", null, null, null));
    }

    // ---- HTTP ----

    private HttpRequest.Builder post(String path, byte[] xml) {
        return post(path, xml, Mode.current());
    }

    private HttpRequest.Builder post(String path, byte[] xml, Mode mode) {
        return marked(HttpRequest.newBuilder(URI.create(base + path)).timeout(timeout)
                .header("Content-Type", "application/xml"), mode)
                .POST(HttpRequest.BodyPublishers.ofByteArray(xml));
    }

    /** Demo calls carry X-Demo-Mode: true so the next service runs in demo mode; live calls carry no mode header. */
    static HttpRequest.Builder marked(HttpRequest.Builder b, Mode mode) {
        if (mode == Mode.MOCK) {
            throw new IllegalStateException("a mock session must not reach source-ips-operator");
        }
        return mode == Mode.DEMO ? b.header(Mode.DEMO_HEADER, "true") : b;
    }

    private byte[] getOk(String pathAndQuery) {
        HttpRequest req = marked(HttpRequest.newBuilder(URI.create(base + pathAndQuery)).timeout(timeout)
                .header("Accept", "application/json"), Mode.current()).GET().build();
        HttpResponse<byte[]> r = send(req);
        if (r.statusCode() == 404) {
            throw new ApiException(404, reason(r.body(), "NOT_FOUND"), "NexusPay has no such data");
        }
        if (r.statusCode() / 100 != 2) {
            throw new ApiException(502, reason(r.body(), "NEXUS_ERROR"), "NexusPay answered " + r.statusCode());
        }
        return r.body();
    }

    private HttpResponse<byte[]> send(HttpRequest req) {
        try {
            return http.send(req, HttpResponse.BodyHandlers.ofByteArray());
        } catch (IOException e) {
            throw new ApiException(503, "NEXUS_UNAVAILABLE", "source-ips-operator can't be reached: try again");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ApiException(503, "NEXUS_UNAVAILABLE", "interrupted");
        }
    }

    private static String reason(byte[] body, String fallback) {
        Matcher m = REASON.matcher(new String(body == null ? new byte[0] : body, StandardCharsets.UTF_8));
        return m.find() ? m.group(1) : fallback;
    }

    private static String code(String s) {
        return URLEncoder.encode(s == null ? "" : s, StandardCharsets.UTF_8);
    }

    private static String first(Map<String, String> values, String... keys) {
        for (String k : keys) {
            String v = values.get(k);
            if (v != null && !v.isBlank()) {
                return v;
            }
        }
        return null;
    }
}
