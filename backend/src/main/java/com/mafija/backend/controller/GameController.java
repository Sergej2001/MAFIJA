package com.mafija.backend.controller;

import com.mafija.backend.dto.ConfirmRoleRequest;
import com.mafija.backend.dto.GameResponse;
import com.mafija.backend.dto.PrivateRoleResponse;
import com.mafija.backend.dto.RoomResponse;
import com.mafija.backend.dto.SessionSnapshotResponse;
import com.mafija.backend.service.GameService;
import com.mafija.backend.websocket.RoomWebSocketHandler;

import jakarta.validation.Valid;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/rooms/{code}/game")
public class GameController {

    private final GameService gameService;

    private final RoomWebSocketHandler
            roomWebSocketHandler;

    public GameController(
            GameService gameService,
            RoomWebSocketHandler roomWebSocketHandler
    ) {

        this.gameService = gameService;

        this.roomWebSocketHandler =
                roomWebSocketHandler;
    }

    @PostMapping("/start")
    public RoomResponse startGame(
            @PathVariable String code,
            @RequestHeader(
                    value = "X-Session-Token",
                    required = false
            ) String sessionToken
    ) {

        RoomResponse response =
                gameService.startGame(
                        code,
                        sessionToken
                );

        roomWebSocketHandler.notifyRoomUpdated(code);

        return response;
    }

    @GetMapping
    public GameResponse getGame(
            @PathVariable String code,
            @RequestHeader(
                    value = "X-Session-Token",
                    required = false
            ) String sessionToken
    ) {

        return gameService.getGame(
                code,
                sessionToken
        );
    }

    @GetMapping("/session")
    public ResponseEntity<SessionSnapshotResponse> getSessionSnapshot(
            @PathVariable String code,
            @RequestHeader(value = "X-Session-Token", required = false) String sessionToken
    ) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(gameService.getSessionSnapshot(code, sessionToken));
    }

    @GetMapping("/my-role")
    public ResponseEntity<PrivateRoleResponse> getMyRole(
            @PathVariable String code,
            @RequestHeader(
                    value = "X-Session-Token",
                    required = false
            ) String sessionToken
    ) {

        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(gameService.getMyRole(
                code,
                sessionToken
        ));
    }

    @PostMapping("/ready")
    public GameResponse confirmRole(
            @PathVariable String code,
            @RequestHeader(
                    value = "X-Session-Token",
                    required = false
            ) String sessionToken,
            @Valid @RequestBody ConfirmRoleRequest request
    ) {

        GameResponse response =
                gameService.confirmRole(
                        code,
                        sessionToken,
                        request.gameId()
                );

        roomWebSocketHandler.notifyRoomUpdated(code);

        return response;
    }
}