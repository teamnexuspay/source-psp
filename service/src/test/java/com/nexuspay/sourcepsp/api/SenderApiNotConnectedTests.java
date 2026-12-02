package com.nexuspay.sourcepsp.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.nexuspay.sourcepsp.core.SessionFilter;
import com.nexuspay.sourcepsp.core.Sessions;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

/** Sign-in decides the mode; without source-ips-operator configured, demo and live calls say so at once. */
@SpringBootTest(properties = {"spring.profiles.active=local", "source-psp.live-users=alice:secret"})
class SenderApiNotConnectedTests {

    @Autowired
    WebApplicationContext context;

    @Autowired
    Sessions sessions;

    MockMvc mvc;

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders.webAppContextSetup(context).addFilters(context.getBean(SessionFilter.class)).build();
    }

    private Cookie as(String user, String password) {
        return new Cookie(Sessions.COOKIE, sessions.signIn(user, password).orElseThrow());
    }

    @Test
    void signInDecidesTheMode() throws Exception {
        String body = mvc.perform(post("/api/session").contentType(MediaType.APPLICATION_JSON).content("{\"username\":\"demo\",\"password\":\"demo\"}"))
                .andExpect(status().isOk()).andExpect(header().string("Set-Cookie", org.hamcrest.Matchers.containsString("PSP_SESSION=")))
                .andReturn().getResponse().getContentAsString();
        assertThat(JsonPath.<String>read(body, "$.mode")).isEqualTo("DEMO");
        mvc.perform(post("/api/session").contentType(MediaType.APPLICATION_JSON).content("{\"username\":\"demo\",\"password\":\"nope\"}"))
                .andExpect(status().isUnauthorized());
        assertThat(sessions.find(sessions.signIn("alice", "secret").orElseThrow()).orElseThrow().mode().name()).isEqualTo("LIVE");
        assertThat(sessions.signIn("live", "live")).isEmpty();
    }

    @Test
    void withoutASessionOnlyMeAnswers() throws Exception {
        mvc.perform(get("/api/countries")).andExpect(status().isUnauthorized());
        String me = mvc.perform(get("/api/me")).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat(JsonPath.<Boolean>read(me, "$.signedIn")).isFalse();
    }

    @Test
    void demoAndLiveAnswer503WithoutTheOperator() throws Exception {
        for (Cookie c : new Cookie[] {as("demo", "demo"), as("alice", "secret")}) {
            String body = mvc.perform(get("/api/countries").cookie(c)).andExpect(status().isServiceUnavailable())
                    .andReturn().getResponse().getContentAsString();
            assertThat(JsonPath.<String>read(body, "$.reasonCode")).isEqualTo("NOT_CONNECTED");
            // Accounts are in memory in every mode.
            mvc.perform(get("/api/accounts").cookie(c)).andExpect(status().isOk());
        }
    }

    @Test
    void mockIsAnsweredInsideAndMarked() throws Exception {
        Cookie mock = as("test", "test");
        mvc.perform(get("/api/countries").cookie(mock).header("X-Demo-Mode", "true"))
                .andExpect(status().isOk()).andExpect(header().string("X-Test-Mode", "true"));
        mvc.perform(get("/api/me").cookie(as("demo", "demo"))).andExpect(header().string("X-Demo-Mode", "true"));
    }

    @Test
    void signOutEndsTheSession() throws Exception {
        Cookie c = as("test", "test");
        mvc.perform(delete("/api/session").cookie(c)).andExpect(status().isNoContent());
        mvc.perform(get("/api/accounts").cookie(c)).andExpect(status().isUnauthorized());
    }

    @Test
    void eachModeHasItsOwnBalances() throws Exception {
        Cookie mock = as("test", "test");
        Cookie demo = as("demo", "demo");
        String q = mvc.perform(post("/api/quotes").cookie(mock).contentType(MediaType.APPLICATION_JSON)
                .content("{\"accountId\":\"acc-1\",\"destinationCountry\":\"SG\",\"amountType\":\"SEND\",\"amount\":\"100.00\"}"))
                .andReturn().getResponse().getContentAsString();
        String l = mvc.perform(post("/api/recipients/lookup").cookie(mock).contentType(MediaType.APPLICATION_JSON)
                .content("{\"destinationCountry\":\"SG\",\"addressTypeId\":\"SGMBNO\",\"values\":{\"proxy\":\"+65 8123 4567\"}}"))
                .andReturn().getResponse().getContentAsString();
        String pay = "{\"accountId\":\"acc-1\",\"quoteId\":\"" + JsonPath.read(q, "$.chosen.quoteId") + "\",\"lookupId\":\""
                + JsonPath.read(l, "$.lookupId") + "\",\"details\":{},\"timeCritical\":false,\"otp\":\"123456\"}";
        mvc.perform(post("/api/payments").cookie(mock).contentType(MediaType.APPLICATION_JSON).content(pay)).andExpect(status().isOk());
        String mockBal = JsonPath.read(mvc.perform(get("/api/accounts").cookie(mock)).andReturn().getResponse().getContentAsString(), "$[0].available.amount");
        String demoBal = JsonPath.read(mvc.perform(get("/api/accounts").cookie(demo)).andReturn().getResponse().getContentAsString(), "$[0].available.amount");
        assertThat(mockBal).isNotEqualTo(demoBal);
        assertThat(demoBal).isEqualTo("2450.00");
        // A mock quote can't be paid from a demo session.
        mvc.perform(post("/api/payments").cookie(demo).contentType(MediaType.APPLICATION_JSON).content(pay)).andExpect(status().isConflict());
    }
}
