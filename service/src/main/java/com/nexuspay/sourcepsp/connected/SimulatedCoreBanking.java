package com.nexuspay.sourcepsp.connected;

import com.nexuspay.sourcepsp.core.ApiException;
import com.nexuspay.sourcepsp.core.Money;
import com.nexuspay.sourcepsp.core.SenderAccounts;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** The sender's accounts in PostgreSQL (simulated core banking for the PoC, README 7). */
@Component
@Connected
public class SimulatedCoreBanking implements SenderAccounts {

    private final JdbcClient jdbc;

    public SimulatedCoreBanking(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public List<Account> list() {
        return jdbc.sql("select * from sender_account order by id").query(SimulatedCoreBanking::account).list();
    }

    @Override
    public Account get(String id) {
        return jdbc.sql("select * from sender_account where id = :id").param("id", id).query(SimulatedCoreBanking::account)
                .optional().orElseThrow(() -> new ApiException(404, "UNKNOWN_ACCOUNT", "Unknown account"));
    }

    @Override
    public Holder holder(String id) {
        return jdbc.sql("select holder_name, holder_town, account_no from sender_account where id = :id").param("id", id)
                .query((rs, i) -> new Holder(rs.getString(1), rs.getString(2), rs.getString(3))).optional()
                .orElseThrow(() -> new ApiException(404, "UNKNOWN_ACCOUNT", "Unknown account"));
    }

    @Override
    @Transactional
    public void debit(String id, long minor) {
        get(id);
        int n = jdbc.sql("update sender_account set balance_minor = balance_minor - :m where id = :id and balance_minor >= :m")
                .param("m", minor).param("id", id).update();
        if (n == 0) {
            throw new ApiException(409, "AM04", "Not enough money in this account");
        }
    }

    @Override
    public void refund(String id, long minor) {
        jdbc.sql("update sender_account set balance_minor = balance_minor + :m where id = :id").param("m", minor).param("id", id).update();
    }

    private static Account account(ResultSet rs, int i) throws SQLException {
        String ccy = rs.getString("currency");
        return new Account(rs.getString("id"), rs.getString("name"), rs.getString("masked_number"), rs.getString("country"),
                rs.getString("country_name"), ccy, Money.ofMinor(rs.getLong("balance_minor"), ccy));
    }
}
