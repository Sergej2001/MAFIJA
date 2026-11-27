package com.mafija.backend.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record DayVoteRequest(

        @NotNull
        UUID gameId,
        @NotNull
        @Min(1)
        Integer round,

        UUID targetId,

        @NotNull
        Boolean skip

) {
}   