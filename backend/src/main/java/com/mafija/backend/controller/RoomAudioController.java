package com.mafija.backend.controller;

import com.mafija.backend.model.RoomAudio;
import com.mafija.backend.repository.RoomRepository;
import com.mafija.backend.websocket.RoomWebSocketHandler;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.Objects;

@RestController
@RequestMapping("/api/rooms/{code}/audio")
class RoomAudioController {
    private final RoomRepository rooms;
    private final RoomWebSocketHandler updates;

    RoomAudioController(RoomRepository rooms, RoomWebSocketHandler updates) {
        this.rooms = rooms;
        this.updates = updates;
    }

    @GetMapping
    ResponseEntity<RoomAudio.Status> status(@PathVariable String code, @RequestHeader(value = "X-Session-Token", required = false) String token) {
        var room = rooms.findByCode(code).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        synchronized (room) {
            if (rooms.findByCode(code).orElse(null) != room) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
            room.findPlayerByToken(token).orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
            return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(room.audio().status());
        }
    }

    @PostMapping
    ResponseEntity<RoomAudio.Result> update(@PathVariable String code, @RequestHeader(value = "X-Session-Token", required = false) String token,
                                          @RequestBody RoomAudio.Command command) {
        var room = rooms.findByCode(code).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        RoomAudio.Result result;
        boolean changed;
        synchronized (room) {
            if (rooms.findByCode(code).orElse(null) != room) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
            var actor = room.findPlayerByToken(token).orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
            var previous = room.audio().status();
            result = room.audio().execute(actor, command);
            changed = !Objects.equals(previous, result.status());
        }
        if (changed) updates.notifyRoomUpdated(code);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(result);
    }
}
