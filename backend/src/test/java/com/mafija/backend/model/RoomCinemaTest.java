package com.mafija.backend.model;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static com.mafija.backend.model.RoomCinema.Action.*;
import static com.mafija.backend.model.RoomCinema.State.*;
import static org.junit.jupiter.api.Assertions.*;

class RoomCinemaTest {
    private final TestClock clock = new TestClock();
    private final Player host = new Player("Host", true);
    private final Room room = new Room("123456", new RoomSettings(4, 60, GameMode.CLASSIC), host, clock);
    private final RoomCinema cinema = room.cinema();

    @Test
    void controllerModeRequiresFreshProjectionAndSurvivesSessionReconnectWithoutAudio() {
        var token = connect(issue());
        assertFalse(cinema.controllerActive());
        assertEquals(CONNECTED, cinema.readSession(token, true));
        assertFalse(cinema.controllerActive(), "Session or audio requests cannot stand in for a display");
        cinema.snapshot();
        assertTrue(cinema.controllerActive());
        clock.advance(Duration.ofSeconds(5));
        assertFalse(cinema.controllerActive());
        assertEquals(CONNECTED, cinema.readSession(token, true));
        cinema.snapshot();
        assertTrue(cinema.controllerActive());
        cinema.command(DISABLE, null);
        assertFalse(cinema.controllerActive());
        assertEquals(UNAUTHORIZED, cinema.readSession(token, true));
    }

    @Test
    void codeHasApprovedAlphabetAndExpiresAtTwoMinutes() {
        var challenge = issue();
        assertTrue(challenge.code().matches("[A-HJ-NP-Z2-9]{8}"));
        assertEquals(clock.instant().plusSeconds(120), challenge.expiresAt());
        clock.advance(Duration.ofMinutes(2));
        assertNull(cinema.status().code());
        fails(HttpStatus.GONE, () -> cinema.beginPairing(challenge.code()));
    }

    @Test
    void newCodeInvalidatesOldCodeAndPendingRequest() {
        var challenge = issue();
        var second = cinema.command(ISSUE, null);
        assertNotEquals(challenge.code(), second.code());
        fails(HttpStatus.NOT_FOUND, () -> cinema.beginPairing(challenge.code()));
        var token = cinema.beginPairing(second.code());
        var attempt = cinema.status().attemptId();
        cinema.command(ISSUE, null);
        assertEquals(UNAUTHORIZED, cinema.readSession(token, true));
        fails(HttpStatus.CONFLICT, () -> cinema.command(APPROVE, attempt));
    }

    @Test
    void exactlyOneConcurrentAttemptConsumesCode() throws Exception {
        var challenge = issue();
        var start = new CountDownLatch(1);
        var successes = new AtomicInteger();
        try (var pool = Executors.newFixedThreadPool(2)) {
            var submit = (java.util.concurrent.Callable<Void>) () -> {
                start.await();
                synchronized (room) {
                    try {
                        cinema.beginPairing(challenge.code());
                        successes.incrementAndGet();
                    } catch (ResponseStatusException error) {
                        assertEquals(HttpStatus.NOT_FOUND, error.getStatusCode());
                    }
                }
                return null;
            };
            var first = pool.submit(submit);
            var second = pool.submit(submit);
            start.countDown();
            first.get();
            second.get();
        }
        assertEquals(1, successes.get());
        assertNotNull(cinema.status().attemptId());
    }

    @Test
    void declineAndPendingExpiryAreDistinct() {
        var token = cinema.beginPairing(issue().code());
        assertEquals(WAITING, cinema.readSession(token, true));
        var attempt = cinema.status().attemptId();
        cinema.command(DECLINE, attempt);
        assertEquals(DECLINED, cinema.readSession(token, true));
        fails(HttpStatus.CONFLICT, () -> cinema.command(APPROVE, attempt));
        var next = cinema.beginPairing(cinema.command(ISSUE, null).code());
        var pending = cinema.status().attemptId();
        clock.advance(Duration.ofMinutes(2));
        assertEquals(EXPIRED, cinema.readSession(next, true));
        fails(HttpStatus.CONFLICT, () -> cinema.command(APPROVE, pending));
    }

