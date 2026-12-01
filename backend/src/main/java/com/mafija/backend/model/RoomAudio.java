package com.mafija.backend.model;

import com.fasterxml.jackson.annotation.JsonInclude;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

/** All operations run under the owning room's lock. */
public final class RoomAudio {
    public enum Action { SELECT, ACCEPT, DECLINE, CANCEL_PROPOSAL, WITHDRAW, READY, UNAVAILABLE, ACQUIRE, RELEASE, SET_NARRATOR_LANGUAGE, SELECT_TV, SET_CINEMA_MIX }
    public record Command(Action action, UUID contextId, UUID gameId, UUID playerId, UUID requestId,
                          UUID instanceId, Long epoch, Long sequence, Long revision, String narratorLanguage, Long readinessSequence, Mix mix) {
        public Command(Action action, UUID contextId, UUID gameId, UUID playerId, UUID requestId, UUID instanceId,
                       Long epoch, Long sequence, Long revision, String narratorLanguage, Long readinessSequence) {
            this(action, contextId, gameId, playerId, requestId, instanceId, epoch, sequence, revision, narratorLanguage, readinessSequence, null);
        }
        public Command(Action action, UUID contextId, UUID gameId, UUID playerId, UUID requestId,
                       UUID instanceId, Long epoch, Long sequence, Long revision) {
            this(action, contextId, gameId, playerId, requestId, instanceId, epoch, sequence, revision, null, null);
        }
        public Command(Action action, UUID contextId, UUID gameId, UUID playerId, UUID requestId,
                       UUID instanceId, Long epoch, Long sequence, Long revision, String narratorLanguage) {
            this(action, contextId, gameId, playerId, requestId, instanceId, epoch, sequence, revision, narratorLanguage, null);
        }
    }
    public record Mix(Integer master, Integer music, Integer ambience, Integer effects, Integer narrator) {
        private static final Mix DEFAULT = new Mix(100, 40, 35, 70, 100);

        boolean valid() {
            return java.util.stream.Stream.of(master, music, ambience, effects, narrator)
                    .allMatch(value -> value != null && value >= 0 && value <= 100);
        }
    }
    public record Cinema(UUID deviceId, boolean ready, Mix mix) {}
    public record TvStatus(UUID generation, UUID contextId, UUID gameId, long revision, boolean active, boolean candidate,
                           boolean draining, UUID proposalId, String narratorLanguage, Mix mix) {}
    public record TvResult(TvStatus status, Grant grant) {}

    public record Member(UUID playerId, boolean consent, boolean available) {}
    public record Proposal(UUID requestId, UUID playerId) {}
    public record Scene(String phase, int round, Instant votingDeadline, Winner winner,
                        Instant nightDeadline, int eliminated, int revived, VoteOutcome voteOutcome, Instant phaseDeadline) {}
    public record Status(UUID contextId, UUID gameId, long revision, UUID activePlayerId, UUID candidateId,
                         boolean transferring, List<Member> members, Proposal proposal, Scene scene, String narratorLanguage,
                         @JsonInclude(JsonInclude.Include.NON_NULL) Cinema cinema) {}
    public record Grant(UUID contextId, UUID gameId, long epoch, long sequence, Instant expiresAt, Instant serverTime) {}
    public record Result(Status status, Grant grant) {}
    private record Ready(UUID instanceId, long sequence, Action action, Instant expiry) {
        boolean fresh(Instant now) { return expiry != null && expiry.isAfter(now); }
    }
    private record Lease(UUID player, UUID instance, UUID contextId, UUID gameId, long epoch,
                         long sequence, Instant expiry) {}

    private final Room room;
    private final Map<UUID, Ready> ready = new HashMap<>();
    private final Map<UUID, Set<UUID>> retiredInstances = new HashMap<>();
    private final Map<UUID, Boolean> consent = new HashMap<>();
    private UUID context = UUID.randomUUID();
    private UUID gameId;
    private Proposal proposal;
    private UUID requested;
    private Instant requestedTvUntil;
    private UUID carriedTvInstance;
    private Lease lease;
    private boolean draining;
    private long epoch;
    private long revision;
    private String narratorLanguage = "sr";
    private Mix mix = Mix.DEFAULT;

