package com.mafija.backend.dto;

import com.mafija.backend.model.GameState;
import com.mafija.backend.model.Room;
import com.mafija.backend.model.RoomSettings;
import com.mafija.backend.model.RoomStatus;

import java.util.List;
import java.util.UUID;

public record RoomResponse(
        UUID id,
        String code,
        RoomStatus status,
        UUID gameId,
        RoomSettings settings,
        List<PlayerResponse> players
) {

    public static RoomResponse from(Room room) {
        var game = room.getGameState();
        return new RoomResponse(
                room.getId(),
                room.getCode(),
                room.getStatus(),
                game == null ? null : game.getGameId(),
                room.getSettings(),
                room.getPlayers()
                        .stream()
                        .map(player -> PlayerResponse.from(player, game != null &&
                                game.departureStatus(player.getId()) == GameState.DepartureStatus.DEPARTED))
                        .toList()
        );
    }
}