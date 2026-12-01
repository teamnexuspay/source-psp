package com.nexuspay.sourcepsp.connected;

import com.nexuspay.sourcepsp.core.ApiException;
import com.nexuspay.sourcepsp.iso20022.MessageIds;
import com.nexuspay.sourcepsp.iso20022.NexusMessage;
import com.nexuspay.sourcepsp.iso20022.NexusTime;
import com.nexuspay.sourcepsp.iso20022.ValidationResult;
import com.nexuspay.sourcepsp.iso20022.VerificationIds;
import com.nexuspay.sourcepsp.iso20022.XsdValidator;
import com.nexuspay.sourcepsp.ipsclient.SourceIpsClient.NexusQuote;
import com.nexuspay.sourcepsp.ipsclient.SourceIpsClient.PaymentOrder;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneOffset;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * The ISO 20022 messages this PSP writes (README 5): acmt.023, pacs.008 and pacs.028, each checked against its Nexus
 * inbound XSD before it leaves. Message IDs carry this PSP's BIC; source-ips-operator reissues them under its own.
 */
@Component
@Connected
public class PspMessages {

    /** A message and its IDs. */
    public record Built(byte[] xml, String msgId, String verificationId) { }

    private final XsdValidator validator;
    private final MessageJournal journal;
    private final Clock clock = Clock.systemUTC();
    private final String bic;
    private final String name;
    private final String ipsoBic;
    private final String clearingSystem;

    public PspMessages(XsdValidator validator, MessageJournal journal,
                       @Value("${source-psp.bic:SRCPDEFFXXX}") String bic,
                       @Value("${source-psp.name:Source PSP AG}") String name,
                       @Value("${source-psp.ipso-bic:SIPSDEFFXXX}") String ipsoBic,
                       @Value("${source-psp.clearing-system:TIP}") String clearingSystem) {
        this.validator = validator;
        this.journal = journal;
        this.bic = bic;
        this.name = name;
        this.ipsoBic = ipsoBic;
        this.clearingSystem = clearingSystem;
    }

    public String bic() {
        return bic;
    }

    /**
     * acmt.023: a proxy lookup ({@code proxyType}, {@code proxy}) or an account check ({@code account} with the agent's
     * {@code agentBic}). The destination country always goes in the agent block.
     */
    public Built acmt023(String country, String proxyType, String proxy, String account, String agentBic) {
        long seq = journal.nextSequence();
        boolean byAccount = proxy == null;
        String msgId = MessageIds.build(clock, NexusMessage.ACMT_023_INBOUND,
                byAccount ? MessageIds.Purpose.ACCOUNT_VERIFICATION : MessageIds.Purpose.DEFAULT, seq % 100_000_000L, bic);
        String vid = VerificationIds.build(LocalDate.now(ZoneOffset.UTC), ipsoBic, bic, (int) (seq % 100_000));
        String acct = byAccount
                ? "<Id><Othr><Id>" + esc(account) + "</Id></Othr></Id>"
                : "<Prxy><Tp><Cd>" + esc(proxyType) + "</Cd></Tp><Id>" + esc(proxy) + "</Id></Prxy>";
        String agent = (agentBic == null ? "" : "<BICFI>" + esc(agentBic) + "</BICFI>")
                + "<PstlAdr><Ctry>" + esc(country) + "</Ctry></PstlAdr>";
        String xml = """
                <?xml version="1.0" encoding="UTF-8"?>
                <Document xmlns="urn:iso:std:iso:20022:tech:xsd:acmt.023.001.04">
                  <IdVrfctnReq>
                    <Assgnmt>
                      <MsgId>%s</MsgId>
                      <CreDtTm>%s</CreDtTm>
                      <Cretr><Pty><Nm>%s</Nm><Id><OrgId><Othr><Id>%s</Id><SchmeNm><Cd>BANK</Cd></SchmeNm></Othr></OrgId></Id></Pty></Cretr>
                      <Assgnr><Agt><FinInstnId><BICFI>%s</BICFI></FinInstnId></Agt></Assgnr>
                      <Assgne><Agt><FinInstnId><BICFI>%s</BICFI></FinInstnId></Agt></Assgne>
                    </Assgnmt>
                    <Vrfctn>
                      <Id>%s</Id>
                      <PtyAndAcctId>
                        <Pty/>
                        <Acct>%s</Acct>
                        <Agt><FinInstnId>%s</FinInstnId></Agt>
                      </PtyAndAcctId>
                    </Vrfctn>
                  </IdVrfctnReq>
                </Document>
                """.formatted(msgId, now(), esc(name), bic, bic, gatewayBic(country), vid, acct, agent);
        return new Built(checked(NexusMessage.ACMT_023_INBOUND, xml), msgId, vid);
    }