    RoomAudio(Room room) {
        this.room = room;
    }

    void changeGame(UUID nextGame) {
        gameId = nextGame;
        context = UUID.randomUUID();
        proposal = null;
        var tv = room.cinema().audioDevice(room.audioTime());
        requested = lease != null && !draining && lease.player().equals(tv) ? tv : null;
        requestedTvUntil = requested == null ? null : room.audioTime().plusSeconds(7);
        carriedTvInstance = requested == null ? null : lease.instance();
        ready.clear();
        retiredInstances.clear();
        draining = lease != null;
        revision++;
    }

    void remove(UUID member) {
        withdraw(member);
        ready.remove(member);
        retiredInstances.remove(member);
    }

    private void withdraw(UUID member) {
        if (proposal != null && member.equals(proposal.playerId())) proposal = null;
        if (member.equals(requested)) requested = null;
        ready.computeIfPresent(member, (id, device) -> new Ready(device.instanceId(), device.sequence(), device.action(), null));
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
        var tv = room.cinema().audioDevice(now);
        var cinema = room.cinema().enabled() ? new Cinema(tv, tv != null && available(tv, now), mix) : null;
        return new Status(context, gameId, revision, lease == null ? null : lease.player(),
                candidate(now), draining, members, proposal, scene(), narratorLanguage, cinema);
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
            case SET_CINEMA_MIX -> {
                requireCinemaHost(actor, command);
                if (command.mix() == null || !command.mix().valid()) fail(HttpStatus.BAD_REQUEST);
                if (!mix.equals(command.mix())) { mix = command.mix(); revision++; }
            }
            case SELECT_TV -> {
                requireCinemaHost(actor, command);
                var tv = room.cinema().audioDevice(now);
                if (tv == null || !tv.equals(command.playerId()) || !available(tv, now)) fail(HttpStatus.CONFLICT);
                proposal = new Proposal(UUID.randomUUID(), tv);
                revision++;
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
            case CANCEL_PROPOSAL -> {
                if (!actor.isHost()) fail(HttpStatus.FORBIDDEN);
                if (!Objects.equals(command.revision(), revision) || proposal == null
                        || !proposal.requestId().equals(command.requestId())) fail(HttpStatus.CONFLICT);
                proposal = null;
                revision++;
            }
            case ACCEPT, DECLINE -> {
                boolean hostOptIn = actor.isHost() && command.requestId() == null && command.action() == Action.ACCEPT;
                if (!hostOptIn && (!Objects.equals(command.revision(), revision) || proposal == null
                        || !proposal.playerId().equals(id) || !proposal.requestId().equals(command.requestId())))
                    fail(HttpStatus.CONFLICT);
                if (command.action() == Action.ACCEPT) {
                    consent.put(id, true);
                    if (!hostOptIn) requested = id;
                }
                if (proposal != null && proposal.playerId().equals(id)) proposal = null;
                revision++;
            }
            case WITHDRAW -> withdraw(id);
            case READY, UNAVAILABLE -> updateReadiness(id, command, now);
            case ACQUIRE -> grant = acquire(id, command, now);
            case RELEASE -> throw new IllegalStateException("Handled above");
        }
        return new Result(status(), grant);
    }

    private void requireCinemaHost(Player actor, Command command) {
        if (!actor.isHost()) fail(HttpStatus.FORBIDDEN);
        if (!room.cinema().enabled() || !Objects.equals(command.revision(), revision)) fail(HttpStatus.CONFLICT);
    }

