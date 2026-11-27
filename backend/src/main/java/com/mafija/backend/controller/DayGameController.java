package com.mafija.backend.controller;

import com.mafija.backend.dto.*;

import com.mafija.backend.service.DayGameService;

import com.mafija.backend.websocket.RoomWebSocketHandler;

import jakarta.validation.Valid;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;

import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/rooms/{code}/game")
public class DayGameController {

    private final DayGameService dayGameService;

    private final RoomWebSocketHandler webSocketHandler;

    public DayGameController(
            DayGameService dayGameService,
            RoomWebSocketHandler webSocketHandler
    ) {

        this.dayGameService =
                dayGameService;

        this.webSocketHandler =
                webSocketHandler;
    }

    @GetMapping("/day")
    public ResponseEntity<DayActionResponse>
    getDayState(

            @PathVariable String code,

            @RequestHeader(
                    value = "X-Session-Token",
                    required = false
            )
            String sessionToken
    ) {

        return ResponseEntity.ok()

                .cacheControl(
                        CacheControl.noStore()
                )

                .body(
                        dayGameService.getDayState(
                                code,
                                sessionToken
                        )
                );
    }

    @PostMapping("/day/confirm")
    public ResponseEntity<DayActionResponse>
    confirmDayResults(

            @PathVariable String code,

            @RequestHeader(
                    value = "X-Session-Token",
                    required = false
            )
            String sessionToken,

            @Valid
            @RequestBody ConfirmDayRequest request
    ) {

        DayActionResponse response =
                dayGameService.confirmDayResults(
                        code,
                        sessionToken,
                        request
                );

        webSocketHandler.notifyRoomUpdated(code);

        return ResponseEntity.ok()

                .cacheControl(
                        CacheControl.noStore()
                )

                .body(response);
    }

    @PostMapping("/day/discussion-skip")
    public ResponseEntity<DayActionResponse>
    setDiscussionSkipVote(

            @PathVariable String code,

            @RequestHeader(
                    value = "X-Session-Token",
                    required = false
            )
            String sessionToken,

            @Valid
            @RequestBody DiscussionSkipRequest request
    ) {

        DayActionResponse response =
                dayGameService.setDiscussionSkipVote(
                        code,
                        sessionToken,
                        request
                );

        webSocketHandler.notifyRoomUpdated(code);

        return ResponseEntity.ok()

                .cacheControl(
                        CacheControl.noStore()
                )

                .body(response);
    }

    @PostMapping("/day/vote")
    public ResponseEntity<DayActionResponse>
    submitVote(

            @PathVariable String code,

            @RequestHeader(
                    value = "X-Session-Token",
                    required = false
            )
            String sessionToken,

            @Valid
            @RequestBody DayVoteRequest request
    ) {

        DayActionResponse response =
                dayGameService.submitVote(
                        code,
                        sessionToken,
                        request
                );

        webSocketHandler.notifyRoomUpdated(code);

        return ResponseEntity.ok()

                .cacheControl(
                        CacheControl.noStore()
                )

                .body(response);
    }

    @GetMapping("/day/vote-result")
    public ResponseEntity<VoteResultResponse>
    getVoteResult(

            @PathVariable String code,

            @RequestHeader(
                    value = "X-Session-Token",
                    required = false
            )
            String sessionToken
    ) {

        return ResponseEntity.ok()

                .cacheControl(
                        CacheControl.noStore()
                )

                .body(
                        dayGameService.getVoteResult(
                                code,
                                sessionToken
                        )
                );
    }

    @GetMapping("/result")
    public ResponseEntity<GameResultResponse>
    getGameResult(

            @PathVariable String code,

            @RequestHeader(
                    value = "X-Session-Token",
                    required = false
            )
            String sessionToken
    ) {

        return ResponseEntity.ok()

                .cacheControl(
                        CacheControl.noStore()
                )

                .body(
                        dayGameService.getGameResult(
                                code,
                                sessionToken
                        )
                );
    }
}