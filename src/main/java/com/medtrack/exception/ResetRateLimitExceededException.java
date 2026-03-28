package com.medtrack.exception;

public class ResetRateLimitExceededException extends RuntimeException {
    public ResetRateLimitExceededException(String message) {
        super(message);
    }
}
