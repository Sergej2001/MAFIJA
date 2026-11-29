package com.mafija.backend.dto;

import com.mafija.backend.model.Player;
import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.UUID;

public record PlayerResponse(
        UUID id,
        String nickname,
        boolean host,
        boolean alive,
        @JsonInclude(JsonInclude.Include.NON_DEFAULT) boolean departed
) {

    public static PlayerResponse from(Player player, boolean departed) {
        return new PlayerResponse(
                player.getId(),
                player.getNickname(),
                player.isHost(),
                player.isAlive(),
                departed
        );
    }
}