package com.mafija.backend.controller;

import com.mafija.backend.model.GamePhase;
import com.mafija.backend.repository.RoomRepository;
import com.mafija.backend.service.GameScheduler;
import com.mafija.backend.websocket.RoomWebSocketHandler;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@RestController
public class GameDepartureController {
    private final RoomRepository rooms;
    private final GameScheduler scheduler;
    private final RoomWebSocketHandler updates;

    public GameDepartureController(RoomRepository rooms, GameScheduler scheduler, RoomWebSocketHandler updates) {
        this.rooms = rooms;
        this.scheduler = scheduler;
        this.updates = updates;
    }

    record LeaveRequest(@NotNull UUID gameId) {}

    @PostMapping("/api/rooms/{code}/game/leave")
    @ResponseStatus(HttpStatus.ACCEPTED)
    void leave(@PathVariable String code, @RequestHeader(value = "X-Session-Token", required = false) String token,
               @Valid @RequestBody LeaveRequest request) {
        var room = rooms.findByCode(code).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        synchronized (room) {
            if (rooms.findByCode(code).orElse(null) != room) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
            var player = room.findRetainedPlayerByToken(token)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
            var game = room.getGameState();
            if (game == null || !game.getGameId().equals(request.gameId())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Invalid game ID");
            }
            if (!room.requestDeparture(player)) return;
            if (game.getPhase() == GamePhase.GAME_OVER) {
                room.finalizeDepartures();
                if (room.allMembersDeparted()) {
                    rooms.deleteByCode(code);
                    scheduler.unregisterRoom(room);
                }
            }
        }
        updates.notifyRoomUpdated(code);
    }
}
