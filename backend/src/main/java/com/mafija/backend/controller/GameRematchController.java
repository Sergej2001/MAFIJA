package com.mafija.backend.controller;

import com.mafija.backend.dto.ResetGameRequest;
import com.mafija.backend.dto.RoomResponse;
import com.mafija.backend.dto.UpdateRoomSettingsRequest;

import com.mafija.backend.service.GameRematchService;

import com.mafija.backend.websocket.RoomWebSocketHandler;

import jakarta.validation.Valid;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/rooms/{code}/game")
public class GameRematchController {

    private final GameRematchService rematchService;

    private final RoomWebSocketHandler webSocketHandler;

    public GameRematchController(

            GameRematchService rematchService,

            RoomWebSocketHandler webSocketHandler

    ) {

        this.rematchService = rematchService;

        this.webSocketHandler = webSocketHandler;
    }

    @PostMapping("/reset")
    public ResponseEntity<RoomResponse> resetGame(

            @PathVariable String code,

            @RequestHeader(
                    value = "X-Session-Token",
                    required = false
            )
            String sessionToken,

            @Valid
            @RequestBody
            ResetGameRequest request

    ) {

        RoomResponse response =
                rematchService.resetGame(

                        code,

                        sessionToken,

                        request
                );

        webSocketHandler.notifyRoomUpdated(code);

        return ResponseEntity.ok()

                .cacheControl(CacheControl.noStore())

                .body(response);
    }

    @PutMapping("/settings")
    public ResponseEntity<RoomResponse> updateSettings(

            @PathVariable String code,

            @RequestHeader(
                    value = "X-Session-Token",
                    required = false
            )
            String sessionToken,

            @Valid
            @RequestBody
            UpdateRoomSettingsRequest request

    ) {

        RoomResponse response =
                rematchService.updateSettings(

                        code,

                        sessionToken,

                        request
                );

        webSocketHandler.notifyRoomUpdated(code);

        return ResponseEntity.ok()

                .cacheControl(CacheControl.noStore())

                .body(response);
    }
}