package com.nexuspay.sourcepsp.connected;

import static com.nexuspay.sourcepsp.support.FakeHttp.resource;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.nexuspay.sourcepsp.core.ApiException;
import com.nexuspay.sourcepsp.core.Mode;
import com.nexuspay.sourcepsp.ipsclient.SourceIpsClient;
import com.nexuspay.sourcepsp.ipsclient.SourceIpsClient.LookupResult;
import com.nexuspay.sourcepsp.ipsclient.SourceIpsClient.NexusQuote;
import com.nexuspay.sourcepsp.ipsclient.SourceIpsClient.QuoteQuery;
import com.nexuspay.sourcepsp.iso20022.NexusMessage;
import com.nexuspay.sourcepsp.payments.MemoryPaymentStore;
import com.nexuspay.sourcepsp.support.FakeHttp;
import com.nexuspay.sourcepsp.support.FakeHttp.Answer;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

/** The connector against a fake source-ips-operator answering with NexusPay's real responses. */
class HttpSourceIpsClientTest {

    private final FakeHttp operator = new FakeHttp();
    private final LookupWaiters waiters = new LookupWaiters();
    private final MemoryPaymentStore store = new MemoryPaymentStore();
    private final MessageJournal journal = new MessageJournal();
    private final HttpSourceIpsClient client = new HttpSourceIpsClient(operator.url(), Duration.ofSeconds(15),
            new PspMessages(PspMessagesTest.VALIDATOR, journal, "SRCPDEFFXXX", "Source PSP AG", "SIPSDEFFXXX", "TIP"),
            journal, waiters, store, PspMessagesTest.VALIDATOR);

    @AfterEach
    void stop() {
        operator.close();
    }

    @Test
    void countriesFromTheCountriesApi() {
        operator.route("/v1/countries", Answer.json(200, resource("countries.json")));
        List<SourceIpsClient.Country> c = client.countries();
        assertThat(c).extracting(SourceIpsClient.Country::code).containsExactly("DE", "SG");
        assertThat(c.get(1).currency()).isEqualTo("SGD");
        assertThat(c.get(1).currencyName()).isEqualTo("Singapore Dollar");
        assertThat(c.get(1).maxAmount()).isEqualTo("200000");
        assertThat(c.get(1).highPriority()).isTrue();
    }

    @Test
    void addressTypesWithTheirInputs() {
        operator.route("/v1/countries/SG/address-types-and-inputs", Answer.json(200, resource("address-types-sg.json")));
        List<SourceIpsClient.AddressType> t = client.addressTypes("SG");
        assertThat(t).extracting(SourceIpsClient.AddressType::code).containsExactly("MBNO", "ACCT");
        assertThat(t.getFirst().label()).isEqualTo("Mobile number");
        assertThat(t.getFirst().inputs()).extracting(SourceIpsClient.AddressInput::name).contains("accountOrProxyId", "addressTypeCode");
        assertThat(t.getFirst().inputs().getFirst().pattern()).startsWith("^\\+");
    }

    @Test
    void requirementsFromRequiredMessageElements() {
        operator.route("/v1/countries", Answer.json(200, resource("countries.json").replaceFirst("\"pacs008\":\\[\\]",
                "\"pacs008\":[\"/Document/FIToFICstmrCdtTrf/CdtTrfTxInf/Purp/Cd\"]")));
        assertThat(client.requirements("DE")).extracting(SourceIpsClient.Requirement::name).containsExactly("purpose");
        assertThat(client.requirements("SG")).isEmpty();
    }

