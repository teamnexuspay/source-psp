package com.nexuspay.sourcepsp.core;

import java.util.List;

/**
 * The signed-in sender's own accounts at this PSP. In the demo profile they are sample accounts held
 * in memory ({@link DemoSenderAccounts}); otherwise core banking would answer, which isn't connected yet.
 */
public interface SenderAccounts {

    /** An account as GET /api/accounts shows it; the account fixes the source country and currency. */
    record Account(String id, String name, String maskedNumber, String country, String countryName,
                   String currency, Money available) { }

    List<Account> list();

    /** The account, or a 404. */
    Account get(String id);

    /** Takes money out (step 1 of a payment); a 409 AM04 if the balance is short. */
    void debit(String id, long minor);

    /** Puts money back after a rejected payment. */
    void refund(String id, long minor);
}
