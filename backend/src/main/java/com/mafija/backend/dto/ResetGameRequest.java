package com.mafija.backend.dto;

import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record ResetGameRequest(

        @NotNull
        UUID gameId

) {
}