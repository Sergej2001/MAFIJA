package com.mafija.backend.dto;

import com.mafija.backend.model.GamePhase;
import com.mafija.backend.model.GameState;

import java.time.Instant;
import java.util.UUID;

public record GameResponse(

        UUID gameId,

        GamePhase phase,

        int round,

        int readyPlayerCount,

        int totalPlayerCount,

        Instant roleRevealDeadline,

        Instant serverTime

) {

    public static GameResponse from(
            GameState gameState
    ) {

        return new GameResponse(

                gameState.getGameId(),

                gameState.getPhase(),

                gameState.getRound(),

                gameState.getReadyPlayerCount(),

                gameState.getPlayerCount(),

                gameState.getRoleRevealDeadline(),

                gameState.getServerTime()
        );
    }
}