    @Test
    void quotesWithAmountsAndRouting() {
        operator.route("/v1/quotes", Answer.json(200, resource("quotes.json")));
        List<NexusQuote> q = client.quotes(new QuoteQuery("DE", "EUR", "SG", "SGD", false, 9850));
        assertThat(q).hasSize(1);
        NexusQuote n = q.getFirst();
        assertThat(n.rate()).isEqualByComparingTo("1.3774");
        assertThat(n.sourceInterbankMinor()).isEqualTo(9850);
        assertThat(n.destinationInterbankMinor()).isEqualTo(13567);
        assertThat(n.destinationFeeMinor()).isEqualTo(67);
        assertThat(n.creditMinor()).isEqualTo(13500);
        assertThat(n.routing()).isEqualTo(new SourceIpsClient.Routing("SRCSDEFFXXX", "FXPEUR0001", "DSTSSGSGXXX", "FXPSGD0001"));
        assertThat(operator.to("/v1/quotes").getFirst().path()).contains("amountCurrency=EUR", "amount=98.50", "finInstId=SRCPDEFFXXX");

        client.quotes(new QuoteQuery("DE", "EUR", "SG", "SGD", true, 13500));
        assertThat(operator.to("/v1/quotes").get(1).path()).contains("amountCurrency=SGD", "amount=135.00");
    }

    @Test
    void demoSessionsMarkTheirCalls() throws Exception {
        operator.route("/v1/countries", Answer.json(200, resource("countries.json")));
        Mode.as(Mode.DEMO, client::countries);
        assertThat(operator.to("/v1/countries").getFirst().header("x-demo-mode")).isEqualTo("true");
    }

