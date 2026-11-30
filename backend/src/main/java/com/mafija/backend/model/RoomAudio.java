package com.mafija.backend.model;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

/** All operations run under the owning room's lock. */
public final class RoomAudio {
    public enum Action { SELECT, ACCEPT, DECLINE, WITHDRAW, READY, UNAVAILABLE, ACQUIRE, RELEASE, SET_NARRATOR_LANGUAGE }
    public record Command(Action action, UUID contextId, UUID gameId, UUID playerId, UUID requestId,
                          UUID instanceId, Long epoch, Long sequence, Long revision, String narratorLanguage) {
        public Command(Action action, UUID contextId, UUID gameId, UUID playerId, UUID requestId,
                       UUID instanceId, Long epoch, Long sequence, Long revision) {
            this(action, contextId, gameId, playerId, requestId, instanceId, epoch, sequence, revision, null);
        }
    }
    public record Member(UUID playerId, boolean consent, boolean available) {}
    public record Proposal(UUID requestId, UUID playerId) {}
    public record Scene(String phase, int round, Instant votingDeadline, Winner winner,
                        Instant nightDeadline, int eliminated, int revived, VoteOutcome voteOutcome, Instant phaseDeadline) {}
    public record Status(UUID contextId, UUID gameId, long revision, UUID activePlayerId, UUID candidateId,
                         boolean transferring, List<Member> members, Proposal proposal, Scene scene, String narratorLanguage) {}
    public record Grant(UUID contextId, UUID gameId, long epoch, long sequence, Instant expiresAt, Instant serverTime) {}
    public record Result(Status status, Grant grant) {}
    private record Ready(UUID instanceId, Instant expiry) {}
    private record Lease(UUID player, UUID instance, UUID contextId, UUID gameId, long epoch,
                         long sequence, Instant expiry) {}

    private final Room room;
    private final Map<UUID, Ready> ready = new HashMap<>();
    private final Map<UUID, Boolean> consent = new HashMap<>();
    private UUID context = UUID.randomUUID();
    private UUID gameId;
    private Proposal proposal;
    private UUID requested;
    private Lease lease;
    private boolean draining;
    private long epoch;
    private long revision;
    private String narratorLanguage = "sr";

    RoomAudio(Room room) {
        this.room = room;
    }

    void changeGame(UUID nextGame) {
        gameId = nextGame;
        context = UUID.randomUUID();
        proposal = null;
        requested = null;
        ready.clear();
        draining = lease != null;
        revision++;
    }

    void remove(UUID member) {
        if (proposal != null && member.equals(proposal.playerId())) proposal = null;
        if (member.equals(requested)) requested = null;
        ready.remove(member);
        consent.remove(member);
        if (lease != null && member.equals(lease.player())) draining = true;
        revision++;
    }

    public Status status() {
        var now = room.audioTime();
        reconcile(now);
        var members = room.getPlayers().stream().filter(this::eligible)
                .map(player -> new Member(player.getId(), consent.containsKey(player.getId()),
                        available(player.getId(), now))).toList();
        return new Status(context, gameId, revision, lease == null ? null : lease.player(),
                candidate(now), draining, members, proposal, scene(), narratorLanguage);
    }

    private Scene scene() {
        var game = room.getGameState();
        if (game == null) return new Scene("WAITING", 0, null, null, null, 0, 0, null, null);
        var phase = game.getPhase();
        var deadline = phase == GamePhase.VOTING ? game.getDayState().getDeadline() : null;
        var result = phase == GamePhase.GAME_OVER ? game.getGameResult() : null;
        var nightDeadline = phase == GamePhase.NIGHT ? game.getParallelNightState().getDeadline() : null;
        var morning = phase == GamePhase.DAY_RESULTS ? game.getNightResult() : null;
        var vote = phase == GamePhase.VOTE_RESULTS ? game.getDayState().getVoteResult() : null;
        var phaseDeadline = switch (phase) {
            case ROLE_REVEAL -> game.getRoleRevealDeadline();
            case NIGHT -> nightDeadline;
            case DAY_RESULTS, DISCUSSION, VOTING, VOTE_RESULTS -> game.getDayState().getDeadline();
            case GAME_OVER -> null;
        };
        return new Scene(phase.name(), game.getRound(), deadline, result == null ? null : result.winner(),
                nightDeadline, morning == null ? 0 : morning.eliminatedPlayerIds().size(),
                morning == null ? 0 : morning.revivedPlayerIds().size(), vote == null ? null : vote.outcome(), phaseDeadline);
    }

