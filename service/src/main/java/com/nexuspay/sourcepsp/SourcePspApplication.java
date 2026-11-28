package com.nexuspay.sourcepsp;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/** Source PSP: NexusPay participant service. See the repository README for its role and flows. */
@SpringBootApplication
public class SourcePspApplication {

    public static void main(String[] args) {
        SpringApplication.run(SourcePspApplication.class, args);
    }
}
