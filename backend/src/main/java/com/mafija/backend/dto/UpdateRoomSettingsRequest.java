package com.mafija.backend.dto;

import com.mafija.backend.model.GameMode;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record UpdateRoomSettingsRequest(

        @NotNull
        @Min(4)
        @Max(20)
        Integer maxPlayers,

        @NotNull
        Integer discussionTime,

        @NotNull
        GameMode gameMode

) {
}