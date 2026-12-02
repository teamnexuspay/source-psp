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
 * endpoints in order, the modes, the error format and the mode rules. Each endpoint's own summary,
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

            ### Modes (from the sign-in, `POST /api/session`)
            - **mock** (`test` / `test`): every NexusPay call is answered inside source-psp with sample data (three FX \
            providers, test recipients); nothing leaves the service. Responses carry `X-Test-Mode: true`. Try \
            `+65 8123 4567` (verified), a number ending `0000` (not found, BE23) or a message containing `reject` (AC04).
            - **demo** (`demo` / `demo`): real calls to source-ips-operator, each marked `X-Demo-Mode: true` so it runs \
            in demo mode too; NexusPay's answers arrive at `/iso20022/*`. Responses carry `X-Demo-Mode: true`.
            - **live** (users in `source-psp.live-users`): real calls with no mode header.
            Data is in memory in every mode, with separate balances per mode. Without a session the API answers \
            **401 `SIGN_IN_REQUIRED`**; demo and live answer **503 `NOT_CONNECTED`** while `source-psp.source-ips.url` is empty.

            ### Errors
            Every error is `{"reasonCode": "...", "description": "..."}`; the screens show `description`. \
            Reason codes are ISO 20022 / Nexus ones where one fits: `AM04` not enough money, `DS04` quote \
            expired, `AE001` wrong one-time code, `BE23` recipient not found, `AC04` account closed.

            ### Mode rules
            Only the sign-in decides the mode: mode headers a browser sends are ignored. Quotes, lookups and payments \
            carry their `mode`, and one made in one mode can't be used in another (409 `MODE_MISMATCH`).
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
                        new Tag().name("1. Session").description("Sign in and out; who is calling, and in which mode"),
                        new Tag().name("2. Reference data").description("The sender's accounts and where NexusPay can send to"),
                        new Tag().name("3. Quotes").description("Rates and fees from every FX provider (journey steps 01–03)"),
                        new Tag().name("4. Recipient").description("How to address the recipient, and the name check (steps 04–06)"),
                        new Tag().name("5. Payment").description("Send, then follow it until it arrives (steps 07–09)"),
                        new Tag().name("Nexus messages").description("The ISO 20022 message profiles this service can validate")));
    }
}
