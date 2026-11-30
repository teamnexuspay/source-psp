package com.nexuspay.sourcepsp.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.nexuspay.sourcepsp.core.DemoGuard;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

/** Outside the demo profile nothing is connected yet: the API says so at once instead of hanging. */
@SpringBootTest(properties = "spring.profiles.active=local")
class SenderApiNotConnectedTests {

    @Autowired
    WebApplicationContext context;

    @Test
    void answers503WithAReason() throws Exception {
        var mvc = MockMvcBuilders.webAppContextSetup(context).build();
        String body = mvc.perform(get("/api/countries")).andExpect(status().isServiceUnavailable())
                .andReturn().getResponse().getContentAsString();
        assertThat(JsonPath.<String>read(body, "$.reasonCode")).isEqualTo("NOT_CONNECTED");
        mvc.perform(get("/api/accounts")).andExpect(status().isServiceUnavailable());
    }

    @Test
    void demoRefusesProdAndARealDownstream() {
        MockEnvironment prod = new MockEnvironment();
        prod.setActiveProfiles("demo", "prod");
        assertThatThrownBy(() -> new DemoGuard(prod, "", true)).hasMessageContaining("prod");
        MockEnvironment demo = new MockEnvironment();
        demo.setActiveProfiles("demo");
        assertThatThrownBy(() -> new DemoGuard(demo, "https://source-ips.example", true)).hasMessageContaining("URL");
        assertThatThrownBy(() -> new DemoGuard(demo, "", false)).hasMessageContaining("test-mode");
        new DemoGuard(demo, "", true);
    }
}
