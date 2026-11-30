package com.nexuspay.sourcepsp.core;

import java.math.BigDecimal;
import java.math.RoundingMode;

/** An amount as the API shows it: a decimal string with two decimals, and an ISO 4217 currency. */
public record Money(String amount, String currency) {

    /** From minor units (cents). All currencies NexusPay serves today have two decimals. */
    public static Money ofMinor(long minor, String currency) {
        return new Money(BigDecimal.valueOf(minor, 2).toPlainString(), currency);
    }

    public long minor() {
        return toMinor(amount);
    }

    /** Parses "98.5" or "98.50" into 9850; more than two decimals, or not a number, is a 400. */
    public static long toMinor(String amount) {
        try {
            return new BigDecimal(amount.trim()).setScale(2, RoundingMode.UNNECESSARY).movePointRight(2).longValueExact();
        } catch (RuntimeException e) {
            throw new ApiException(400, "INVALID_AMOUNT", "Enter an amount with at most two decimals");
        }
    }
}
