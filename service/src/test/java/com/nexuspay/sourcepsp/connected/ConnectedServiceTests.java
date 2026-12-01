package com.nexuspay.sourcepsp.connected;

import static com.nexuspay.sourcepsp.support.FakeHttp.resource;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.nexuspay.sourcepsp.support.FakeHttp;
import com.nexuspay.sourcepsp.support.FakeHttp.Answer;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * The service wired as deployed when connected: PostgreSQL (accounts, payments, journal) and a fake
 * source-ips-operator answering with NexusPay's real responses. Accounts → quote → lookup → pay → pacs.002 ACCC.
 */
@SpringBootTest(properties = {"spring.profiles.active=connected-test", "spring.docker.compose.enabled=false",
        "source-psp.follow-up.every-ms=3600000"})
@Import(ConnectedServiceTests.Postgres.class)
class ConnectedServiceTests {

    @TestConfiguration(proxyBeanMethods = false)
    static class Postgres {
        @Bean
        @ServiceConnection
        PostgreSQLContainer postgres() {
            return new PostgreSQLContainer("postgres:18");
        }
    }

    static final FakeHttp OPERATOR = new FakeHttp();

    @DynamicPropertySource
    static void operator(DynamicPropertyRegistry r) {
        r.add("source-psp.source-ips.url", OPERATOR::url);
    }

    @AfterAll
    static void stop() {
        OPERATOR.close();
    }

    @Autowired
    WebApplicationContext context;

    MockMvc mvc;

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders.webAppContextSetup(context).build();
        OPERATOR.reset();
        OPERATOR.route("/v1/countries", Answer.json(200, resource("countries.json")));
        OPERATOR.route("/v1/quotes", Answer.json(200, resource("quotes.json")
                .replace("2026-11-28T09:40:01.000Z", Instant.now().plusSeconds(600).toString())));
        OPERATOR.route("/v1/iso20022/acmt023", Answer.xml(200, resource("acmt024-verified.xml")));
    }

    private String postJson(String path, String body) throws Exception {
        return mvc.perform(post(path).contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
    }

    @Test
    void aPaymentFromQuoteToCredit() throws Exception {
        String accounts = mvc.perform(get("/api/accounts")).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat(JsonPath.<List<String>>read(accounts, "$[*].id")).containsExactly("acc-1", "acc-2");
        String before = JsonPath.read(accounts, "$[0].available.amount");

        String quote = postJson("/api/quotes", "{\"accountId\":\"acc-1\",\"destinationCountry\":\"SG\",\"amountType\":\"SEND\",\"amount\":\"100.00\"}");
        assertThat(JsonPath.<String>read(quote, "$.chosen.receive.amount")).isEqualTo("135.00");
        assertThat(JsonPath.<String>read(quote, "$.chosen.send.amount")).isEqualTo("100.00");
        String quoteId = JsonPath.read(quote, "$.chosen.quoteId");

        String lookup = postJson("/api/recipients/lookup", "{\"destinationCountry\":\"SG\",\"addressTypeId\":\"SGMBNO\","
                + "\"values\":{\"accountOrProxyId\":\"+6581234567\",\"addressTypeCode\":\"MBNO\"}}");
        assertThat(JsonPath.<String>read(lookup, "$.status")).isEqualTo("VERIFIED");
        String lookupId = JsonPath.read(lookup, "$.lookupId");

        String payment = postJson("/api/payments", "{\"accountId\":\"acc-1\",\"quoteId\":\"" + quoteId + "\",\"lookupId\":\"" + lookupId
                + "\",\"details\":{},\"reference\":\"Invoice 4711\",\"timeCritical\":false,\"otp\":\"123456\"}");
        String uetr = JsonPath.read(payment, "$.uetr");
        assertThat(OPERATOR.to("/v1/iso20022/pacs008")).singleElement().satisfies(r -> assertThat(r.body()).contains(uetr, quoteId));
        String debited = JsonPath.read(mvc.perform(get("/api/accounts")).andReturn().getResponse().getContentAsString(), "$[0].available.amount");
        assertThat(new java.math.BigDecimal(debited)).isEqualByComparingTo(new java.math.BigDecimal(before).subtract(new java.math.BigDecimal("100.00")));

        String pacs002 = resource("pacs002-accc.xml").replace("3f2b1c9e-7a4d-4e8b-9c1a-5d6e7f8a9b0c", uetr);
        mvc.perform(post("/iso20022/pacs002").contentType(MediaType.APPLICATION_XML).content(pacs002)).andExpect(status().isAccepted());
        String done = mvc.perform(get("/api/payments/" + uetr)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat(JsonPath.<String>read(done, "$.status")).isEqualTo("ACCC");
    }

    @Test
    void aRejectedPaymentIsRefunded() throws Exception {
        String before = JsonPath.read(mvc.perform(get("/api/accounts")).andReturn().getResponse().getContentAsString(), "$[0].available.amount");
        String quoteId = JsonPath.read(postJson("/api/quotes",
                "{\"accountId\":\"acc-1\",\"destinationCountry\":\"SG\",\"amountType\":\"SEND\",\"amount\":\"100.00\"}"), "$.chosen.quoteId");
        String lookupId = JsonPath.read(postJson("/api/recipients/lookup", "{\"destinationCountry\":\"SG\",\"addressTypeId\":\"SGMBNO\","
                + "\"values\":{\"proxy\":\"+6581234567\",\"addressTypeCode\":\"MBNO\"}}"), "$.lookupId");
        String uetr = JsonPath.read(postJson("/api/payments", "{\"accountId\":\"acc-1\",\"quoteId\":\"" + quoteId + "\",\"lookupId\":\""
                + lookupId + "\",\"details\":{},\"timeCritical\":false,\"otp\":\"123456\"}"), "$.uetr");
        String rjct = resource("pacs002-accc.xml").replace("3f2b1c9e-7a4d-4e8b-9c1a-5d6e7f8a9b0c", uetr)
                .replace("<TxSts>ACCC</TxSts>", "<TxSts>RJCT</TxSts><StsRsnInf><Rsn><Cd>AC04</Cd></Rsn></StsRsnInf>");
        // A fresh Message ID for this delivery (the journal ignores a repeated one).
        rjct = rjct.replaceFirst("<MsgId>[^<]+</MsgId>", "<MsgId>20261128NXPS02199999999NXGWSGSGXXXX</MsgId>");
        mvc.perform(post("/iso20022/pacs002").contentType(MediaType.APPLICATION_XML).content(rjct)).andExpect(status().isAccepted());
        String done = mvc.perform(get("/api/payments/" + uetr)).andReturn().getResponse().getContentAsString();
        assertThat(JsonPath.<String>read(done, "$.status")).isEqualTo("RJCT");
        assertThat(JsonPath.<Boolean>read(done, "$.refunded")).isTrue();
        String after = JsonPath.read(mvc.perform(get("/api/accounts")).andReturn().getResponse().getContentAsString(), "$[0].available.amount");
        assertThat(after).isEqualTo(before);
    }
}
