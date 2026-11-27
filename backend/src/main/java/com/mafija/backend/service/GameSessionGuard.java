package com.mafija.backend.service;

import com.mafija.backend.model.Room;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

final class GameSessionGuard {

    private GameSessionGuard() {
    }

    // Call while holding the room lock through the entire mutation.
    static void requireCurrentGame(Room room, UUID gameId) {
        if (gameId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Game ID is required");
        }

        var game = room.getGameState();
        if (game == null || !gameId.equals(game.getGameId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Invalid game ID");
        }
    }
}