    /** pacs.008 for a confirmed payment, with the quote's agents, accounts, rate and both fees (README 5). */
    public Built pacs008(PaymentOrder o) {
        NexusQuote q = o.quote();
        String msgId = MessageIds.build(clock, NexusMessage.PACS_008_INBOUND, MessageIds.Purpose.DEFAULT,
                journal.nextSequence() % 100_000_000L, bic);
        String src = o.send().currency();
        String dstCcy = o.destinationCurrency();
        String town = o.details().getOrDefault("creditorTown", "").isBlank() ? o.destinationCountryName() : o.details().get("creditorTown");
        String purpose = o.details().getOrDefault("purpose", "");
        String purp = purpose.matches("[A-Z]{4}") ? "<Purp><Cd>" + purpose + "</Cd></Purp>" : "";
        String ref = o.reference() == null || o.reference().isBlank() ? ""
                : "<RmtInf><Ustrd>" + esc(o.reference().length() > 140 ? o.reference().substring(0, 140) : o.reference()) + "</Ustrd></RmtInf>";
        String creditorAgent = o.recipient().creditorAgentBic();
        String creditorAccount = o.recipient().creditorAccount();
        if (creditorAccount == null || creditorAccount.isBlank()) {
            throw new ApiException(409, "AC01", "The recipient check gave no account to pay: check the recipient again");
        }
        String cdtrAcct = "<CdtrAcct><Id><Othr><Id>" + esc(creditorAccount) + "</Id></Othr></Id></CdtrAcct>";
        String debtorAcct = o.holder().accountNumber().matches("[A-Z]{2}[0-9]{2}[A-Z0-9]{1,30}")
                ? "<IBAN>" + o.holder().accountNumber() + "</IBAN>" : "<Othr><Id>" + esc(o.holder().accountNumber()) + "</Id></Othr>";
        String xml = """
                <?xml version="1.0" encoding="UTF-8"?>
                <Document xmlns="urn:iso:std:iso:20022:tech:xsd:pacs.008.001.13">
                  <FIToFICstmrCdtTrf>
                    <GrpHdr>
                      <MsgId>%s</MsgId>
                      <CreDtTm>%s</CreDtTm>
                      <NbOfTxs>1</NbOfTxs>
                      <SttlmInf><SttlmMtd>CLRG</SttlmMtd><ClrSys><Cd>%s</Cd></ClrSys></SttlmInf>
                    </GrpHdr>
                    <CdtTrfTxInf>
                      <PmtId><EndToEndId>%s</EndToEndId><UETR>%s</UETR></PmtId>
                      <PmtTpInf><InstrPrty>%s</InstrPrty></PmtTpInf>
                      <IntrBkSttlmAmt Ccy="%s">%s</IntrBkSttlmAmt>
                      <IntrBkSttlmDt>%s</IntrBkSttlmDt>
                      <AddtlDtTm><AccptncDtTm>%s</AccptncDtTm></AddtlDtTm>
                      <InstdAmt Ccy="%s">%s</InstdAmt>
                      <AgrdRate>
                        <UnitCcy>%s</UnitCcy>
                        <QtdCcy>%s</QtdCcy>
                        <PreAgrdXchgRate>%s</PreAgrdXchgRate>
                        <QtId>%s</QtId>
                        <FXAgt><FinInstnId><BICFI>%s</BICFI></FinInstnId></FXAgt>
                      </AgrdRate>
                      <ChrgBr>DEBT</ChrgBr>
                      <ChrgsInf><Amt Ccy="%s">%s</Amt><Agt><FinInstnId><BICFI>%s</BICFI></FinInstnId></Agt></ChrgsInf>
                      <ChrgsInf><Amt Ccy="%s">%s</Amt><Agt><FinInstnId><BICFI>%s</BICFI></FinInstnId></Agt></ChrgsInf>
                      <InstgAgt><FinInstnId><BICFI>%s</BICFI></FinInstnId></InstgAgt>
                      <InstdAgt><FinInstnId><BICFI>%s</BICFI></FinInstnId></InstdAgt>
                      <IntrmyAgt1><FinInstnId><BICFI>%s</BICFI></FinInstnId></IntrmyAgt1>
                      <IntrmyAgt1Acct><Id><Othr><Id>%s</Id></Othr></Id></IntrmyAgt1Acct>
                      <IntrmyAgt2><FinInstnId><BICFI>%s</BICFI></FinInstnId></IntrmyAgt2>
                      <IntrmyAgt2Acct><Id><Othr><Id>%s</Id></Othr></Id></IntrmyAgt2Acct>
                      <Dbtr><Nm>%s</Nm><PstlAdr><TwnNm>%s</TwnNm><Ctry>%s</Ctry></PstlAdr></Dbtr>
                      <DbtrAcct><Id>%s</Id></DbtrAcct>
                      <DbtrAgt><FinInstnId><BICFI>%s</BICFI></FinInstnId></DbtrAgt>
                      <CdtrAgt><FinInstnId><BICFI>%s</BICFI></FinInstnId></CdtrAgt>
                      <Cdtr><Nm>%s</Nm><PstlAdr><TwnNm>%s</TwnNm><Ctry>%s</Ctry></PstlAdr></Cdtr>
                      %s%s%s
                    </CdtTrfTxInf>
                  </FIToFICstmrCdtTrf>
                </Document>
                """.formatted(msgId, now(), clearingSystem,
                "E2E-" + o.uetr().substring(0, 8), o.uetr(), o.timeCritical() ? "HIGH" : "NORM",
                src, amount(q.sourceInterbankMinor()), LocalDate.now(ZoneOffset.UTC), now(),
                src, amount(o.send().minor()),
                src, dstCcy, q.rate().setScale(8, RoundingMode.HALF_UP).toPlainString(), q.quoteId(), q.fxpId(),
                src, amount(o.sourceFeeMinor()), bic,
                dstCcy, amount(q.destinationFeeMinor()), creditorAgent,
                bic, q.routing().sourceSapBic(),
                q.routing().sourceSapBic(), esc(q.routing().sourceSapAccount()),
                q.routing().destinationSapBic(), esc(q.routing().destinationSapAccount()),
                esc(o.holder().name()), esc(o.holder().town()), o.account().country(),
                debtorAcct, bic, creditorAgent,
                esc(o.recipient().creditorName()), esc(town), o.destinationCountry(),
                cdtrAcct, purp, ref);
        return new Built(checked(NexusMessage.PACS_008_INBOUND, xml), msgId, null);
    }

