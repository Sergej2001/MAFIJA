package com.mafija.backend.dto;

import com.mafija.backend.model.GamePhase;
import com.mafija.backend.model.GameState;

public record GameResponse(
        GamePhase phase,
        int round,
        int readyPlayerCount,
        int totalPlayerCount
) {

    public static GameResponse from(GameState gameState) {

        return new GameResponse(
                gameState.getPhase(),
                gameState.getRound(),
                gameState.getReadyPlayerCount(),
                gameState.getPlayerCount()
        );
    }
}