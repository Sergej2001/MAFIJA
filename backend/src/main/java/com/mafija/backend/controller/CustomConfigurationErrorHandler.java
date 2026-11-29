package com.mafija.backend.controller;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.mafija.backend.service.CustomConfigurationException;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
class CustomConfigurationErrorHandler {

    @ExceptionHandler(CustomConfigurationException.class)
    ResponseEntity<ErrorResponse> handle(CustomConfigurationException error) {
        return ResponseEntity.status(error.status()).body(new ErrorResponse(
                error.code(), error.getMessage(), error.field(), error.playerCount()));
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    record ErrorResponse(CustomConfigurationException.Code code, String message, String field, Integer playerCount) {}
}
