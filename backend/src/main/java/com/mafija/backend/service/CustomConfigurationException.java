package com.mafija.backend.service;

import org.springframework.http.HttpStatus;

public final class CustomConfigurationException extends RuntimeException {

    public enum Code {
        CUSTOM_RULES_NOT_ALLOWED,
        CUSTOM_INVALID_RULES,
        CUSTOM_INVALID_PHASE_OPTION,
        CUSTOM_INVALID_ROLE_STATUSES,
        CUSTOM_TOO_FEW_PLAYERS,
        CUSTOM_INVALID_MAFIA_COUNT,
        CUSTOM_MULTIPLE_REQUIRED_NEUTRALS,
        CUSTOM_NEUTRAL_REQUIRES_EIGHT,
        CUSTOM_ROLE_REQUIRES_MAFIA_PARTNER,
        CUSTOM_REQUIRED_ROLES_EXCEED_CAPACITY,
        CUSTOM_NO_VALID_COMPOSITION
    }

    private final Code code;
    private final String field;
    private final Integer playerCount;

    CustomConfigurationException(Code code, String field, Integer playerCount, String message) {
        super(message);
        this.code = code;
        this.field = field;
        this.playerCount = playerCount;
    }

    public Code code() {
        return code;
    }

    public String field() {
        return field;
    }

    public Integer playerCount() {
        return playerCount;
    }

    public HttpStatus status() {
        return playerCount == null ? HttpStatus.BAD_REQUEST : HttpStatus.CONFLICT;
    }
}
