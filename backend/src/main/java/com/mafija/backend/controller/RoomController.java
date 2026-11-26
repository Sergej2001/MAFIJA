package com.mafija.backend.controller;

import com.mafija.backend.dto.CreateRoomRequest;
import com.mafija.backend.dto.JoinRoomRequest;
import com.mafija.backend.dto.RoomResponse;
import com.mafija.backend.dto.RoomSessionResponse;
import com.mafija.backend.service.RoomService;
import com.mafija.backend.websocket.RoomWebSocketHandler;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/rooms")
public class RoomController {

    private final RoomService roomService;

    private final RoomWebSocketHandler roomWebSocketHandler;

    public RoomController(
            RoomService roomService,
            RoomWebSocketHandler roomWebSocketHandler
    ) {
        this.roomService = roomService;
        this.roomWebSocketHandler = roomWebSocketHandler;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public RoomSessionResponse createRoom(
            @Valid @RequestBody CreateRoomRequest request
    ) {
        RoomSessionResponse response =
                roomService.createRoom(request);

        roomWebSocketHandler.notifyRoomUpdated(
                response.room().code()
        );

        return response;
    }

    @PostMapping("/{code}/join")
    public RoomSessionResponse joinRoom(
            @PathVariable String code,
            @Valid @RequestBody JoinRoomRequest request
    ) {
        RoomSessionResponse response =
                roomService.joinRoom(code, request);

        roomWebSocketHandler.notifyRoomUpdated(code);

        return response;
    }

    @GetMapping("/{code}")
    public RoomResponse getRoom(
            @PathVariable String code
    ) {
        return roomService.getRoom(code);
    }

    @PostMapping("/{code}/leave")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void leaveRoom(
            @PathVariable String code,
            @RequestHeader(
                    value = "X-Session-Token",
                    required = false
            )
            String sessionToken
    ) {
        roomService.leaveRoom(code, sessionToken);

        roomWebSocketHandler.notifyRoomUpdated(code);
    }
}