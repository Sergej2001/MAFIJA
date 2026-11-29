package com.mafija.backend.dto;

import com.mafija.backend.model.GameMode;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.IntNode;

public record CreateRoomRequest(

        @NotBlank
        @Size(min = 2, max = 20)
        String nickname,

        @Min(4)
        @Max(20)
        int maxPlayers,

        JsonNode discussionTime,

        @NotNull
        GameMode gameMode,

        JsonNode customRules

) {
    public CreateRoomRequest(String nickname, int maxPlayers, int discussionTime, GameMode gameMode) {
        this(nickname, maxPlayers, IntNode.valueOf(discussionTime), gameMode, null);
    }
}
