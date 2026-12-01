package com.nexuspay.sourcepsp.setup;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.nexuspay.sourcepsp.core.ApiException;
import com.nexuspay.sourcepsp.core.Money;
import com.nexuspay.sourcepsp.core.SenderAccounts;
import com.nexuspay.sourcepsp.core.TestMode;
import com.nexuspay.sourcepsp.ipsclient.SourceIpsClient;
import com.nexuspay.sourcepsp.ipsclient.SourceIpsClient.Country;
import com.nexuspay.sourcepsp.ipsclient.SourceIpsClient.FxRate;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Service;

/**
 * Steps 01–06 of the sender's journey: quotes (with this PSP's fee, the destination fee, the
 * effective rate and the exact credit) and recipient lookups. Quotes and lookups are kept for 10
 * minutes' use by a payment, each with the test mode it was made in.
 */
@Service
public class SetupService {

    /** This PSP's fee, in minor units of the account's currency (the spec's worked example: EUR 1.50). */
    static final long SOURCE_FEE = 150;
    static final long QUOTE_SECONDS = 600;

    public record QuoteRequest(String accountId, String destinationCountry, String amountType, String amount) { }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Offer(String quoteId, String fxpName, String rate, Integer spreadBps, Money send, Money sourcePspFee,
                        Money destinationPspFee, Money totalFeesInSourceCurrency, String effectiveRate, Money receive,
                        String expiresAt) { }

    /** The PSP picks the tightest spread (highest rate) for the sender; all offers are shown too. */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record QuoteResponse(Offer chosen, List<Offer> offers, String referenceRate, boolean testMode) { }

    public record LookupRequest(String destinationCountry, String addressTypeId, Map<String, String> values) { }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record LookupResponse(String lookupId, String status, String displayName, String bankName,
                                 String reasonCode, String reasonText, boolean testMode) { }

    /** What a payment needs from an earlier quote. */
    public record Quote(Offer offer, String accountId, String country, boolean testMode) { }

    /** What a payment needs from an earlier lookup. */
    public record Lookup(String displayName, String country, boolean testMode) { }

    private final SourceIpsClient ips;
    private final SenderAccounts accounts;
    private final Map<String, Quote> quotes = new ConcurrentHashMap<>();
    private final Map<String, Lookup> lookups = new ConcurrentHashMap<>();

    public SetupService(SourceIpsClient ips, SenderAccounts accounts) {
        this.ips = ips;
        this.accounts = accounts;
    }

    public QuoteResponse quote(QuoteRequest req) {
        SenderAccounts.Account account = accounts.get(req.accountId());
        Country country = ips.countries().stream()
                .filter(c -> c.code().equals(req.destinationCountry()) && !c.code().equals(account.country()))
                .findFirst()
                .orElseThrow(() -> new ApiException(404, "COUNTRY_NOT_REACHABLE", "This country can't be reached from this account"));
        boolean receive = "RECEIVE".equals(req.amountType());
        if (!receive && !"SEND".equals(req.amountType())) {
            throw new ApiException(400, "INVALID_AMOUNT_TYPE", "amountType must be SEND or RECEIVE");
        }
        long amount = Money.toMinor(req.amount());
        if (amount <= 0) {
            throw new ApiException(400, "INVALID_AMOUNT", "Enter an amount above zero");
        }
        long destFee = ips.destinationFeeMinor(country.currency());
        List<FxRate> rates = ips.rates(account.currency(), country.currency());
        if (rates.isEmpty()) {
            throw new ApiException(404, "NO_QUOTES", "No FX provider quotes this currency pair right now");
        }
        List<Offer> offers = rates.stream()
                .map(r -> offer(r, receive, amount, destFee, account.currency(), country.currency()))
                .sorted(Comparator.comparing((Offer o) -> new BigDecimal(o.rate())).reversed())
                .toList();
        Offer best = offers.getFirst();
        if (country.maxAmount() != null && Money.toMinor(best.receive().amount()) > Money.toMinor(country.maxAmount())) {
            throw new ApiException(400, "AM02", "Above the " + country.name() + " limit of " + country.currency() + " " + country.maxAmount());
        }
        boolean test = TestMode.isOn();
        offers.forEach(o -> quotes.put(o.quoteId(), new Quote(o, account.id(), country.code(), test)));
        return new QuoteResponse(best, offers, rates.getFirst().mid().toPlainString(), test);
    }

