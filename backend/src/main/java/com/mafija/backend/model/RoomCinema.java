package com.mafija.backend.model;

import com.mafija.backend.dto.CinemaSnapshot;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

/** Cinema state is accessed under the owning room's monitor. */
public final class RoomCinema {
    private static final String ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final Duration CODE_LIFETIME = Duration.ofMinutes(2);
    private static final Duration IDLE_LIMIT = Duration.ofMinutes(30);
    private static final Duration SESSION_LIMIT = Duration.ofHours(8);

    public enum Action { ENABLE, DISABLE, ISSUE, REPLACE, APPROVE, DECLINE, DISCONNECT }
    public enum State { WAITING, CONNECTED, DECLINED, EXPIRED, UNAUTHORIZED, REVOKED }
    public record HostStatus(boolean enabled, String code, Instant expiresAt, UUID attemptId,
                             boolean connected, Instant serverNow) {}
    public record TvStatus(State state, String roomCode) {}

    private record Challenge(String code, Instant expiresAt) {}
    private record Pending(UUID id, byte[] digest, Instant expiresAt, boolean declined) {}

    private final Room room;
    private final CinemaProjection projection = new CinemaProjection();
    private UUID generation;
    private boolean enabled;
    private Challenge challenge;
    private String lastCode;
    private Pending pending;
    private byte[] sessionDigest;
    private byte[] expiredDigest;
    private Instant absoluteExpiry;
    private Instant idleExpiry;
    private Instant lastSnapshot;
    private Instant attemptsReset = Instant.EPOCH;
    private int attempts;

    RoomCinema(Room room) {
        this.room = room;
    }

    public HostStatus status() {
        var now = room.audioTime();
        expireSession(now);
        boolean open = challenge != null && now.isBefore(challenge.expiresAt());
        boolean waiting = pending != null && !pending.declined() && now.isBefore(pending.expiresAt());
        return new HostStatus(enabled, open ? challenge.code() : null, open ? challenge.expiresAt() : null,
                waiting ? pending.id() : null, sessionDigest != null, now);
    }

    public HostStatus command(Action action, UUID attemptId) {
        if (action == null) fail(HttpStatus.BAD_REQUEST);
        var now = room.audioTime();
        expireSession(now);
        if (!enabled && action != Action.ENABLE && action != Action.DISABLE) fail(HttpStatus.CONFLICT);
        switch (action) {
            case ENABLE -> enabled = true;
            case DISABLE -> {
                enabled = false;
                disconnect();
            }
            case ISSUE -> {
                if (sessionDigest != null) fail(HttpStatus.CONFLICT);
                issue(now);
            }
            case REPLACE -> {
                disconnect();
                issue(now);
            }
            case DISCONNECT -> disconnect();
            case APPROVE, DECLINE -> {
                if (pending == null || pending.declined() || !pending.id().equals(attemptId)
                        || !now.isBefore(pending.expiresAt()) || sessionDigest != null) {
                    fail(HttpStatus.CONFLICT);
                }
                if (action == Action.APPROVE) {
                    sessionDigest = pending.digest();
                    generation = UUID.randomUUID();
                    absoluteExpiry = now.plus(SESSION_LIMIT);
                    idleExpiry = now.plus(IDLE_LIMIT);
                    pending = null;
                } else {
                    pending = new Pending(pending.id(), pending.digest(), pending.expiresAt(), true);
                }
            }
        }
        return status();
    }

    public String beginPairing(String code) {
        var now = room.audioTime();
        if (!now.isBefore(attemptsReset)) {
            attemptsReset = now.plusSeconds(60);
            attempts = 0;
        }
        if (attempts >= 12) fail(HttpStatus.TOO_MANY_REQUESTS);
        attempts++;
        if (!enabled || challenge == null || !challenge.code().equals(code)) fail(HttpStatus.NOT_FOUND);
        if (!now.isBefore(challenge.expiresAt())) fail(HttpStatus.GONE);

        byte[] secret = new byte[32];
        RANDOM.nextBytes(secret);
        String credential = Base64.getUrlEncoder().withoutPadding().encodeToString(secret);
        pending = new Pending(UUID.randomUUID(), digest(credential), challenge.expiresAt(), false);
        challenge = null;
        return credential;
    }

    public State readSession(String credential, boolean touch) {
        var now = room.audioTime();
        expireSession(now);
        byte[] digest = digest(credential);
        if (sessionDigest != null && MessageDigest.isEqual(sessionDigest, digest)) {
            if (touch) idleExpiry = now.plus(IDLE_LIMIT);
            return State.CONNECTED;
        }
        if (pending != null && MessageDigest.isEqual(pending.digest(), digest)) {
            if (pending.declined()) return State.DECLINED;
            return now.isBefore(pending.expiresAt()) ? State.WAITING : State.EXPIRED;
        }
        return expiredDigest != null && MessageDigest.isEqual(expiredDigest, digest)
                ? State.EXPIRED : State.UNAUTHORIZED;
    }

    boolean enabled() { return enabled; }

    UUID audioDevice(Instant now) {
        return enabled && sessionDigest != null && now.isBefore(absoluteExpiry) && now.isBefore(idleExpiry)
                ? generation : null;
    }

    public RoomAudio.TvResult audio(RoomAudio.Command command) {
        return room.audio().tv(generation, command);
    }

    public boolean controllerActive() {
        synchronized (room) {
            var now = room.audioTime();
            return audioDevice(now) != null && lastSnapshot != null && now.isBefore(lastSnapshot.plusSeconds(5));
        }
    }

    public CinemaSnapshot snapshot() {
        lastSnapshot = room.audioTime();
        return projection.capture(room, generation);
    }

    void hostChanged() {
        challenge = null;
        pending = null;
    }

    private void issue(Instant now) {
        pending = null;
        String code;
        do {
            var generated = new StringBuilder(8);
            for (int index = 0; index < 8; index++) {
                generated.append(ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length())));
            }
            code = generated.toString();
        } while (code.equals(lastCode));
        lastCode = code;
        challenge = new Challenge(code, now.plus(CODE_LIFETIME));
    }

    private void disconnect() {
        hostChanged();
        if (sessionDigest != null) room.audio().remove(generation);
        sessionDigest = null;
        lastSnapshot = null;
        expiredDigest = null;
        absoluteExpiry = null;
        idleExpiry = null;
    }

    private boolean expireSession(Instant now) {
        if (sessionDigest == null || now.isBefore(absoluteExpiry) && now.isBefore(idleExpiry)) return false;
        expiredDigest = sessionDigest;
        room.audio().remove(generation);
        sessionDigest = null;
        lastSnapshot = null;
        absoluteExpiry = null;
        idleExpiry = null;
        return true;
    }

    private static byte[] digest(String value) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.US_ASCII));
        } catch (NoSuchAlgorithmException error) {
            throw new IllegalStateException(error);
        }
    }

    private static void fail(HttpStatus status) {
        throw new ResponseStatusException(status);
    }
}