    public Result execute(Player actor, Command command) {
        if (command.action() == null || command.contextId() == null) fail(HttpStatus.BAD_REQUEST);
        var now = room.audioTime();
        reconcile(now);
        var id = actor.getId();
        if (command.action() == Action.RELEASE) {
            if (matches(id, command) && Objects.equals(lease.gameId(), command.gameId())) clearLease();
            else if (!context.equals(command.contextId()) || !Objects.equals(gameId, command.gameId()))
                fail(HttpStatus.CONFLICT);
            return new Result(status(), null);
        }
        if (!context.equals(command.contextId()) || !Objects.equals(gameId, command.gameId()))
            fail(HttpStatus.CONFLICT);

        Grant grant = null;
        switch (command.action()) {
            case SET_NARRATOR_LANGUAGE -> {
                if (!actor.isHost()) fail(HttpStatus.FORBIDDEN);
                if (!Objects.equals(command.revision(), revision)) fail(HttpStatus.CONFLICT);
                if (!"sr".equals(command.narratorLanguage()) && !"en".equals(command.narratorLanguage()))
                    fail(HttpStatus.BAD_REQUEST);
                if (!narratorLanguage.equals(command.narratorLanguage())) {
                    narratorLanguage = command.narratorLanguage();
                    revision++;
                }
            }
            case SELECT -> {
                if (!actor.isHost()) fail(HttpStatus.FORBIDDEN);
                if (!Objects.equals(command.revision(), revision)) fail(HttpStatus.CONFLICT);
                var target = room.getPlayers().stream().filter(this::eligible)
                        .filter(player -> player.getId().equals(command.playerId()))
                        .findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST));
                if (target.getId().equals(id) && consent.containsKey(id)) {
                    requested = id;
                    proposal = null;
                } else {
                    proposal = new Proposal(UUID.randomUUID(), target.getId());
                }
                revision++;
            }
            case ACCEPT, DECLINE -> {
                boolean hostOptIn = actor.isHost() && command.requestId() == null && command.action() == Action.ACCEPT;
                if (!hostOptIn && (proposal == null || !proposal.playerId().equals(id)
                        || !proposal.requestId().equals(command.requestId()))) fail(HttpStatus.CONFLICT);
                if (command.action() == Action.ACCEPT) {
                    consent.put(id, true);
                    if (!hostOptIn) requested = id;
                }
                if (proposal != null && proposal.playerId().equals(id)) proposal = null;
                revision++;
            }
            case WITHDRAW -> remove(id);
            case READY -> {
                if (command.instanceId() == null) fail(HttpStatus.BAD_REQUEST);
                var existing = ready.get(id);
                if (existing != null && existing.expiry().isAfter(now)
                        && !existing.instanceId().equals(command.instanceId())) fail(HttpStatus.CONFLICT);
                if (!room.hasFreshPresence(id, now)) fail(HttpStatus.CONFLICT);
                ready.put(id, new Ready(command.instanceId(), now.plusSeconds(5)));
            }
            case UNAVAILABLE -> {
                var existing = ready.get(id);
                if (existing != null && existing.instanceId().equals(command.instanceId())) ready.remove(id);
            }
            case ACQUIRE -> grant = acquire(id, command, now);
            case RELEASE -> throw new IllegalStateException("Handled above");
        }
        return new Result(status(), grant);
    }

    private Grant acquire(UUID id, Command command, Instant now) {
        var device = ready.get(id);
        if (command.instanceId() == null || !available(id, now) || !device.instanceId().equals(command.instanceId()))
            fail(HttpStatus.CONFLICT);
        if (lease == null) {
            if (command.epoch() != null || !id.equals(candidate(now))) fail(HttpStatus.CONFLICT);
            lease = new Lease(id, device.instanceId(), context, gameId, ++epoch, 0, now.plusSeconds(5));
            requested = null;
        } else {
            if (draining || !lease.player().equals(id) || !lease.instance().equals(command.instanceId()))
                fail(HttpStatus.CONFLICT);
            if (command.epoch() != null) {
                if (!matches(id, command) || command.sequence() == null
                        || command.sequence() < lease.sequence() || command.sequence() > lease.sequence() + 1)
                    fail(HttpStatus.CONFLICT);
                if (command.sequence() > lease.sequence())
                    lease = new Lease(id, device.instanceId(), context, gameId, epoch, command.sequence(), now.plusSeconds(5));
            }
        }
        return new Grant(context, gameId, lease.epoch(), lease.sequence(), lease.expiry(), now);
    }

    private boolean matches(UUID id, Command command) {
        return lease != null && lease.player().equals(id) && lease.instance().equals(command.instanceId())
                && lease.contextId().equals(command.contextId()) && Objects.equals(lease.epoch(), command.epoch());
    }

    private void reconcile(Instant now) {
        if (lease == null) return;
        if (!lease.expiry().isAfter(now)) {
            clearLease();
        } else if (!available(lease.player(), now) || !lease.instance().equals(ready.get(lease.player()).instanceId())
                || requested != null && !requested.equals(lease.player()) && available(requested, now)) {
            draining = true;
        }
    }

    private void clearLease() {
        lease = null;
        draining = false;
    }

    private UUID candidate(Instant now) {
        if (requested != null && available(requested, now)) return requested;
        if (lease != null && !draining) return lease.player();
        return room.getPlayers().stream().filter(this::eligible).filter(player -> available(player.getId(), now))
                .sorted(java.util.Comparator.comparing(Player::isHost).reversed())
                .map(Player::getId).findFirst().orElse(null);
    }

    private boolean eligible(Player player) {
        return room.getGameState() == null || room.getGameState().departureStatus(player.getId()) == null;
    }

    private boolean available(UUID id, Instant now) {
        var device = ready.get(id);
        return consent.containsKey(id) && device != null && device.expiry().isAfter(now) && room.hasFreshPresence(id, now);
    }

    private static void fail(HttpStatus status) {
        throw new ResponseStatusException(status);
    }
}