    public LookupResponse lookup(LookupRequest req) {
        var r = ips.lookup(req.destinationCountry(), req.addressTypeId(), req.values() == null ? Map.of() : req.values());
        String id = UUID.randomUUID().toString();
        boolean test = TestMode.isOn();
        if (!r.verified()) {
            return new LookupResponse(id, "FAILED", null, null, r.reasonCode(), r.reasonText(), test);
        }
        lookups.put(id, new Lookup(r.displayName(), req.destinationCountry(), test));
        return new LookupResponse(id, "VERIFIED", r.displayName(), r.bankName(), null, null, test);
    }

    /** The quote, or a 409 asking the sender to start again. */
    public Quote storedQuote(String quoteId) {
        Quote q = quoteId == null ? null : quotes.get(quoteId);
        if (q == null) {
            throw new ApiException(409, "QUOTE_UNKNOWN", "The quote is no longer valid: start again");
        }
        return q;
    }

    /** The lookup, or a 409 asking the sender to start again. */
    public Lookup storedLookup(String lookupId) {
        Lookup l = lookupId == null ? null : lookups.get(lookupId);
        if (l == null) {
            throw new ApiException(409, "LOOKUP_UNKNOWN", "The recipient check is no longer valid: start again");
        }
        return l;
    }

    private static Offer offer(FxRate fx, boolean receiveMode, long amount, long destFee, String src, String dst) {
        BigDecimal rate = fx.rate();
        long srcInterbank;
        long dstInterbank;
        if (!receiveMode) {
            srcInterbank = amount - SOURCE_FEE;
            dstInterbank = times(srcInterbank, rate);
        } else {
            // The smallest source amount whose converted value covers the amount plus the destination fee,
            // so the recipient gets at least that amount, and less than one source minor unit's worth more.
            long wanted = amount + destFee;
            srcInterbank = BigDecimal.valueOf(wanted).divide(rate, 0, RoundingMode.CEILING).longValueExact();
            while (times(srcInterbank, rate) < wanted) {
                srcInterbank++;
            }
            dstInterbank = times(srcInterbank, rate);
        }
        long receive = dstInterbank - destFee;
        long send = srcInterbank + SOURCE_FEE;
        if (srcInterbank <= 0 || receive <= 0) {
            throw new ApiException(400, "AMOUNT_TOO_SMALL", "The amount is too small to cover the fees");
        }
        long destFeeInSource = BigDecimal.valueOf(destFee).divide(rate, 0, RoundingMode.HALF_UP).longValueExact();
        int spread = fx.mid().subtract(rate).divide(fx.mid(), 6, RoundingMode.HALF_UP)
                .movePointRight(4).setScale(0, RoundingMode.HALF_UP).intValueExact();
        return new Offer(UUID.randomUUID().toString(), fx.fxpName(), rate.setScale(8, RoundingMode.HALF_UP).toPlainString(), spread,
                Money.ofMinor(send, src), Money.ofMinor(SOURCE_FEE, src), Money.ofMinor(destFee, dst),
                Money.ofMinor(SOURCE_FEE + destFeeInSource, src),
                BigDecimal.valueOf(receive).divide(BigDecimal.valueOf(send), 4, RoundingMode.HALF_UP).toPlainString(),
                Money.ofMinor(receive, dst), Instant.now().plusSeconds(QUOTE_SECONDS).toString());
    }

    private static long times(long minor, BigDecimal rate) {
        return BigDecimal.valueOf(minor).multiply(rate).setScale(0, RoundingMode.HALF_UP).longValueExact();
    }
}
