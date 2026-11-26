package com.mafija.backend.controller;

import com.mafija.backend.dto.*;

import com.mafija.backend.service.NightGameService;

import com.mafija.backend.websocket.RoomWebSocketHandler;

import jakarta.validation.Valid;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;

import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/rooms/{code}/game")
public class NightGameController {

    private final NightGameService nightGameService;

    private final RoomWebSocketHandler webSocketHandler;

    public NightGameController(
            NightGameService nightGameService,
            RoomWebSocketHandler webSocketHandler
    ) {

        this.nightGameService =
                nightGameService;

        this.webSocketHandler =
                webSocketHandler;
    }

    @GetMapping("/night")

    public ResponseEntity<NightActionResponse>
    getNightAction(

            @PathVariable String code,

            @RequestHeader(
                    value = "X-Session-Token",
                    required = false
            )
            String sessionToken
    ) {

        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(
                        nightGameService.getNightAction(
                                code,
                                sessionToken
                        )
                );
    }

    @PostMapping("/night/action")

    public ResponseEntity<NightActionResponse>
    submitNightAction(

            @PathVariable String code,

            @RequestHeader(
                    value = "X-Session-Token",
                    required = false
            )
            String sessionToken,

            @Valid
            @RequestBody NightActionRequest request
    ) {

        NightActionResponse response =
                nightGameService.submitNightAction(
                        code,
                        sessionToken,
                        request
                );

        webSocketHandler.notifyRoomUpdated(code);

        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(response);
    }

    @GetMapping("/night/result")

    public ResponseEntity<NightResultResponse>
    getNightResult(

            @PathVariable String code,

            @RequestHeader(
                    value = "X-Session-Token",
                    required = false
            )
            String sessionToken
    ) {

        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(
                        nightGameService.getNightResult(
                                code,
                                sessionToken
                        )
                );
    }

    @GetMapping("/night/investigation")

    public ResponseEntity<InvestigationResponse>
    getInvestigation(

            @PathVariable String code,

            @RequestHeader(
                    value = "X-Session-Token",
                    required = false
            )
            String sessionToken
    ) {

        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(
                        nightGameService.getInvestigation(
                                code,
                                sessionToken
                        )
                );
    }
}