package com.mafija.backend.controller;

import com.mafija.backend.dto.CreateRoomRequest;
import com.mafija.backend.dto.JoinRoomRequest;
import com.mafija.backend.dto.RoomResponse;
import com.mafija.backend.dto.RoomSessionResponse;
import com.mafija.backend.service.RoomService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/rooms")
public class RoomController {

    private final RoomService roomService;

    public RoomController(RoomService roomService) {
        this.roomService = roomService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public RoomSessionResponse createRoom(
            @Valid @RequestBody CreateRoomRequest request
    ) {
        return roomService.createRoom(request);
    }

    @PostMapping("/{code}/join")
    public RoomSessionResponse joinRoom(
            @PathVariable String code,
            @Valid @RequestBody JoinRoomRequest request
    ) {
        return roomService.joinRoom(code, request);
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
    }
}