    @Test
    void activeSessionExpiresOnIdleAndAbsoluteDeadlines() {
        String idle = connect(issue());
        clock.advance(Duration.ofMinutes(30));
        assertFalse(cinema.status().connected());
        assertEquals(EXPIRED, cinema.readSession(idle, true));
        var active = connect(cinema.command(ISSUE, null));
        for (int i = 0; i < 16; i++) {
            clock.advance(Duration.ofMinutes(29));
            assertEquals(CONNECTED, cinema.readSession(active, true));
        }
        clock.advance(Duration.ofMinutes(16));
        assertEquals(EXPIRED, cinema.readSession(active, true));
    }

    @Test
    void replacementDisconnectAndDisableRevokeExistingAuthorization() {
        var first = connect(issue());
        fails(HttpStatus.CONFLICT, () -> cinema.command(ISSUE, null));
        var challenge = cinema.command(REPLACE, null);
        assertEquals(UNAUTHORIZED, cinema.readSession(first, true));
        var second = connect(challenge);
        assertNotEquals(first, second);
        cinema.command(DISCONNECT, null);
        assertTrue(cinema.status().enabled());
        assertEquals(UNAUTHORIZED, cinema.readSession(second, true));
        var third = connect(cinema.command(ISSUE, null));
        cinema.command(DISABLE, null);
        assertFalse(cinema.status().enabled());
        assertEquals(UNAUTHORIZED, cinema.readSession(third, true));
    }

    @Test
    void hostChangeClearsPendingButKeepsApprovedSessionThroughRematch() {
        var guest = new Player("Guest", false);
        room.addPlayer(guest);
        var token = cinema.beginPairing(issue().code());
        var attempt = cinema.status().attemptId();
        room.removePlayer(host.getId());
        assertTrue(guest.isHost());
        assertEquals(UNAUTHORIZED, cinema.readSession(token, true));
        fails(HttpStatus.CONFLICT, () -> cinema.command(APPROVE, attempt));
        var active = connect(cinema.command(ISSUE, null));
        room.addPlayer(new Player("Second", false));
        room.addPlayer(new Player("Third", false));
        room.addPlayer(new Player("Fourth", false));
        assertTrue(room.isFull());
        room.startGame(List.of(Role.MAFIOSO, Role.DETECTIVE, Role.CIVILIAN, Role.CIVILIAN), null);
        assertTrue(room.requestDeparture(guest));
        assertEquals(CONNECTED, cinema.readSession(active, true));
        room.getGameState().finishAtDepartureBoundary(new GameResult(Winner.DRAW, 1, List.of()));
        room.resetGame();
        assertEquals(CONNECTED, cinema.readSession(active, true));
        assertEquals(3, room.getPlayers().size());
    }

    @Test
    void roomAttemptsRemainLimitedAcrossCodeRotation() {
        var challenge = issue();
        String wrong = challenge.code().equals("AAAAAAAA") ? "BBBBBBBB" : "AAAAAAAA";
        for (int i = 0; i < 12; i++) fails(HttpStatus.NOT_FOUND, () -> cinema.beginPairing(wrong));
        var newCode = cinema.command(ISSUE, null).code();
        fails(HttpStatus.TOO_MANY_REQUESTS, () -> cinema.beginPairing(newCode));
        clock.advance(Duration.ofMinutes(1));
        assertNotNull(cinema.beginPairing(newCode));
    }

    private RoomCinema.HostStatus issue() {
        cinema.command(ENABLE, null);
        return cinema.command(ISSUE, null);
    }

    private String connect(RoomCinema.HostStatus challenge) {
        var token = cinema.beginPairing(challenge.code());
        cinema.command(APPROVE, cinema.status().attemptId());
        assertEquals(CONNECTED, cinema.readSession(token, true));
        return token;
    }

    private static void fails(HttpStatus status, Runnable operation) {
        assertEquals(status, assertThrows(ResponseStatusException.class, operation::run).getStatusCode());
    }

    private static final class TestClock extends Clock {
        private Instant now = Instant.parse("2026-12-01T00:00:00Z");

        void advance(Duration duration) { now = now.plus(duration); }
        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return Clock.fixed(now, zone); }
        @Override public Instant instant() { return now; }
    }
}