    /** pacs.028: the status of a payment with no final answer yet. */
    public Built pacs028(String uetr) {
        String msgId = MessageIds.build(clock, NexusMessage.PACS_028_INBOUND, MessageIds.Purpose.DEFAULT,
                journal.nextSequence() % 100_000_000L, bic);
        String xml = """
                <?xml version="1.0" encoding="UTF-8"?>
                <Document xmlns="urn:iso:std:iso:20022:tech:xsd:pacs.028.001.06">
                  <FIToFIPmtStsReq>
                    <GrpHdr><MsgId>%s</MsgId><CreDtTm>%s</CreDtTm></GrpHdr>
                    <TxInf><OrgnlUETR>%s</OrgnlUETR></TxInf>
                  </FIToFIPmtStsReq>
                </Document>
                """.formatted(msgId, now(), uetr);
        return new Built(checked(NexusMessage.PACS_028_INBOUND, xml), msgId, null);
    }

    /** The NexusPay gateway of a country, e.g. NXGWSGSGXXX for Singapore. */
    static String gatewayBic(String country) {
        return "NXGW" + country + country + "XXX";
    }

    private static String amount(long minor) {
        return BigDecimal.valueOf(minor, 2).toPlainString();
    }

    private String now() {
        return NexusTime.format(clock.instant());
    }

    static String esc(String s) {
        return s == null ? "" : s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;");
    }

    private byte[] checked(NexusMessage m, String xml) {
        byte[] bytes = xml.getBytes(StandardCharsets.UTF_8);
        ValidationResult r = validator.validate(bytes, m);
        if (!r.valid()) {
            throw new IllegalStateException(m + " built invalid: " + r.errors());
        }
        return bytes;
    }
}
