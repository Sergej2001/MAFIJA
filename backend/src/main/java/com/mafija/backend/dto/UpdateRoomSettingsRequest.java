package com.mafija.backend.dto;

import com.mafija.backend.model.GameMode;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import tools.jackson.databind.JsonNode;

public record UpdateRoomSettingsRequest(

        @NotNull
        @Min(4)
        @Max(20)
        Integer maxPlayers,

        @NotNull
        Integer discussionTime,

        @NotNull
        GameMode gameMode,

        JsonNode customRules

) {
    public UpdateRoomSettingsRequest(Integer maxPlayers, Integer discussionTime, GameMode gameMode) {
        this(maxPlayers, discussionTime, gameMode, null);
    }
}
