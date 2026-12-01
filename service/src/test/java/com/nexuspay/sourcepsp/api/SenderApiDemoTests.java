package com.nexuspay.sourcepsp.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.nexuspay.sourcepsp.core.SessionFilter;
import com.nexuspay.sourcepsp.core.Sessions;
import jakarta.servlet.http.Cookie;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

/** The sender API in a mock session (test/test): every call is answered inside source-psp. */
@SpringBootTest(properties = "spring.profiles.active=mock")
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_EACH_TEST_METHOD) // fresh balances per test
class SenderApiDemoTests {

    @Autowired
    WebApplicationContext context;

    MockMvc mvc;

    @BeforeEach
    void setUp() {
        Cookie session = new Cookie(Sessions.COOKIE, context.getBean(Sessions.class).signIn("test", "test").orElseThrow());
        mvc = MockMvcBuilders.webAppContextSetup(context).addFilters(context.getBean(SessionFilter.class))
                .defaultRequest(get("/").cookie(session)).build();
    }

    @Test
    void accountsAndCountries() throws Exception {
        String accounts = getOk("/api/accounts");
        assertThat(JsonPath.<List<String>>read(accounts, "$[*].id")).containsExactly("acc-1", "acc-2");
        assertThat(JsonPath.<String>read(accounts, "$[0].available.amount")).isEqualTo("2450.00");
        String countries = getOk("/api/countries");
        assertThat(JsonPath.<List<String>>read(countries, "$[*].code")).contains("IN", "SG", "DE");
        assertThat(JsonPath.<List<String>>read(getOk("/api/countries/IN/address-types"), "$[*].code")).containsExactly("VPA", "MBNO", "ACCT");
        assertThat(JsonPath.<String>read(getOk("/api/me"), "$.mode")).isEqualTo("MOCK");
    }

    @Test
    void testModeIsDecidedHereNotByTheBrowser() throws Exception {
        mvc.perform(get("/api/me").header("X-Test-Mode", "false"))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Test-Mode", "true"));
    }

    @Test
    void quoteChoosesTheTightestSpread() throws Exception {
        String q = quote("acc-1", "SG", "SEND", "100.00");
        List<String> rates = JsonPath.read(q, "$.offers[*].rate");
        assertThat(rates).hasSize(3);
        assertThat(JsonPath.<String>read(q, "$.chosen.rate")).isEqualTo(rates.getFirst());
        assertThat(rates.stream().map(java.math.BigDecimal::new).toList()).isSortedAccordingTo((a, b) -> b.compareTo(a));
        assertThat(JsonPath.<String>read(q, "$.chosen.send.amount")).isEqualTo("100.00");
        assertThat(JsonPath.<String>read(q, "$.mode")).isEqualTo("MOCK");
    }

    @Test
    void receiveModeDeliversAtLeastTheAmount() throws Exception {
        // SGD 0.01 buys about INR 0.71, so the smallest SGD amount that covers INR 5000 can arrive as up
        // to one SGD cent's worth more, never less.
        String q = quote("acc-2", "IN", "RECEIVE", "5000.00");
        var receive = new java.math.BigDecimal(JsonPath.<String>read(q, "$.chosen.receive.amount"));
        var oneSourceCent = new java.math.BigDecimal(JsonPath.<String>read(q, "$.chosen.rate")).movePointLeft(2);
        assertThat(receive).isGreaterThanOrEqualTo(new java.math.BigDecimal("5000.00"));
        assertThat(receive.subtract(new java.math.BigDecimal("5000.00"))).isLessThan(oneSourceCent);
    }

