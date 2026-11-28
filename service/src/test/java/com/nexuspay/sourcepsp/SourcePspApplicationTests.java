package com.nexuspay.sourcepsp;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

/** Starts the whole service with the in-memory local profile. */
@SpringBootTest(properties = "spring.profiles.active=local")
class SourcePspApplicationTests {

    @Test
    void contextLoads() {
    }
}
