package com.nexuspay.sourcepsp.config;

import io.swagger.v3.oas.models.ExternalDocumentation;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.tags.Tag;
import java.util.List;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * What the Swagger UI says about this service: what source-psp is, how a payment goes through its
 * endpoints in order, the profiles, the error format and test mode. Each endpoint's own summary,
 * description and samples are on {@code api.SenderApiController}.
 */
@Configuration
public class OpenApiConfig {

    static final String DESCRIPTION = """
            **source-psp** is the sender's bank in NexusPay (the *Source PSP* of the BIS Project Nexus model). \
            These endpoints serve its React screens: the sender picks an account and a country, gets quotes, \
            checks the recipient, and sends the payment. source-psp reaches NexusPay only through its own \
            payment system's operator (source-ips-operator), never directly.

            ### A payment, endpoint by endpoint
            1. `GET /api/accounts` and `GET /api/countries`: the sender's account fixes the source country and \
            currency; the countries are where NexusPay can send to.
            2. `POST /api/quotes`: EITHER the amount to send OR the exact amount to arrive. Every FX provider's \
            offer comes back; the service picks the tightest spread (highest rate) as `chosen`. Quotes are valid \
            for 10 minutes.
            3. `GET /api/countries/{country}/address-types`, then `POST /api/recipients/lookup` (acmt.023 / \
            acmt.024 behind it): the recipient's masked name, e.g. `W** L***`, for the sender to confirm.
            4. `GET /api/countries/{country}/requirements`: extra data the destination needs (e.g. purpose).
            5. `POST /api/payments` with the quote, the lookup and the one-time code: the account is debited \
            and the pacs.008 goes out. The answer is `SUBMITTED`.
            6. `GET /api/payments/{uetr}` every second until `ACCC` (accepted and credited) or `RJCT` (rejected, \
            money refunded). The whole payment completes within 60 seconds.

            ### Profiles
            - **demo** (`SPRING_PROFILES_ACTIVE=demo`): every NexusPay call is answered inside source-psp with \
            sample data (two sender accounts, three FX providers, test recipients). Nothing leaves the service \
            and no money moves. Try `+65 8123 4567` (verified), a number ending `0000` (not found, BE23) or a \
            message containing `reject` (rejected, AC04).
            - **any other profile:** source-ips-operator and core banking are not connected yet, so these \
            endpoints answer **503 `NOT_CONNECTED`** at once.

            ### Errors
            Every error is `{"reasonCode": "...", "description": "..."}`; the screens show `description`. \
            Reason codes are ISO 20022 / Nexus ones where one fits: `AM04` not enough money, `DS04` quote \
            expired, `AE001` wrong one-time code, `BE23` recipient not found, `AC04` account closed.

            ### Test mode
            The service decides test mode from the sender (in the demo profile it is always on) and ignores any \
            `X-Test-Mode` header that a caller sends. Every response carries `X-Test-Mode`, and quotes, lookups \
            and payments carry `testMode`. A test quote or lookup can't be used for a live payment, and the other \
            way round (409 `TEST_MODE_MISMATCH`).
            """;

    @Bean
    OpenAPI sourcePspOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("source-psp: sender API")
                        .version("v1")
                        .description(DESCRIPTION))
                .externalDocs(new ExternalDocumentation()
                        .description("README, section 6.1: sender screens and this API")
                        .url("https://github.com/teamnexuspay/source-psp#61-sender-screens-ui"))
                .tags(List.of(
                        new Tag().name("1. Session").description("Who is calling, and whether it is the demo"),
                        new Tag().name("2. Reference data").description("The sender's accounts and where NexusPay can send to"),
                        new Tag().name("3. Quotes").description("Rates and fees from every FX provider (journey steps 01–03)"),
                        new Tag().name("4. Recipient").description("How to address the recipient, and the name check (steps 04–06)"),
                        new Tag().name("5. Payment").description("Send, then follow it until it arrives (steps 07–09)"),
                        new Tag().name("Nexus messages").description("The ISO 20022 message profiles this service can validate")));
    }
}