    public TvResult tv(UUID id, Command command) {
        var now = room.audioTime();
        if (id == null || !id.equals(room.cinema().audioDevice(now))) fail(HttpStatus.UNAUTHORIZED);
        reconcile(now);
        Grant grant = null;
        if (command != null) {
            if (command.action() == null) fail(HttpStatus.BAD_REQUEST);
            if (!context.equals(command.contextId()) || !Objects.equals(gameId, command.gameId())) fail(HttpStatus.CONFLICT);
            switch (command.action()) {
                case READY, UNAVAILABLE -> updateReadiness(id, command, now);
                case ACCEPT -> {
                    if (!Objects.equals(command.revision(), revision) || proposal == null
                            || !id.equals(proposal.playerId()) || !proposal.requestId().equals(command.requestId())
                            || !available(id, now) || !ready.get(id).instanceId().equals(command.instanceId()))
                        fail(HttpStatus.CONFLICT);
                    requested = id;
                    requestedTvUntil = now.plusSeconds(7);
                    carriedTvInstance = null;
                    proposal = null;
                    revision++;
                }
                case ACQUIRE -> grant = acquire(id, command, now);
                // The TV keeps its server fence until expiry. Browser stop cannot attest to output buffers.
                default -> fail(HttpStatus.FORBIDDEN);
            }
        }
        reconcile(now);
        return new TvResult(new TvStatus(id, context, gameId, revision, lease != null && id.equals(lease.player()),
                id.equals(candidate(now)), draining,
                proposal != null && id.equals(proposal.playerId()) ? proposal.requestId() : null,
                narratorLanguage, mix), grant);
    }

    private void updateReadiness(UUID id, Command command, Instant now) {
        var instance = command.instanceId();
        var sequence = command.readinessSequence();
        if (instance == null || sequence == null || sequence < 1) fail(HttpStatus.BAD_REQUEST);
        var existing = ready.get(id);
        boolean newInstance = existing == null || !existing.instanceId().equals(instance);
        if (newInstance) {
            // Revision fences first commands that were sent before a newer instance registered.
            if (!Objects.equals(command.revision(), revision)
                    || retiredInstances.getOrDefault(id, Set.of()).contains(instance)
                    || (existing != null && existing.fresh(now))) fail(HttpStatus.CONFLICT);
        } else {
            if (sequence < existing.sequence() || (sequence == existing.sequence() && command.action() != existing.action()))
                fail(HttpStatus.CONFLICT);
            if (sequence == existing.sequence()) return;
        }
        boolean available = command.action() == Action.READY;
        if (available && !hasPresence(id, now)) fail(HttpStatus.CONFLICT);
        if (newInstance) {
            if (existing != null) retiredInstances.computeIfAbsent(id, key -> new HashSet<>()).add(existing.instanceId());
            revision++;
        }
        // Keep the high-water mark after expiry or UNAVAILABLE within the same context.
        ready.put(id, new Ready(instance, sequence, command.action(), available ? now.plusSeconds(5) : null));
        if (id.equals(room.cinema().audioDevice(now))
                && (!available || carriedTvInstance != null && !carriedTvInstance.equals(instance))) {
            if (id.equals(requested)) {
                requested = null;
                carriedTvInstance = null;
            }
            if (proposal != null && id.equals(proposal.playerId())) proposal = null;
            revision++;
        }
    }

    private Grant acquire(UUID id, Command command, Instant now) {
        var device = ready.get(id);
        if (command.instanceId() == null || !available(id, now) || !device.instanceId().equals(command.instanceId()))
            fail(HttpStatus.CONFLICT);
        if (lease == null) {
            if (command.epoch() != null || !id.equals(candidate(now))) fail(HttpStatus.CONFLICT);
            lease = new Lease(id, device.instanceId(), context, gameId, ++epoch, 0, now.plusSeconds(5));
            requested = null;
            requestedTvUntil = null;
            carriedTvInstance = null;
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
        var tv = room.cinema().audioDevice(now);
        if (tv != null) {
            if (tv.equals(requested) && (requestedTvUntil == null || !requestedTvUntil.isAfter(now)
                    || ready.containsKey(tv) && !available(tv, now))) {
                requested = null;
                requestedTvUntil = null;
                carriedTvInstance = null;
                revision++;
            }
            if (proposal != null && tv.equals(proposal.playerId()) && !available(tv, now)) {
                proposal = null;
                revision++;
            }
        }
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
        return (consent.containsKey(id) || id.equals(room.cinema().audioDevice(now)))
                && device != null && device.fresh(now) && hasPresence(id, now);
    }

    private boolean hasPresence(UUID id, Instant now) {
        return id.equals(room.cinema().audioDevice(now)) || room.hasFreshPresence(id, now);
    }

    private static void fail(HttpStatus status) {
        throw new ResponseStatusException(status);
    }
}
