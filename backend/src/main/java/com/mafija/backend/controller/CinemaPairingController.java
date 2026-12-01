package com.mafija.backend.controller;

import com.mafija.backend.dto.CinemaSnapshot;
import com.mafija.backend.model.Room;
import com.mafija.backend.model.RoomAudio;
import org.springframework.beans.factory.annotation.Value;
import com.mafija.backend.model.RoomCinema;
import com.mafija.backend.repository.RoomRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.boot.autoconfigure.condition.ConditionalOnResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.util.UUID;
import java.util.function.Function;

@RestController
@ConditionalOnResource(resources = "classpath:/static/tv/index.html")
class CinemaPairingController {

    private static final String TV_COOKIE = "mafija_tv";
    private static final String TV_API = "/api/cinema";
    private static final Duration COOKIE_LIFETIME = Duration.ofHours(8).plusMinutes(2);
    private static final String HOST_API = "/api/rooms/{code}/cinema";
    private final RoomRepository rooms;
    private final boolean experimentalAudio;
    private final long[] sourceWindows = new long[2048];
    private final int[] sourceAttempts = new int[sourceWindows.length];

    CinemaPairingController(RoomRepository rooms,
            @Value("${mafija.cinema.tv-audio-experimental:false}") boolean experimentalAudio) {
        this.rooms = rooms;
        this.experimentalAudio = experimentalAudio;
    }

    record HostCommand(RoomCinema.Action action, UUID attemptId) {}
    record PairCommand(String roomCode, String pairingCode) {}
    record EmptyCommand() {}
    record TvAudioCommand(RoomAudio.Command command) {}

    @GetMapping(HOST_API)
    RoomCinema.HostStatus hostStatus(@PathVariable String code,
            @RequestHeader(name = "X-Session-Token", required = false) String token) {
        return asHost(code, token, room -> room.cinema().status());
    }

    @PostMapping(value = HOST_API, consumes = MediaType.APPLICATION_JSON_VALUE)
    RoomCinema.HostStatus command(@PathVariable String code,
            @RequestHeader(name = "X-Session-Token", required = false) String token,
            @RequestBody HostCommand command, HttpServletRequest request) {
        if (request.getHeader(HttpHeaders.ORIGIN) != null) requireOrigin(request);
        return asHost(code, token, room -> room.cinema().command(command.action(), command.attemptId()));
    }

