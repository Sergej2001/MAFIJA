package com.mafija.backend.controller;

import com.mafija.backend.repository.RoomRepository;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
class RoomPresenceController {

    private final RoomRepository rooms;

    RoomPresenceController(RoomRepository rooms) {
        this.rooms = rooms;
    }

    @PostMapping("/api/rooms/{code}/presence")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void heartbeat(@PathVariable String code, @RequestHeader(value = "X-Session-Token", required = false) String token) {
        var room = rooms.findByCode(code).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        synchronized (room) {
            if (rooms.findByCode(code).orElse(null) != room) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
            if (!room.recordPresence(token)) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
    }
}