    @Test
    void ownCountryIsNotADestination() throws Exception {
        mvc.perform(post("/api/quotes").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"accountId\":\"acc-1\",\"destinationCountry\":\"DE\",\"amountType\":\"SEND\",\"amount\":\"10\"}"))
                .andExpect(status().isNotFound());
    }

    @Test
    void paymentArrivesAndDebitsTheAccount() throws Exception {
        String uetr = pay("acc-1", "SG", "100.00", "+65 8123 4567", "Rent", "123456");
        assertThat(JsonPath.<String>read(getOk("/api/accounts"), "$[0].available.amount")).isEqualTo("2350.00");
        Thread.sleep(4200);
        String p = getOk("/api/payments/" + uetr);
        assertThat(JsonPath.<String>read(p, "$.status")).isEqualTo("ACCC");
        assertThat(JsonPath.<String>read(p, "$.displayName")).isEqualTo("W** L***");
    }

    @Test
    void rejectedPaymentIsRefunded() throws Exception {
        String uetr = pay("acc-1", "SG", "100.00", "+65 8123 4567", "please reject", "123456");
        Thread.sleep(4200);
        String p = getOk("/api/payments/" + uetr);
        assertThat(JsonPath.<String>read(p, "$.status")).isEqualTo("RJCT");
        assertThat(JsonPath.<String>read(p, "$.reasonCode")).isEqualTo("AC04");
        assertThat(JsonPath.<Boolean>read(p, "$.refunded")).isTrue();
        assertThat(JsonPath.<String>read(getOk("/api/accounts"), "$[0].available.amount")).isEqualTo("2450.00");
    }

    @Test
    void checksBeforeDebiting() throws Exception {
        String failed = lookup("SG", "+65 8123 0000");
        assertThat(JsonPath.<String>read(failed, "$.status")).isEqualTo("FAILED");
        assertThat(JsonPath.<String>read(failed, "$.reasonCode")).isEqualTo("BE23");

        String quoteId = JsonPath.read(quote("acc-1", "SG", "SEND", "100.00"), "$.chosen.quoteId");
        String lookupId = JsonPath.read(lookup("SG", "+65 8123 4567"), "$.lookupId");
        mvc.perform(post("/api/payments").contentType(MediaType.APPLICATION_JSON).content(payBody("acc-1", quoteId, lookupId, "x", "12")))
                .andExpect(status().isUnauthorized());

        String big = JsonPath.read(quote("acc-1", "SG", "SEND", "5000.00"), "$.chosen.quoteId");
        String body = mvc.perform(post("/api/payments").contentType(MediaType.APPLICATION_JSON).content(payBody("acc-1", big, lookupId, "x", "123456")))
                .andExpect(status().isConflict()).andReturn().getResponse().getContentAsString();
        assertThat(JsonPath.<String>read(body, "$.reasonCode")).isEqualTo("AM04");
    }

    private String getOk(String path) throws Exception {
        return mvc.perform(get(path)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    }

    private String quote(String account, String country, String type, String amount) throws Exception {
        return mvc.perform(post("/api/quotes").contentType(MediaType.APPLICATION_JSON).content(
                        "{\"accountId\":\"" + account + "\",\"destinationCountry\":\"" + country + "\",\"amountType\":\"" + type
                                + "\",\"amount\":\"" + amount + "\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    }

    private String lookup(String country, String proxy) throws Exception {
        return mvc.perform(post("/api/recipients/lookup").contentType(MediaType.APPLICATION_JSON).content(
                        "{\"destinationCountry\":\"" + country + "\",\"addressTypeId\":\"" + country + "MBNO\",\"values\":{\"proxy\":\""
                                + proxy + "\",\"addressTypeCode\":\"MBNO\"}}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    }

    private static String payBody(String account, String quoteId, String lookupId, String reference, String otp) {
        return "{\"accountId\":\"" + account + "\",\"quoteId\":\"" + quoteId + "\",\"lookupId\":\"" + lookupId
                + "\",\"details\":{\"purpose\":\"FAMI\"},\"reference\":\"" + reference + "\",\"timeCritical\":true,\"otp\":\"" + otp + "\"}";
    }

    private String pay(String account, String country, String amount, String proxy, String reference, String otp) throws Exception {
        String quoteId = JsonPath.read(quote(account, country, "SEND", amount), "$.chosen.quoteId");
        String lookupId = JsonPath.read(lookup(country, proxy), "$.lookupId");
        String body = mvc.perform(post("/api/payments").contentType(MediaType.APPLICATION_JSON)
                        .content(payBody(account, quoteId, lookupId, reference, otp)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat(JsonPath.<String>read(body, "$.status")).isEqualTo("SUBMITTED");
        return JsonPath.read(body, "$.uetr");
    }
}
