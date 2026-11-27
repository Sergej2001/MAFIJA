package com.mafija.backend.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record DiscussionSkipRequest(

        @NotNull
        UUID gameId,

        @NotNull
        @Min(1)
        Integer round,

        @NotNull
        Boolean skip

) {
}