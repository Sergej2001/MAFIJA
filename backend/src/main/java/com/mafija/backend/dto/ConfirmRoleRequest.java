package com.mafija.backend.dto;

import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record ConfirmRoleRequest(@NotNull UUID gameId) {
}