    @PostMapping(value = TV_API + "/pair", consumes = MediaType.APPLICATION_JSON_VALUE)
    ResponseEntity<RoomCinema.TvStatus> pair(@RequestBody PairCommand command, HttpServletRequest request,
            @CookieValue(name = TV_COOKIE, required = false) String currentCookie) {
        requireOrigin(request);
        limitSource(request.getRemoteAddr());
        if (command.roomCode() == null || !command.roomCode().matches("[0-9]{6}")
                || command.pairingCode() == null || !command.pairingCode().matches("[A-HJ-NP-Z2-9]{8}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        var state = read(currentCookie, false).state();
        if (state == RoomCinema.State.CONNECTED || state == RoomCinema.State.WAITING) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        var room = find(command.roomCode());
        synchronized (room) {
            requireCurrent(room);
            var secret = room.cinema().beginPairing(command.pairingCode());
            return ResponseEntity.accepted()
                    .header(HttpHeaders.SET_COOKIE, cookie(room.getCode() + "." + secret, COOKIE_LIFETIME, request))
                    .body(new RoomCinema.TvStatus(RoomCinema.State.WAITING, null));
        }
    }

    @PostMapping(value = TV_API + "/session", consumes = MediaType.APPLICATION_JSON_VALUE)
    ResponseEntity<RoomCinema.TvStatus> session(@RequestBody EmptyCommand body, HttpServletRequest request,
            @CookieValue(name = TV_COOKIE, required = false) String credential) {
        requireOrigin(request);
        var result = read(credential, true);
        // A delayed read from another tab must not overwrite a newer pairing cookie.
        var response = ResponseEntity.status(result.state() == RoomCinema.State.UNAUTHORIZED
                ? HttpStatus.UNAUTHORIZED : HttpStatus.OK);
        return response.body(credential != null && result.state() == RoomCinema.State.UNAUTHORIZED
                ? new RoomCinema.TvStatus(RoomCinema.State.REVOKED, null) : result);
    }

    @PostMapping(value = TV_API + "/snapshot", consumes = MediaType.APPLICATION_JSON_VALUE)
    CinemaSnapshot snapshot(@RequestBody EmptyCommand body, HttpServletRequest request,
            @CookieValue(name = TV_COOKIE, required = false) String credential) {
        requireOrigin(request);
        var result = withTv(credential, true, (room, state) ->
                state == RoomCinema.State.CONNECTED ? room.cinema().snapshot() : null);
        if (result == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        return result;
    }

    @PostMapping(value = TV_API + "/audio", consumes = MediaType.APPLICATION_JSON_VALUE)
    RoomAudio.TvResult audio(@RequestBody TvAudioCommand body, HttpServletRequest request,
            @CookieValue(name = TV_COOKIE, required = false) String credential) {
        requireOrigin(request);
        if (!experimentalAudio) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        var result = withTv(credential, true, (room, state) -> state == RoomCinema.State.CONNECTED
                ? room.cinema().audio(body.command()) : null);
        if (result == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        return result;
    }

    private RoomCinema.TvStatus read(String cookie, boolean touch) {
        var status = withTv(cookie, touch, (room, state) ->
                new RoomCinema.TvStatus(state, state == RoomCinema.State.CONNECTED ? room.getCode() : null));
        return status == null ? unauthorized() : status;
    }

    private <T> T withTv(String cookie, boolean touch,
            java.util.function.BiFunction<Room, RoomCinema.State, T> action) {
        if (cookie == null || !cookie.matches("[0-9]{6}\\.[A-Za-z0-9_-]{43}")) return null;
        var room = rooms.findByCode(cookie.substring(0, 6)).orElse(null);
        if (room == null) return null;
        synchronized (room) {
            if (rooms.findByCode(room.getCode()).orElse(null) != room) return null;
            return action.apply(room, room.cinema().readSession(cookie.substring(7), touch));
        }
    }

    private static RoomCinema.TvStatus unauthorized() {
        return new RoomCinema.TvStatus(RoomCinema.State.UNAUTHORIZED, null);
    }

    private <T> T asHost(String code, String token, Function<Room, T> operation) {
        var room = find(code);
        synchronized (room) {
            requireCurrent(room);
            var player = room.findPlayerByToken(token)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
            if (!player.isHost()) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
            return operation.apply(room);
        }
    }

    private Room find(String code) {
        return rooms.findByCode(code).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    private void requireCurrent(Room room) {
        if (rooms.findByCode(room.getCode()).orElse(null) != room) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
    }

    private synchronized void limitSource(String address) {
        int bucket = Math.floorMod(address.hashCode(), sourceWindows.length);
        long minute = System.currentTimeMillis() / 60_000;
        if (sourceWindows[bucket] != minute) {
            sourceWindows[bucket] = minute;
            sourceAttempts[bucket] = 0;
        }
        if (sourceAttempts[bucket] >= 20) throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS);
        sourceAttempts[bucket]++;
    }

    private static void requireOrigin(HttpServletRequest request) {
        String scheme = request.getScheme();
        int port = request.getServerPort();
        String expected = scheme + "://" + request.getServerName();
        if (!(port == 80 && scheme.equals("http") || port == 443 && scheme.equals("https"))) expected += ":" + port;
        var origins = request.getHeaders(HttpHeaders.ORIGIN);
        if (!origins.hasMoreElements() || !expected.equals(origins.nextElement()) || origins.hasMoreElements()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
    }

    private static String cookie(String value, Duration age, HttpServletRequest request) {
        return ResponseCookie.from(TV_COOKIE, value).httpOnly(true).sameSite("Strict").secure(request.isSecure())
                .path(TV_API).maxAge(age).build().toString();
    }
}
