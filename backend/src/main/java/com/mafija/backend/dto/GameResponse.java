package com.mafija.backend.dto;

import com.mafija.backend.model.GamePhase;
import com.mafija.backend.model.GameState;

import java.util.UUID;

public record GameResponse(

        UUID gameId,

        GamePhase phase,

        int round,

        int readyPlayerCount,

        int totalPlayerCount

) {

    public static GameResponse from(
            GameState gameState
    ) {

        return new GameResponse(

                gameState.getGameId(),

                gameState.getPhase(),

                gameState.getRound(),

                gameState.getReadyPlayerCount(),

                gameState.getPlayerCount()
        );
    }
}