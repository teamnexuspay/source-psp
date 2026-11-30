package com.nexuspay.sourcepsp.core;

/**
 * An error the sender API returns as {@code {reasonCode, description}} with an HTTP status; the
 * screens show the description. Reason codes are the ISO 20022 / Nexus ones where one fits (AM04,
 * DS04, BE23, AE001), otherwise a short upper-case name.
 */
public class ApiException extends RuntimeException {

    private final int status;
    private final String reasonCode;

    public ApiException(int status, String reasonCode, String description) {
        super(description);
        this.status = status;
        this.reasonCode = reasonCode;
    }

    public int status() {
        return status;
    }

    public String reasonCode() {
        return reasonCode;
    }
}
