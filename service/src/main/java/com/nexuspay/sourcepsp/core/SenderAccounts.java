package com.nexuspay.sourcepsp.core;

import java.util.List;

/**
 * The signed-in sender's own accounts at this PSP. In the demo profile they are sample accounts held
 * in memory ({@link DemoSenderAccounts}); connected to source-ips-operator, the simulated core banking in PostgreSQL
 * ({@link SimulatedCoreBanking}); otherwise none ({@link CoreBankingNotConnected}).
 */
public interface SenderAccounts {

    /** An account as GET /api/accounts shows it; the account fixes the source country and currency. */
    record Account(String id, String name, String maskedNumber, String country, String countryName,
                   String currency, Money available) { }

    /** The account holder as a pacs.008 names the debtor: name, town and the account number (IBAN or other). */
    record Holder(String name, String town, String accountNumber) { }

    List<Account> list();

    /** The holder of the account, for the payment message. */
    Holder holder(String id);

    /** The account, or a 404. */
    Account get(String id);

    /** Takes money out (step 1 of a payment); a 409 AM04 if the balance is short. */
    void debit(String id, long minor);

    /** Puts money back after a rejected payment. */
    void refund(String id, long minor);
}
