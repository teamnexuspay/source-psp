# Source PSP

**Indirect participant, through its IPS operator.** Gets reference data and FX quotes, picks a quote (may add a markup), resolves the proxy, shows the name, screens for sanctions, debits the Sender (step 1) and sends the `pacs.008` (step 2). Tells the Sender when it's done (step 13).

> The Sender's bank or wallet: builds the payment, shows the Sender exactly what will happen, debits the Sender and starts the cross-border payment.

Part of the **NexusPay** proof of concept: a multilateral instant cross-border payment scheme that implements the BIS Innovation Hub **Project Nexus** specification on **Hyperledger Fabric**. Each participant in a Nexus payment is a separate repository.

**Status:** specification, ready for implementation · **Owner:** NexusPay Technical Operator · **Contact:** teamnexuspay@gmail.com

---

## 1. Where this repo fits

| Repo | Participant |
|---|---|
| [`nexuspay-gateway`](https://github.com/teamnexuspay/nexuspay-gateway) | NexusPay hub: Drunix ledger platform (a Hyperledger Fabric fork), the `nexuspay` chaincode, the Source and Destination Gateways and the network configuration ([`nexuspay-network/`](https://github.com/teamnexuspay/nexuspay-gateway/tree/main/nexuspay-network)) |
| [`source-psp`](https://github.com/teamnexuspay/source-psp) | Source PSP **← this repo** |
| [`source-ips-operator`](https://github.com/teamnexuspay/source-ips-operator) | Source IPS Operator |
| [`fxp`](https://github.com/teamnexuspay/fxp) | FX Provider (FXP) |
| [`source-sap`](https://github.com/teamnexuspay/source-sap) | Source SAP |
| [`destination-ips-operator`](https://github.com/teamnexuspay/destination-ips-operator) | Destination IPS Operator |
| [`destination-sap`](https://github.com/teamnexuspay/destination-sap) | Destination SAP |
| [`destination-psp`](https://github.com/teamnexuspay/destination-psp) | Destination PSP |

**The 13-step payment** (2024 worked example in the spec: EUR → SGD, €100 debited, rate 1.3774, S$135 credited). NexusPay holds no funds: it coordinates two domestic instant payments (steps 3 and 11), and the chaincode confirms within 60 seconds or reverses.

```mermaid
sequenceDiagram
    participant SP as Source PSP
    participant SI as Source IPS
    participant SS as Source SAP (FXP's EUR a/c)
    participant N as NexusPay gateways (Fabric)
    participant FX as FXP
    participant DI as Destination IPS
    participant DS as Destination SAP (FXP's SGD a/c)
    participant DP as Destination PSP
    Note over SP,DP: Before step 1: reference data, quotes, acmt.023/acmt.024 proxy resolution, Sender confirms
    SP->>SP: 1. Debit Sender €100 (keeps €1.50 fee)
    SP->>SI: 2. pacs.008
    SI->>SS: 3. Settle €98.50: Source PSP → FXP's EUR account
    SI->>N: 4. Forward pacs.008 to the Source Gateway
    N->>N: 5. Look up quote, apply 1.3774 → S$135.67, transform agents
    N->>DI: 6. Forward pacs.008 to the Destination IPS
    DI->>DS: 7. Send to the Destination SAP for review
    DS-->>DI: 8. FXP has the funds: approve payout
    DI->>DP: 9. pacs.008 for acceptance
    DP-->>DI: 10. Accept
    DI->>DP: 11. Settle S$135.67: FXP's SGD account → Destination PSP
    DP->>DP: 12. Deduct S$0.67 fee, credit Recipient S$135
    DP-->>SP: 13. pacs.002 back via Destination IPS → NexusPay → Source IPS, Sender told
    N-->>FX: Payment notification (callback)
```

## 2. Role

The Source Payment Service Provider holds the **Sender's account**. It runs the customer-facing journey (app or API), gathers everything needed for a valid payment, gets the Sender's explicit confirmation, debits the account and submits the `pacs.008` to its domestic IPS. It never talks to the NexusPay gateway directly.

**How it connects:** through the **Source IPS** only (`source-ips-operator`). The IPSO may pass the Nexus APIs through unchanged or wrap them in domestic conventions.

## 3. Responsibilities

1. Offer cross-border payments to countries and currencies reachable through NexusPay (`GET /countries`).
2. Collect the recipient address: proxy (mobile, email, national ID...) or account details, using the address types and input rules for the destination country, including any regex validation.
3. Resolve the recipient with `acmt.023` and show the returned (possibly masked) display name so the Sender can confirm before paying. Never pay a name the Sender has not seen.
4. Get FX quotes (`GET /quotes`) and pick one, optionally adding its own markup to the rate; or, if the PSP provides its own FX, compute fees and amounts (`GET /fees-and-amounts`). Show debit amount, rate (including any markup), Destination PSP fee, Source PSP fee and credit amount.
5. Add a Purpose / Category Purpose code when the destination country requires it (from the countries API).
6. Obtain the Sender's confirmation, run sanctions and fraud checks, check the quote has not expired, then **debit the Sender** (or reserve funds).
7. Generate the **UETR** and build the `pacs.008` with the selected quote ID, agreed rate, intermediary agents (Source SAP, Destination SAP), FXP account and charges.
8. Track status: handle `pacs.002` (`ACCC`, `BLCK`, `RJCT`; Nexus does not forward `PDNG`), send `pacs.028` if no answer arrives, release or refund funds on reject, notify the Sender.
9. Handle returns (sent as a new `pacs.008` in this release; `pacs.004` is defined for future use only) and investigations raised by the Sender.

## 4. Interfaces

| Direction | Interface | Purpose |
|---|---|---|
| Calls (via Source IPS) | `GET /countries`, `/countries/{c}/address-types`, `/financial-institutions` | Reference data, cached with ETags |
| Calls (via Source IPS) | `GET /quotes`, `GET /fees-and-amounts` | FX quote or own-FX fee computation |
| Sends | `acmt.023` | Proxy or account resolution request |
| Receives | `acmt.024` | Resolved account, display name, or reason it failed |
| Sends | `pacs.008` | Payment instruction |
| Receives | `pacs.002` | Accepted (`ACCC`), rejected (`RJCT` + reason) or pending |
| Sends | `pacs.028` | Status request when no `pacs.002` arrives in time |
| Exposes | Sender UI or REST API | Demo front end: country, amount, recipient, quote, confirm, status |

## 5. Data contract

Source of truth: **Nexus Message Specifications** (`2026-10-29-Nexus-Message-Specifications-final.xlsx`, Nexus Message Guidelines, all messages in draft), extracted to [`contracts/`](contracts/): `CONTRACTS.md` (required fields and reject rules per message) and one CSV per message and direction. The guidelines govern **IPSO ↔ Nexus** messages; for this PoC every IPSO also applies them to its own PSPs and SAPs, so all repos share one data model. Status legend (CPMI): **M** mandatory · **RC** recommended · **C** conditional · **O** optional · **N** must not be present (rejected).

| Message (spec sheet) | Role | Fields this repo sets |
|---|---|---|
| `pacs.008` (IPSO to Nexus) | Builds it; Source IPS forwards | `GrpHdr`: `NbOfTxs`=1, `SttlmMtd`=`CLRG`. `PmtId`: `EndToEndId`, **`UETR`** (UUID v4). `IntrBkSttlmAmt` (source currency, e.g. €98.50), `IntrBkSttlmDt`, `InstdAmt`, `AgrdRate` (`UnitCcy`, `QtdCcy`, `PreAgrdXchgRate` with exactly **8 decimals** (rejected with `admi.002 FF02` otherwise, even though the XSD allows up to 10), `QtId`), `ChrgBr`=**`DEBT`**, **`ChrgsInf` ×2** (Source PSP fee and Destination PSP fee), `InstgAgt`=Source PSP, `InstdAgt`=Source SAP, `IntrmyAgt1`/`IntrmyAgt1Acct` (Source SAP, FXP account), `IntrmyAgt2`/`IntrmyAgt2Acct` (Destination SAP, FXP account), `Dbtr` (name, town, country), `DbtrAcct`, `DbtrAgt`, `CdtrAgt`, `Cdtr` (name, town, country), `CdtrAcct`, `Purp` (RC) |
| `acmt.023` (Prox / Acct) | Builds the request; Message ID is generated by the Source PSP | Proxy lookup: `Prxy/Tp/Cd` (`MBNO`, `NIDN`, …), `Prxy/Id`, and the **destination country** in `Vrfctn/PtyAndAcctId/Agt/FinInstnId/PstlAdr/Ctry` (mandatory). Leave out the agent's BIC: the recipient's bank isn't known until the lookup answers, so the agent block only carries the country (add an identifier only if the destination country's rules require it). Account verification: account ID and **Agent/FI mandatory** |
| `acmt.024` (Nexus to IPSO) | Reads | Verification result (boolean, **case-sensitive**), account, display name |
| `pacs.002` (Nexus to IPSO) | Reads | `TxSts`: `ACCC`, `BLCK` or `RJCT` (+ `StsRsnInf/Rsn/Cd`). Nexus sends a destination `ACWP` as `ACCC` and does **not** forward `PDNG` |
| `pacs.028` | Optional | Status request for an unanswered payment (independent of the Nexus-side `pacs.028`) |

**Rules that hit the Source PSP most often** (Nexus rejects with `pacs.002 RJCT` + code): duplicate `UETR` or Message ID → `DUPL`; amount outside Source/Destination IPS limits → `AM02`; amount or rate not equal to the quote → `AM09`; quote unknown → `FF02`, **expired** → `DS04`; currency not configured or not the quote's → `CURR`; `ChrgBr` not `DEBT` → `BE19`; `HIGH` priority to a destination without High-Priority support → `AG02`; `AccptncDtTm` + SLA already passed → `AB06`. **Own-FX PSPs** leave `QtId` out; `PreAgrdXchgRate` is then mandatory for transparency.

**Schemas and samples for this repo** (in [`contracts/xsd/`](contracts/xsd/) and [`contracts/samples/`](contracts/samples/); check a message with `python contracts/tools/validate.py inbound|outbound file.xml`):

| Schema | Direction | Used for |
|---|---|---|
| [`pacs.008.001.13_Nexus_inbound.xsd`](contracts/xsd/pacs.008.001.13_Nexus_inbound.xsd) · [sample](contracts/samples/pacs.008.001.13_inbound.xml) | IPSO → Nexus | Leg 1 payment instruction |
| [`acmt.023.001.04_Nexus_inbound.xsd`](contracts/xsd/acmt.023.001.04_Nexus_inbound.xsd) · [sample](contracts/samples/acmt.023.001.04_inbound.xml) | IPSO → Nexus | Proxy resolution / account verification request |
| [`acmt.024.001.04_Nexus_outbound.xsd`](contracts/xsd/acmt.024.001.04_Nexus_outbound.xsd) · [sample](contracts/samples/acmt.024.001.04_outbound.xml) | Nexus → IPSO | Answer (or Nexus-generated negative) to the source side |
| [`pacs.002.001.15_Nexus_outbound.xsd`](contracts/xsd/pacs.002.001.15_Nexus_outbound.xsd) · [sample](contracts/samples/pacs.002.001.15_outbound.xml) | Nexus → IPSO | Leg 4 status to the source side / Leg 5 confirmation to the Destination PSP |
| [`pacs.028.001.06_Nexus_inbound.xsd`](contracts/xsd/pacs.028.001.06_Nexus_inbound.xsd) · [sample](contracts/samples/pacs.028.001.06_inbound.xml) | IPSO → Nexus | Source-initiated investigation |

An XSD failure is refused at the gateway with **HTTP 400**; after **HTTP 202**, rule failures come back as `admi.002` (`FF02`, `AG09`, `DS28`) and business failures as `pacs.002 RJCT` (payments) or a negative `acmt.024` (resolution).

The PSP-to-IPS format is chosen by the IPSO; in this PoC the Source IPS accepts these Nexus formats from its PSPs and fills the IPS-owned fields (Message ID with its BIC-11, `AccptncDtTm`, `ClrSys/Cd`).

**Rules from the XSDs that matter here:**

- **acmt.023 you build:** Message ID `…NXAC231…` for proxy resolution or `…NXAC232…` for account verification. **Verification ID** (35 chars) = `YYYYMMDD` + Source IPSO ID (11) + **your** PSP ID (11) + sequence (5), unique network-wide; it comes back as `OrgnlId` in the acmt.024. The **Creator** is the Debtor: name and one identification are mandatory. Use either `Acct/Prxy` (proxy) or `Acct/Id` (account), never both.
- **acmt.024 you read:** `Vrfctn` is `true`/`false` (lower case). When `false`, `Rsn/Cd` explains why (e.g. `AGNT` agent not registered or inactive, `DUPL`, `BNOR`, `NORR`, `NR01`, `DS28`); with `PN02` the updated party is still returned. When `true`, `UpdtdPtyAndAcctId` carries the creditor name (possibly masked), account and agent to put into the pacs.008.
- **pacs.008 limits:** Debtor and Creditor need name, town and country; at most 2 address lines; one unstructured remittance line (140 chars); structured remittance at most 9,000 characters; `LclInstrm` only `INST`, `RTR` (return) or `POS` (QR / point of sale). `IntrmyAgt1/2` and their accounts are recommended: if you leave them out Nexus fills them from the quote.
- **Without a quote (own FX):** omit `QtId`; `PreAgrdXchgRate` is still mandatory and your institution needs an active FX registration for the corridor, or the payment is rejected.
- **Timing:** `AccptncDtTm` plus the scheme time limit (`NNPMET` for NORM, `NHPMET` for HIGH) must still be in the future when Nexus receives the payment (`AB06`). `HIGH` priority only to destinations that support it (`AG02`).

## 6. Flows to implement

1. **Setup:** country → amount → address type → address input → `acmt.023` → show name → quote/fees → confirm (steps 1–15 in spec 11.1).
2. **Happy path (13-step payment):** debit Sender (**step 1**) → send `pacs.008` to the Source IPS (**step 2**) → steps 3–12 run in the IPSs, SAPs and NexusPay → `pacs.002 ACCC` arrives → tell the Sender it is done (**step 13**).
3. **Reject:** `pacs.002 RJCT` → reverse the debit → show the reason in plain language.
4. **No response:** after the SLA, `pacs.028`. A High-Priority payment that runs out of time is cancelled by Nexus (`camt.056` to the Destination IPS) and comes back as `RJCT`.
5. **Return:** process an incoming return (`pacs.008` in this release).

### 6.1 Sender screens (`ui/`)

The screens follow the user journey in the NexusPay overview (section 5, screens 01–09). There is no NexusPay app, so they belong to the Source PSP's own app. A [clickable preview](https://claude.ai/artifact/1VmizjhMyS3zTvL9Z3QErq) runs them on simulated data.

| Route | Spec screen | What the Sender sees and does | Service call |
|---|---|---|---|
| `/send/country` | 01–03 Country, amount and fees, on one **Send Money** screen as in the mock app | **From:** the Sender's own account (it fixes the source country and currency; the first account is chosen, the dropdown changes it). **Country:** destinations reachable through NexusPay with their flags, without the account's own country. **You send / They receive:** the Sender types **either** figure and the other fills in from the quote; between them, *Fees Deducted*, *Exchange Rate (after fees)* and *(Valid until …)*. Expandable: every FXP's offer with its spread and the two fees; the PSP picked the tightest spread (highest rate). The destination's limit is checked | `GET /api/accounts`, `GET /api/countries`, `POST /api/quotes` |
| `/send/recipient` | 04–05 Address type and proxy, on one **Payment to {country}** screen | *What details did the recipient give you?* as radio buttons with a line under each (mobile number, NRIC/FIN, company number (UEN), UPI ID, account with BIC or IFSC), built from the destination's address types; the chosen one's inputs appear below it, checked against the destination's regex; **Check recipient details** | `GET /api/countries/{c}/address-types`, `POST /api/recipients/lookup` (acmt.023 / acmt.024) |
| `/send/recipient/confirm` | 06 **Confirm recipient** | *Is this the recipient you're expecting?* The masked display name (e.g. `W** L***`) and the detail used; **Yes, continue payment** or *No - cancel this payment* (confirmation of payee, a mandatory fraud control) | none |
| `/send/details` | steps 10–11 | Data the destination requires that the lookup doesn't give (e.g. purpose of payment); skipped if none | `GET /api/countries/{c}/requirements` |
| `/send/review` | 07 **Review transfer** | You're sending, to whom, total fees (*deducted from the amount taken from your account*), the rate, *They'll receive exactly* (*with no extra charges*); the account paid from (Send is blocked if its balance is short), optional message, "send instantly" (HIGH priority, 60 s) where the destination supports it; **Send Payment** asks for the one-time code (MFA) | `POST /api/payments` |
| `/payments/{uetr}` | 08 In flight, 09 Arrived | "We are sending your payment now. This normally takes less than 60 seconds." Then **Payment Successful**: "W** L*** received exactly SGD 135.00" and **Back to My Account**, or the rejection reason and the refund | `GET /api/payments/{uetr}` (polled every second) |

The look follows the overview's mock app: a phone-sized screen, a dark red brand, outlined fields with their label on the border, and full-width red buttons with secondary actions as links. Each screen has a short *Behind the scenes* note explaining what happens on the network, as in the overview. The older `/send/amount`, `/send/quote`, `/send/recipient/details`, `/setup`, `/confirm` and `/status` routes redirect to the screen that now holds them.

**Service API for the screens.** The types are in `ui/src/api/types.ts`; the service implements these endpoints (milestones 1–4):

| Endpoint | Behind it (through `source-ips-operator`) |
|---|---|
| `GET /api/accounts` | The Sender's own accounts at this PSP (signed-in session): `{id, name, maskedNumber, country, countryName, currency, available}`. The account sets the source country and currency |
| `GET /api/countries` | NexusPay Countries API |
| `GET /api/countries/{code}/address-types` | Address types and inputs API |
| `GET /api/countries/{code}/requirements` | `requiredMessageElements` from the Countries API |
| `GET /api/me` | `{demo, testMode}`: demo when the service runs the `demo` profile; testMode when this sender's payments are tests |
| `POST /api/quotes` `{accountId, destinationCountry, amountType: SEND\|RECEIVE, amount}` | `GET /v1/quotes`; the service adds its own fee, sorts the offers by rate, picks the highest (tightest spread) and returns `{chosen, offers, referenceRate}` |
| `POST /api/recipients/lookup` `{destinationCountry, addressTypeId, values}` | `acmt.023` → `acmt.024`: returns `{lookupId, status: VERIFIED, displayName}` or `{status: FAILED, reasonCode, reasonText}`. The real name stays in the service, for screening |
| `POST /api/payments` `{accountId, quoteId, lookupId, details, reference, timeCritical, otp}` | MFA and fraud checks, quote expiry, available balance, debit, UETR, `pacs.008` to the Source IPS; returns the payment |
| `GET /api/payments/{uetr}` | The payment's status from the `pacs.002`: `SUBMITTED`, `PENDING`, `ACCC`, `RJCT`, `BLCK`, with reason and refund |

Errors use `{reasonCode, description}`; the screens show `description`. In mock mode, `/` opens a sign-in where `test` / `test` selects browser mock data and **Use live APIs** routes requests to the configured backend. This is a demo mode selector, not authentication. The account menu provides **Log out**, which clears the in-progress draft and returns to sign-in. On the successful payment screen, **Send another payment** returns to the country-selection screen with the account preserved.

**Where the answers come from.** The service implements every endpoint above (`api/SenderApiController`). What answers behind it depends on the profile:

- **`demo` profile** (`SPRING_PROFILES_ACTIVE=demo`): `ipsclient/StubSourceIpsClient` answers every NexusPay call inside the service and `core/DemoSenderAccounts` holds two sample accounts in memory, so nothing leaves source-psp and no money moves. Test mode is on, every quote, lookup and payment carries `testMode: true`, and the service refuses to start together with the `prod` profile or with `source-psp.source-ips.url` set. Balances are in memory: run one replica.
- **Connected** (any profile but `demo`, with `SOURCE_IPS_URL` / `source-psp.source-ips.url` set to source-ips-operator): the real flow through NexusPay. `connected/HttpSourceIpsClient` relays the setup calls (countries, address types, quotes for the exact amount), sends `acmt.023` with `Prefer: wait=10` (or waits up to 5 s more for the delivered `acmt.024`), and builds and sends the `pacs.008` with the quote's ID, rate, agents, FXP accounts and both fees, every message checked against its Nexus XSD first. NexusPay's answers arrive at `POST /iso20022/pacs002`, `/acmt024` and `/admi002`: ACCC completes the payment, RJCT/BLCK or an admi.002 refunds the sender once. If source-ips-operator can't be reached or answers 5xx, the payment stays debited (never cancelled on doubt) and `connected/FollowUp` sends it again with the same Message ID; with no answer after 60 s it asks with `pacs.028` (at most 5 times). Accounts (simulated core banking, seeded with the same two sample accounts), payments and the message journal live in PostgreSQL (`V2__connected.sql`). A configured list of blocked names stands in for sanctions screening (`source-psp.screening.blocked-names`, RR04).
- **Any other profile without that URL:** the endpoints answer 503 `NOT_CONNECTED` at once (no waiting).

**Use live APIs** needs the service running; for the sample data through the real service, run it with the `demo` profile. Without the service at all, `npm run dev:mock` answers the same calls in the browser (`ui/src/api/mock.ts`). Both use the same sample data, which follows the spec's worked example: EUR, Source PSP fee EUR 1.50, Destination PSP fee SGD 0.67, and three FXPs quoting random spreads of 5–50 bps around 1.3774. The mock Sender has two accounts: `Everyday account` in Germany (EUR 2,450.00) and `SGD savings` in Singapore (SGD 3,800.00). Rates are crosses of mid rates per euro, so any pair works (SGD → INR, EUR → SGD, SGD → EUR, …). India takes a UPI ID, a mobile number or an account with IFSC, and asks for an RBI purpose code and the recipient's town. Useful inputs: `+65 8123 4567` resolves to `W** L***`; a number ending `0000` is not found; the message `reject` makes the payment come back rejected and refunded.

## 7. Data it owns

- Sender accounts and balances (simulated core banking for the PoC).
- Payment records keyed by UETR: quote ID, amounts, fees, status history.
- Cached reference data (countries, address types, PSP directory) with ETags.
- No storage of other banks' customer data beyond what the payment needs.

## 8. Errors, exceptions and timeouts

- Quote expired before confirmation → fetch a new quote, never pay at a stale rate.
- `acmt.024` says account not found / proxy not registered → stop, show reason.
- `pacs.002 RJCT` reason codes (e.g. `AC04` closed account, `AB05` timeout) mapped to Sender-friendly messages.
- Duplicate submission: same UETR must never be debited twice (idempotency key = UETR).

## 9. On NexusPay (Hyperledger Fabric)

- The Source PSP is **not** a Fabric organisation; it reaches NexusPay through the Source IPS.
- Its UETR becomes the ledger key for the payment, so the PSP can trace it end to end via the IPSO's Track and Trace API.
- The 60-second window starts when the Source IPS submits the `pacs.008`; the PSP should debit and submit immediately after confirmation.

## Shared rules (apply to every repo)

| Rule | Requirement |
|---|---|
| Message standard | ISO 20022 2025 release: `pacs.008.001.13`, `pacs.002.001.15`, `acmt.023.001.04`, `acmt.024.001.04`, `pacs.028.001.06`, `camt.054.001.13`, `camt.056.001.11`, `camt.029.001.13`, `admi.002.001.01`, `admi.004.001.02` (`pacs.004.001.14` defined for future use only). Validate against the Nexus inbound/outbound XSDs. |
| Message ID | 35 characters: `YYYYMMDD` + `N` + `X` + type (`PS08`, `PS02`, `PS28`, `AC23`, `AC24`, `CA54`, `CA56`, `CA29`) + purpose digit (`1` default / proxy, `2` account verification) + 8-char sender sequence + 11-char sender ID (BIC-11 or Nexus-assigned) + `X`; date today or yesterday (UTC); unique per sender. |
| Payment ID | Every payment carries a **UETR** (UUID v4, RFC 4122), unchanged end to end and repeated in every `pacs.002` and any return. |
| Time | **UTC** in all messages, logs and APIs, millisecond precision `YYYY-MM-DDThh:mm:ss.sssZ`; numeric offsets are rejected. |
| Codes | ISO 20022 External Code Set only, in `<Cd>` (status, reason, proxy type, purpose). `<Prtry>` is rejected. |
| One payment per message | `NbOfTxs` = 1; `ChrgBr` = `DEBT`; two `ChrgsInf` lines (Source PSP fee, Destination PSP fee). |
| Character set | Restricted Latin set (CPMI). Identifiers must not start/end with `/` or contain `//`. |
| Timing | The NexusPay chaincode enforces a **60-second** end-to-end window for a payment. Every hop must respond well inside it. |
| Fees | Fully transparent: debit amount, effective FX rate, Destination PSP deducted fee (computed in advance) and credit amount are known before the Sender confirms. |
| Security (direct connections) | mTLS with OAuth2 client credentials bound to the certificate, per-API scopes, RFC 9421 message signatures (`rsa-pss-sha512`), `Content-Digest: sha-512`. On NexusPay the client certificate maps to a Fabric MSP identity. |
| Async semantics | `202 Accepted` means "received for processing", never "payment succeeded". The business answer arrives later as its own message. An XSD failure is refused with **HTTP 400**. |
| Personal data | Keep it out of logs and reports; operations APIs never return personal data. |

## 10. Technology stack and repository layout

Java 25 back end and a **React** front end for the Sender. The stack is the same in every NexusPay participant repo, so code and people can move between them.

| Area | Choice |
|---|---|
| Language | **Java 25** (LTS); records, sealed types and virtual threads are fine to use. |
| Build | **Gradle 9.4** through the wrapper (`./gradlew`), Kotlin DSL, versions in `gradle/libs.versions.toml`. No Maven. |
| Framework | **Spring Boot 4.1** (Spring Framework 7): web, validation, actuator, security. |
| ISO 20022 | The `iso20022` package in the service (see below): Java classes generated from the 17 Nexus XSDs in `contracts/xsd` with JAXB 4, plus XSD validation and the Nexus rules. |
| Link to its IPS | Spring `RestClient` over mTLS to the Source IPS operator (no Fabric: this participant is indirect). |
| Front end | **React 19 + TypeScript**, built with **Vite**; React Router for the sender screens (section 6.1), TanStack Query for API calls, and a TypeScript client generated from the service's OpenAPI file (`openapi-typescript`). |
| API docs | springdoc-openapi: `/v3/api-docs`, which the React client is generated from. |
| Data | PostgreSQL 18 with Flyway migrations. |
| Tests | JUnit 5 with in-memory H2, and contract tests that replay `contracts/samples`. |
| Local run | Spring Boot `local` profile with in-memory H2; PostgreSQL Compose is optional. |

**Layout**

```text
source-psp/
├── settings.gradle.kts        # include("service")
├── build.gradle.kts           # plugin versions and group; no code
├── gradle/libs.versions.toml  # one place for versions
├── gradlew, gradlew.bat, gradle/wrapper/
├── compose.yaml               # local PostgreSQL 18 (started by bootRun)
├── Dockerfile, .dockerignore  # container image of the service for the cloud
├── .gitignore, .gitattributes
├── contracts/                 # contract files only (no code)
│   ├── xsd/                   # the 17 Nexus XSDs
│   ├── samples/               # one valid sample message per XSD
│   ├── CONTRACTS.md, csv/, nexus_message_spec.json   # rules from the Nexus Message Specifications
│   └── tools/                 # Python: validate.py, gen_samples.py (no JDK needed)
├── service/                   # Spring Boot 4 application
│   ├── build.gradle.kts
│   ├── src/main/java/com/nexuspay/sourcepsp/
│   │   ├── SourcePspApplication.java
│   │   ├── iso20022/   # Nexus ISO 20022 code (same in every repo): XsdValidator, IsoXml, MessageIds, ExchangeRates, ...
│   │   ├── config/     # XsdValidator bean
│   │   ├── nexus/      # GET /api/nexus/messages: wiring check
│   │   ├── api/        # REST API for the React app (OpenAPI)
│   │   ├── core/       # accounts, debit/credit, payment records
│   │   ├── setup/      # countries, address types, quotes, fees, acmt.023 client
│   │   ├── payments/   # builds pacs.008, handles pacs.002 (uses iso20022)
│   │   └── ipsclient/  # connector to source-ips-operator
│   ├── src/main/resources/
│   │   ├── application.yaml
│   │   └── db/migration/V1__message_log.sql   # audit log of every ISO 20022 message
│   └── src/test/java/...       # application context and iso20022 tests over contracts/samples
├── ui/                        # React 19 + TypeScript + Vite
│   ├── Dockerfile, nginx/     # container image: nginx serves the app, forwards /api
│   ├── src/pages/             # the sender screens (section 6.1)
│   ├── src/api/               # API types and client; mock.ts answers in the browser (npm run dev:mock)
│   ├── src/state/             # the payment being set up, across screens
│   └── package.json
└── docs/
```

**Build and test locally**

Requirements: Java 25, Node.js 22.22 or later, and Python 3.12 for contract validation.

```bash
# Build the service and run its JUnit tests. The local profile uses in-memory H2;
# Docker and PostgreSQL are not required.
./gradlew --no-daemon --no-configuration-cache :service:build

# Build and type-check the React UI.
cd ui
npm install
npm run typecheck
npm run build
cd ..

# Validate the shared XML contract samples.
python -m pip install lxml
python contracts/tools/validate.py inbound contracts/samples/*_inbound.xml
python contracts/tools/validate.py outbound contracts/samples/*_outbound.xml
```

**Run the application locally**

Use the build and run helper to build, test, validate contracts, start both servers, and wait for readiness:

```bash
./buildAndRun.sh
```

Use `./buildAndRun.sh --build-only` to run only the build and checks, or `./buildAndRun.sh --run-only` to start already-built components. Run `./buildAndRun.sh --help` for the remaining options.
The helper starts the UI in mock mode until the Sender API milestones are implemented, while keeping the Spring backend running locally.
Before building and starting, it stops existing instances of this service and UI on ports `8081` and `5173`.

Start the backend and frontend in separate terminals from the repository root:

```bash
# Terminal 1: the local profile is the default; shown explicitly here.
SPRING_PROFILES_ACTIVE=local ./gradlew --no-daemon --no-configuration-cache :service:bootRun
```

```bash
# Terminal 2
cd ui
npm run dev -- --host 0.0.0.0
```

Open the UI at `http://localhost:5173/send/country`. Without the service, `npm run dev:mock` runs the screens on simulated data. The UI proxies API requests to the backend on port `8081`. Swagger UI is at `http://localhost:8081/swagger-ui/index.html`; readiness is at `http://localhost:8081/actuator/health/readiness`.

**Which UI is deployed.** `buildspec.yml` takes `UI_MODE` (`live` by default) and `DEPLOY_ENV` (`dev`, `uat`, `prod`), set per CodeBuild project:

- `UI_MODE=live`: the normal UI. It signs in on the service, and the user picks the mode there: `test`/`test` is mock (the service stubs the next service), `demo`/`demo` is demo (real calls marked `X-Demo-Mode`), other users are live.
- `UI_MODE=demo`: a browser-only build (`VITE_MOCK=1`) on sample data that never calls `/api`, tagged `<commit>-demo`, with a banner saying nothing is sent. Useful when no backend is deployed. The build refuses it for any `DEPLOY_ENV` other than `dev`.

Check that the URLs respond while both servers are running:

```bash
curl --fail http://localhost:5173/setup
curl --fail http://localhost:5173/confirm
curl --fail http://localhost:5173/status
curl --fail http://localhost:5173/api/nexus/messages
curl --fail http://localhost:8081/swagger-ui/index.html
curl --fail http://localhost:8081/v3/api-docs
curl --fail http://localhost:8081/actuator/health/readiness
```

In Codespaces, forward ports `5173` and `8081` and open their forwarded URLs. The Swagger endpoint is a backend API browser; the React UI is served separately on port `5173`.

Local startup uses the `local` profile by default, with in-memory H2 and no PostgreSQL connection; Flyway migrations are disabled in this profile. Use a non-local profile such as `prod` or `uat` with `DB_URL`, `DB_USERNAME`, and `DB_PASSWORD` to connect to PostgreSQL; migrations remain enabled.

**Security checks.** `.github/workflows/security.yml` runs CodeQL, reviews dependency changes, and scans the service with OWASP ZAP on pull requests, pushes to `main`, and weekly. Dependabot opens dependency-update PRs. The CI smoke test starts the backend and UI with the local profile and checks their routes and API proxy.

**Run in the cloud.** `compose.yaml` is for local work only. For the cloud, the `Dockerfile` builds the service (JDK 25 + Gradle) into a small JRE 25 image that runs as a non-root user; push it to your registry and deploy it on any container platform (Kubernetes, ECS, Azure Container Apps, Cloud Run, ...) with a managed PostgreSQL. The React app has its own image (`ui/Dockerfile`): nginx serves the built files and forwards `/api` to the service.

```bash
docker build -t source-psp .
docker run -p 8081:8081 -e DB_URL=jdbc:postgresql://<host>:5432/source_psp \
  -e DB_USERNAME=<user> -e DB_PASSWORD=<secret> source-psp
docker build -t source-psp-ui ui
docker run -p 8080:8080 -e API_URL=https://<source-psp service URL> source-psp-ui
```

| Setting | Environment variable | Default (local) |
|---|---|---|
| Database | `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` (password from a secret) | In-memory H2 in the `local` profile |
| HTTP port | `PORT` (set by platforms such as Cloud Run) | `8081` |
| Health probes | liveness `/actuator/health/liveness`, readiness `/actuator/health/readiness` | on |
| UI → service | `API_URL` on the UI container | `http://source-psp:8081` |

**Contract files and code.** `contracts/` holds only the contract files. The code that uses them is the `iso20022` package inside the service; the build generates Java classes from `contracts/xsd` and copies the XSDs into the jar. The package gives you:

- generated classes per XSD, e.g. `iso20022.pacs008.inbound.Document`, read and written with `IsoXml.read` / `IsoXml.write` (both validate against the XSD);
- `XsdValidator`: picks the XSD from the message namespace and direction (an invalid inbound message means HTTP 400);
- `MessageIds`, `VerificationIds`, `Uetrs`, `NexusTime`: the 35-character IDs, UUID v4 and UTC millisecond timestamps;
- `ExchangeRates`: exactly 8 decimals for `PreAgrdXchgRate`, and destination amount rounded half-up (EUR 98.50 × 1.37740000 = SGD 135.67);
- `PaymentStatus`: the pacs.002 statuses and how Nexus forwards them (ACWP becomes ACCC; PDNG is not forwarded).

The `contracts/` folder and the `iso20022` package are the same in every participant repo (only the package prefix differs). When the shared rules change, update all of them together.

## 11. Milestones

1. Sender API and simulated accounts.
2. Payment setup flow with mocked Source IPS.
3. acmt.023/acmt.024 and quote selection.
4. ✅ pacs.008 submission and pacs.002 handling against `source-ips-operator` (connected mode).
5. ✅ Exceptions: reject and refund, admi.002, uncertain submission resent, pacs.028 on timeout. Not in the prototype: returns and recalls (they need a return path in source-ips-operator and NexusPay).

## 12. Acceptance criteria (definition of done)

- A demo Sender can pay a proxy in another country and sees debit, rate, fees and credit before confirming.
- Every outgoing message validates against the Nexus inbound XSD.
- Rejects refund the Sender automatically and show a clear reason.
- No double debit for a repeated UETR.
- End-to-end happy path completes inside 60 seconds in the integration environment.

## 13. References

- NexusPay: Overview and Technical Specification (project document): https://claude.ai/artifact/K7BPGGMjGQBtAJqWFsUkBd
- Spec sections 11.1 (Payment setup), 11.2 (Addressing), 11.4 (Payment processing), 11.6 (Messaging), 11.8 (Payments APIs)
- Nexus Payments Docs: https://docs.nexusglobalpayments.org
- Message guidelines and XSDs: https://docs.nexusglobalpayments.org/messaging-and-translation/message-guidelines-excel
- Data contract extract: [`contracts/CONTRACTS.md`](contracts/CONTRACTS.md), from `2026-10-29-Nexus-Message-Specifications-final.xlsx`
