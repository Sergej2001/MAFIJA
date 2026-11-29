package com.mafija.backend.dto;

import com.mafija.backend.model.GameMode;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import tools.jackson.databind.JsonNode;

public record CreateRoomRequest(

        @NotBlank
        @Size(min = 2, max = 20)
        String nickname,

        @Min(4)
        @Max(20)
        int maxPlayers,

        @Min(60)
        @Max(180)
        int discussionTime,

        @NotNull
        GameMode gameMode,

        JsonNode customRules

) {
    public CreateRoomRequest(String nickname, int maxPlayers, int discussionTime, GameMode gameMode) {
        this(nickname, maxPlayers, discussionTime, gameMode, null);
    }
}
