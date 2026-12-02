package com.nexuspay.sourcepsp.payments;

import com.nexuspay.sourcepsp.core.ApiException;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Sanctions and fraud checks before the debit (README 3.6). For the prototype a configured list of blocked names
 * ({@code source-psp.screening.blocked-names}, comma separated) stands in for the real screening service; a match
 * stops the payment with RR04 before any money moves.
 */
@Component
public class Screening {

    private final List<String> blocked;

    public Screening(@Value("${source-psp.screening.blocked-names:}") String blockedNames) {
        this.blocked = Arrays.stream(blockedNames.split(",")).map(String::trim).filter(s -> !s.isEmpty())
                .map(s -> s.toLowerCase(Locale.ROOT)).toList();
    }

    public void check(String... names) {
        for (String n : names) {
            if (n != null && blocked.stream().anyMatch(b -> n.toLowerCase(Locale.ROOT).contains(b))) {
                throw new ApiException(403, "RR04", "This payment can't be made: it was stopped by a compliance check");
            }
        }
    }
}
