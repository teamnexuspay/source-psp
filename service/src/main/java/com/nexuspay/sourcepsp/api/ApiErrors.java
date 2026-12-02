package com.nexuspay.sourcepsp.api;

import com.nexuspay.sourcepsp.core.ApiException;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** Turns errors into the {@code {reasonCode, description}} body the screens show. */
@RestControllerAdvice(assignableTypes = {SenderApiController.class, SessionController.class, com.nexuspay.sourcepsp.connected.IpsDeliveriesController.class})
public class ApiErrors {

    /** The error body; the screens show {@code description}. */
    public record ErrorBody(String reasonCode, String description) { }

    @ExceptionHandler(ApiException.class)
    ResponseEntity<ErrorBody> api(ApiException e) {
        return ResponseEntity.status(e.status()).body(new ErrorBody(e.reasonCode(), e.getMessage()));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<ErrorBody> unreadable(HttpMessageNotReadableException e) {
        return ResponseEntity.badRequest().body(new ErrorBody("INVALID_REQUEST", "The request body is not valid JSON for this call"));
    }
}
