package com.mafija.backend.dto;

import com.mafija.backend.model.Player;

import java.util.UUID;

public record PlayerResponse(
        UUID id,
        String nickname,
        boolean host,
        boolean alive
) {

    public static PlayerResponse from(Player player) {
        return new PlayerResponse(
                player.getId(),
                player.getNickname(),
                player.isHost(),
                player.isAlive()
        );
    }
}