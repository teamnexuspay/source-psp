package com.nexuspay.sourcepsp.connected;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.nexuspay.sourcepsp.core.ApiException;
import com.nexuspay.sourcepsp.core.Money;
import com.nexuspay.sourcepsp.core.SenderAccounts;
import com.nexuspay.sourcepsp.ipsclient.SourceIpsClient.LookupResult;
import com.nexuspay.sourcepsp.ipsclient.SourceIpsClient.NexusQuote;
import com.nexuspay.sourcepsp.ipsclient.SourceIpsClient.PaymentOrder;
import com.nexuspay.sourcepsp.ipsclient.SourceIpsClient.Routing;
import com.nexuspay.sourcepsp.iso20022.MessageIds;
import com.nexuspay.sourcepsp.iso20022.XsdValidator;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** The messages this PSP builds pass their Nexus inbound XSD (the builder checks) and carry the right values. */
class PspMessagesTest {

    static final XsdValidator VALIDATOR = XsdValidator.load();

    static PspMessages messages() {
        MessageJournal journal = mock(MessageJournal.class);
        when(journal.nextSequence()).thenReturn(5L, 6L, 7L, 8L);
        return new PspMessages(VALIDATOR, journal, "SRCPDEFFXXX", "Source PSP AG", "SIPSDEFFXXX", "TIP");
    }

    /** The spec's worked example: EUR 100.00 sent, EUR 98.50 converted at 1.3774, SGD 135.00 credited. */
    static PaymentOrder order(String uetr, LookupResult recipient, Map<String, String> details) {
        NexusQuote q = new NexusQuote("04976389-5b59-4667-829f-19bb2a3ceec1", "FXPRGB2LXXX", "FXPRGB2LXXX", new BigDecimal("1.3774"),
                null, 9850, 13567, 67, 13500, Instant.now().plusSeconds(600),
                new Routing("SRCSDEFFXXX", "FXPEUR0001", "DSTSSGSGXXX", "FXPSGD0001"));
        var account = new SenderAccounts.Account("acc-1", "Everyday account", "DE89 •••• 3000", "DE", "Germany", "EUR", Money.ofMinor(245000, "EUR"));
        return new PaymentOrder(uetr, "Invoice 4711", false, account, new SenderAccounts.Holder("Anna Schmidt", "Berlin", "DE89370400440532013000"),
                Money.ofMinor(10000, "EUR"), 150, q, "SG", "Singapore", "SGD", recipient, details, false);
    }

    static LookupResult tan() {
        return new LookupResult(true, "Tan W*** L***", "DSTPSGSGXXX", null, null, "Tan W*** L***", "1234567890", "DSTPSGSGXXX");
    }

    @Test
    void acmt023ForAProxyAndForAnAccount() {
        PspMessages m = messages();
        PspMessages.Built proxy = m.acmt023("SG", "MBNO", "+65 8123 4567", null, null);
        String x = new String(proxy.xml(), StandardCharsets.UTF_8);
        assertThat(x).contains("<Cd>MBNO</Cd>", "<Id>+65 8123 4567</Id>", "<Ctry>SG</Ctry>", "<BICFI>NXGWSGSGXXX</BICFI>");
        assertThat(MessageIds.parse(proxy.msgId()).senderId()).isEqualTo("SRCPDEFFXXX");
        assertThat(proxy.verificationId()).startsWith(java.time.LocalDate.now(java.time.ZoneOffset.UTC).toString().replace("-", "") + "SIPSDEFFXXXSRCPDEFFXXX").hasSize(35);

        PspMessages.Built account = m.acmt023("SG", null, null, "1234567890", "DSTPSGSGXXX");
        assertThat(new String(account.xml(), StandardCharsets.UTF_8)).contains("<Othr><Id>1234567890</Id></Othr>", "<BICFI>DSTPSGSGXXX</BICFI>");
        assertThat(MessageIds.parse(account.msgId()).purpose()).isEqualTo('2');
    }

    @Test
    void pacs008CarriesTheQuoteAgentsAndFees() {
        String uetr = UUID.randomUUID().toString();
        PspMessages.Built b = messages().pacs008(order(uetr, tan(), Map.of("purpose", "GDDS", "creditorTown", "Singapore")));
        String x = new String(b.xml(), StandardCharsets.UTF_8);
        assertThat(x).contains("<UETR>" + uetr + "</UETR>", "<IntrBkSttlmAmt Ccy=\"EUR\">98.50</IntrBkSttlmAmt>",
                "<InstdAmt Ccy=\"EUR\">100.00</InstdAmt>", "<PreAgrdXchgRate>1.37740000</PreAgrdXchgRate>",
                "<QtId>04976389-5b59-4667-829f-19bb2a3ceec1</QtId>", "<Amt Ccy=\"EUR\">1.50</Amt>", "<Amt Ccy=\"SGD\">0.67</Amt>",
                "<IntrmyAgt1Acct><Id><Othr><Id>FXPEUR0001</Id>", "<IntrmyAgt2Acct><Id><Othr><Id>FXPSGD0001</Id>",
                "<ChrgBr>DEBT</ChrgBr>", "<IBAN>DE89370400440532013000</IBAN>", "<Purp><Cd>GDDS</Cd></Purp>", "<Ustrd>Invoice 4711</Ustrd>");
    }

    @Test
    void pacs008WithoutOptionalPartsIsStillValid() {
        var o = order(UUID.randomUUID().toString(), tan(), Map.of("purpose", "P1301"));
        o = new PaymentOrder(o.uetr(), null, true, o.account(), new SenderAccounts.Holder("Anna Schmidt", "Singapore", "4521004521"),
                o.send(), o.sourceFeeMinor(), o.quote(), o.destinationCountry(), o.destinationCountryName(), o.destinationCurrency(),
                o.recipient(), o.details(), true);
        String x = new String(messages().pacs008(o).xml(), StandardCharsets.UTF_8);
        assertThat(x).contains("<InstrPrty>HIGH</InstrPrty>", "<Othr><Id>4521004521</Id></Othr>").doesNotContain("<Purp>", "<RmtInf>");
    }

    @Test
    void pacs008NeedsTheRecipientsAccount() {
        LookupResult noAccount = new LookupResult(true, "T** W** L***", null, null, null, "T** W** L***", null, "DSTPSGSGXXX");
        assertThatThrownBy(() -> messages().pacs008(order(UUID.randomUUID().toString(), noAccount, Map.of())))
                .isInstanceOf(ApiException.class).hasMessageContaining("no account");
    }

    @Test
    void pacs028() {
        String uetr = UUID.randomUUID().toString();
        assertThat(new String(messages().pacs028(uetr).xml(), StandardCharsets.UTF_8)).contains("<OrgnlUETR>" + uetr + "</OrgnlUETR>");
    }
}
