-- Used when source-psp is connected to source-ips-operator (source-psp.source-ips.url set).

-- Simulated core banking: the signed-in sender's accounts (README 7). Balances in minor units.
create table sender_account (
    id            varchar(20)  primary key,
    name          varchar(70)  not null,
    masked_number varchar(34)  not null,
    account_no    varchar(34)  not null,
    country       char(2)      not null,
    country_name  varchar(70)  not null,
    currency      char(3)      not null,
    balance_minor bigint       not null check (balance_minor >= 0),
    holder_name   varchar(140) not null,
    holder_town   varchar(35)  not null
);
insert into sender_account values
    ('acc-1', 'Everyday account', 'DE89 •••• 3000', 'DE89370400440532013000', 'DE', 'Germany', 'EUR', 245000, 'Anna Schmidt', 'Berlin'),
    ('acc-2', 'SGD savings', 'SG •••• 4521', '4521004521', 'SG', 'Singapore', 'SGD', 380000, 'Anna Schmidt', 'Singapore');

-- Payment records keyed by UETR, with what the follow-up job needs.
create table payment (
    uetr             uuid         primary key,
    account_id       varchar(20)  not null,
    status           varchar(10)  not null,
    display_name     varchar(140),
    send_minor       bigint       not null,
    send_currency    char(3)      not null,
    receive_minor    bigint       not null,
    receive_currency char(3)      not null,
    submitted_at     timestamptz  not null,
    completed_at     timestamptz,
    reason_code      varchar(35),
    reason_text      varchar(200),
    refunded         boolean,
    test_mode        boolean      not null,
    msg_id           varchar(35),
    accepted         boolean      not null default false,
    status_requests  int          not null default 0,
    last_status_request timestamptz
);
create index payment_open on payment (status, submitted_at);
create index payment_msg_id on payment (msg_id);

-- The sequence in this PSP's Message IDs and Verification IDs.
create sequence message_seq;
