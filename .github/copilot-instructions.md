# Project instructions

* Treat [README.md](../README.md) and [contracts/CONTRACTS.md](../contracts/CONTRACTS.md) as the product and data-contract sources of truth. Preserve the indirect Source PSP-to-Source IPS architecture; do not introduce direct calls from this service to NexusPay or the Hub.
* Keep the Gradle service in `service/`, the React/Vite UI in `ui/`, contract assets in `contracts/`, and design notes in `docs/`. The root build contains no application code.
* Use Java 25 and Spring Boot 4 patterns already in the repository. Keep the package boundaries in `com.nexuspay.sourcepsp`: `iso20022` for ISO/Nexus rules, `nexus` for Nexus wiring, `api` for sender-facing REST APIs, `core` for payments/accounts, `setup` for setup and reference data, `payments` for payment state and flows, and `ipsclient` for Source IPS integration.
* Define dependency versions in `gradle/libs.versions.toml` or the Spring Boot BOM, not with ad hoc service-level versions. Use the Gradle wrapper and preserve Kotlin DSL for build files.
* Keep `XsdValidator` and the Nexus runtime rules thread-safe. XSDs validate structure and formats only; implement and test business rules such as duplicate UETR/Message ID, quote matching and expiry, rate precision, and status mapping in application code.
* Do not hand-edit generated JAXB classes. The build generates them from `contracts/xsd`; only change schemas, samples, or contract tooling in `contracts/` when the shared data contract changes.
* Match Nexus and ISO 20022 values exactly: UTC milliseconds (`YYYY-MM-DDThh:mm:ss.sssZ`), UETR UUID v4, 35-character Message IDs, 8-decimal exchange rates, `DEBT` charges, and one transaction per message. Never log or expose personal data or raw XML beyond the audit log requirements.
* Keep outbound and inbound message handling direction-aware. Use `NexusMessage` profiles and their Java package convention rather than maintaining separate, brittle namespace mappings.
* Add or update JUnit 5 tests for behavior changes, especially `contracts/samples` validation and Nexus business rules. Reuse existing test patterns; the full application test needs Docker/Testcontainers.
* Keep React components in `ui/src/pages/` for setup/confirm/status flows and API calls in `ui/src/api/`. Use React Router, TanStack Query, and the service OpenAPI schema for UI integration. Do not cast API data without a validation or generated-schema approach.
* Never commit secrets or real customer data. Use environment variables for `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, and `PORT`, following `application.yaml`.
* Before finishing, run the smallest relevant checks:
  - Java or contract test: `./gradlew :service:test --tests "<fully.qualified.TestClass>"`
  - Full service build: `./gradlew --no-daemon :service:build`
  - UI validation: `cd ui && npm install && npm run typecheck && npm run build`
  - Contract validation: `python contracts/tools/validate.py inbound contracts/samples/*_inbound.xml` and `python contracts/tools/validate.py outbound contracts/samples/*_outbound.xml`
* CI must remain green: `.github/workflows/ci.yml` runs Java 25 Gradle build/tests, Node 22 UI build, Python 3.12 contract validation, and installs `lxml`.
