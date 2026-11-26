package com.mafija.backend.dto;

import com.mafija.backend.model.NightActionType;

import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record NightActionRequest(

        @NotNull
        NightActionType actionType,

        @NotNull
        UUID targetId,

        @NotNull
        Integer round,

        @NotNull
        Integer mafiaVotingRound

) {
}