    @Test
    void anOperatorErrorIsReported() {
        operator.route("/v1/countries", Answer.json(500, "{}"));
        assertThatThrownBy(client::countries).isInstanceOf(ApiException.class);
        operator.down = true;
        assertThatThrownBy(client::countries).isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.status()).isEqualTo(503));
    }

    @Test
    void lookupAnsweredInTheSameCall() {
        operator.route("/v1/iso20022/acmt023", Answer.xml(200, resource("acmt024-verified.xml")));
        LookupResult r = client.lookup("SG", "SGMBNO", Map.of("accountOrProxyId", "+6581234567", "addressTypeCode", "MBNO"));
        assertThat(r.verified()).isTrue();
        assertThat(r.creditorAccount()).isEqualTo("1234567890");
        assertThat(r.creditorAgentBic()).isEqualTo("DSTPSGSGXXX");
        FakeHttp.Request sent = operator.to("/v1/iso20022/acmt023").getFirst();
        assertThat(sent.header("prefer")).isEqualTo("wait=10");
        assertThat(PspMessagesTest.VALIDATOR.validate(sent.body().getBytes(StandardCharsets.UTF_8), NexusMessage.ACMT_023_INBOUND).valid()).isTrue();
        assertThat(sent.body()).contains("<Cd>MBNO</Cd>", "<Id>+6581234567</Id>");
    }

    @Test
    void lookupAnsweredLaterByDelivery() throws Exception {
        operator.route("/v1/iso20022/acmt023", Answer.json(202, "{}"));
        Thread delivery = Thread.ofVirtual().start(() -> {
            while (operator.to("/v1/iso20022/acmt023").isEmpty()) {
                Thread.onSpinWait();
            }
            String vid = verificationId(operator.to("/v1/iso20022/acmt023").getFirst().body());
            String acmt024 = resource("acmt024-verified.xml").replace("20261128SIPSDEFFXXXSRCPDEFFXXX00001", vid);
            sleep(200);
            waiters.complete(vid, acmt024.getBytes(StandardCharsets.UTF_8));
        });
        LookupResult r = client.lookup("SG", "SGMBNO", Map.of("proxy", "+6581234567", "addressTypeCode", "MBNO"));
        delivery.join();
        assertThat(r.verified()).isTrue();
    }

    @Test
    void lookupWithNoAnswerTimesOut() {
        operator.route("/v1/iso20022/acmt023", Answer.json(202, "{}"));
        LookupResult r = client.lookup("SG", "SGMBNO", Map.of("proxy", "+6581234567", "addressTypeCode", "MBNO"));
        assertThat(r.verified()).isFalse();
        assertThat(r.reasonCode()).isEqualTo("AB05");
    }

    @Test
    void negativeAndRefusedLookups() {
        String negative = resource("acmt024-verified.xml").replace("<Vrfctn>true</Vrfctn>", "<Vrfctn>false</Vrfctn><Rsn><Cd>BE23</Cd></Rsn>");
        operator.once(Answer.xml(200, negative));
        LookupResult r = client.lookup("SG", "SGMBNO", Map.of("proxy", "+6581230000", "addressTypeCode", "MBNO"));
        assertThat(r.verified()).isFalse();
        operator.once(Answer.json(403, "{\"statusCode\":\"RJCT\",\"reasonCode\":\"AG01\"}"));
        LookupResult refused = client.lookup("SG", "SGMBNO", Map.of("proxy", "+6581234567", "addressTypeCode", "MBNO"));
        assertThat(refused.verified()).isFalse();
        assertThat(refused.reasonCode()).isEqualTo("AG01");
        assertThat(client.lookup("SG", "SGMBNO", Map.of()).reasonCode()).isEqualTo("BE23");
    }

    @Test
    void submitSendsAValidPacs008() {
        String uetr = UUID.randomUUID().toString();
        String msgId = client.submit(PspMessagesTest.order(uetr, PspMessagesTest.tan(), Map.of()));
        FakeHttp.Request sent = operator.to("/v1/iso20022/pacs008").getFirst();
        assertThat(sent.body()).contains(uetr, msgId);
        assertThat(sent.header("x-demo-mode")).isNull();
        assertThat(sent.header("x-test-mode")).isNull();
        assertThat(PspMessagesTest.VALIDATOR.validate(sent.body().getBytes(StandardCharsets.UTF_8), NexusMessage.PACS_008_INBOUND).valid()).isTrue();
        assertThat(journal.sent(msgId)).isPresent();

        client.resend(msgId, Mode.LIVE);
        assertThat(operator.to("/v1/iso20022/pacs008")).hasSize(2).extracting(FakeHttp.Request::body).containsOnly(sent.body());
    }

    @Test
    void aRefusedPaymentIsAnErrorAndADoubtfulOneIsUncertain() {
        operator.once(Answer.json(403, "{\"statusCode\":\"RJCT\",\"reasonCode\":\"AG01\"}"));
        assertThatThrownBy(() -> client.submit(PspMessagesTest.order(UUID.randomUUID().toString(), PspMessagesTest.tan(), Map.of())))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.reasonCode()).isEqualTo("AG01"));
        operator.once(Answer.json(503, "{}"));
        assertThatThrownBy(() -> client.submit(PspMessagesTest.order(UUID.randomUUID().toString(), PspMessagesTest.tan(), Map.of())))
                .isInstanceOfSatisfying(SourceIpsClient.SubmissionUncertainException.class, e -> assertThat(e.msgId()).isNotNull());
        operator.down = true;
        assertThatThrownBy(() -> client.submit(PspMessagesTest.order(UUID.randomUUID().toString(), PspMessagesTest.tan(), Map.of())))
                .isInstanceOf(SourceIpsClient.SubmissionUncertainException.class);
    }

    @Test
    void pacs028AndStatus() {
        String uetr = UUID.randomUUID().toString();
        client.pacs028(uetr, Mode.DEMO);
        FakeHttp.Request sent = operator.to("/v1/iso20022/pacs028").getFirst();
        assertThat(sent.body()).contains(uetr);
        assertThat(sent.header("x-demo-mode")).isEqualTo("true");
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> client.pacs028(uetr, Mode.MOCK)).isInstanceOf(IllegalStateException.class);
        assertThat(client.status(uetr).status()).isEqualTo("SUBMITTED");
    }

    private static String verificationId(String acmt023) {
        Matcher m = Pattern.compile("<Vrfctn>\\s*<Id>([^<]+)</Id>").matcher(acmt023);
        return m.find() ? m.group(1) : null;
    }

    private static void sleep(long ms) {
        try {
            Thread.sleep(ms);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
