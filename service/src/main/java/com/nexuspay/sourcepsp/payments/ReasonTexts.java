package com.nexuspay.sourcepsp.payments;

import java.util.Map;

/** pacs.002 / admi.002 reason codes in words the sender understands (README 8). */
public final class ReasonTexts {

    private static final Map<String, String> TEXTS = Map.ofEntries(
            Map.entry("AC01", "The recipient's account number is not valid"),
            Map.entry("AC03", "The recipient's account number is not valid"),
            Map.entry("AC04", "The recipient's account is closed"),
            Map.entry("AC06", "The recipient's account is blocked"),
            Map.entry("AB05", "The recipient's bank did not answer in time"),
            Map.entry("AB06", "A bank on the way did not answer in time"),
            Map.entry("AG01", "This payment is not allowed for this account"),
            Map.entry("AG02", "Instant delivery is not available for this country"),
            Map.entry("AM02", "The amount is above the limit for this country"),
            Map.entry("AM03", "This currency can't be paid"),
            Map.entry("AM04", "There was not enough money to make the payment"),
            Map.entry("AM09", "The amount did not match the quote"),
            Map.entry("BE23", "No account is registered for this proxy"),
            Map.entry("BLCK", "The payment was stopped by a compliance check"),
            Map.entry("CURR", "This currency can't be paid"),
            Map.entry("DS04", "The quote expired before the payment arrived"),
            Map.entry("DUPL", "This payment was already sent"),
            Map.entry("FF02", "The payment details were not accepted"),
            Map.entry("AG09", "The payment could not be matched"),
            Map.entry("DS28", "A bank on the way could not process the payment"),
            Map.entry("RR04", "The payment was stopped by a compliance check"));

    private ReasonTexts() { }

    public static String of(String code) {
        return code == null ? null : TEXTS.getOrDefault(code, "The payment was not completed (" + code + ")");
    }
}
