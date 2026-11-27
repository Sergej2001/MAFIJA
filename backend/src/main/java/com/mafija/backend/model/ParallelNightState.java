package com.mafija.backend.model;

import java.time.Clock;
import java.time.Instant;

import java.util.EnumMap;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

public class ParallelNightState {

    public static final int DURATION_SECONDS = 30;

    private final int round;

    private final Clock clock;

    private final boolean lockNonMafiaActionsDuringRunoff;

    private ParallelNightStatus status;

    private Instant deadline;

    private int mafiaVotingRound;

    private final Map<
            UUID,
            Map<ParallelNightActionType, UUID>
    > actions = new HashMap<>();

    private Set<UUID> mafiaCandidates =
            new HashSet<>();

    private UUID mafiaTarget;

    public ParallelNightState(int round) {

        this(round, Clock.systemUTC());
    }

    public ParallelNightState(
            int round,
            Clock clock
    ) {
        this(round, clock, false);
    }

    ParallelNightState(int round, Clock clock, boolean lockNonMafiaActionsDuringRunoff) {

        if (round < 1) {

            throw new IllegalArgumentException(
                    "Invalid round number"
            );
        }

        this.round = round;

        this.clock = Objects.requireNonNull(clock);
        this.lockNonMafiaActionsDuringRunoff = lockNonMafiaActionsDuringRunoff;

        this.status =
                ParallelNightStatus.ACTIVE;

        this.mafiaVotingRound = 1;

        this.deadline = clock.instant()
                .plusSeconds(DURATION_SECONDS);
    }

    public synchronized int getRound() {

        return round;
    }

    public synchronized ParallelNightStatus
    getStatus() {

        return status;
    }

    public synchronized Instant getDeadline() {

        return deadline;
    }

    public synchronized int getMafiaVotingRound() {

        return mafiaVotingRound;
    }

    public synchronized UUID getMafiaTarget() {

        return mafiaTarget;
    }

    public synchronized boolean isCompleted() {

        return status ==
                ParallelNightStatus.COMPLETED;
    }

    public synchronized boolean isExpired() {

        return !clock.instant()
                .isBefore(deadline);
    }

    public synchronized Set<UUID>
    getMafiaCandidates() {

        return Set.copyOf(
                mafiaCandidates
        );
    }

    public synchronized boolean isMafiaRunoff() {

        return mafiaVotingRound > 1;
    }

    public synchronized boolean isActionLocked(ParallelNightActionType action) {
        return lockNonMafiaActionsDuringRunoff && isMafiaRunoff() && action != ParallelNightActionType.MAFIA_KILL;
    }

    public synchronized void submitAction(

            UUID actorId,

            ParallelNightActionType actionType,

            UUID targetId,

            int actionRound,

            int actionVotingRound

    ) {

        ensureActive();

        Objects.requireNonNull(actorId);

        Objects.requireNonNull(actionType);

        Objects.requireNonNull(targetId);

        if (isExpired()) {

            throw new IllegalStateException(
                    "Night action time has expired"
            );
        }

        if (actionRound != round) {

            throw new IllegalStateException(
                    "Invalid game round"
            );
        }

        if (actionVotingRound != mafiaVotingRound) {

            throw new IllegalStateException(
                    "Invalid night voting round"
            );
        }

        if (isActionLocked(actionType)) {
            throw new IllegalStateException("Action is locked during the mafia runoff");
        }

        if (
                actionType ==
                        ParallelNightActionType.MAFIA_KILL

                && isMafiaRunoff()

                && !mafiaCandidates.contains(
                        targetId
                )
        ) {

            throw new IllegalArgumentException(
                    "Target is not available in the runoff"
            );
        }

        Map<ParallelNightActionType, UUID>
                playerActions = actions.computeIfAbsent(

                        actorId,

                        ignored -> new EnumMap<>(
                                ParallelNightActionType.class
                        )
                );

        playerActions.put(
                actionType,
                targetId
        );
    }

    public synchronized UUID getSelectedTarget(

            UUID actorId,

            ParallelNightActionType actionType

    ) {

        Map<ParallelNightActionType, UUID>
                playerActions = actions.get(
                        actorId
                );

        if (playerActions == null) {

            return null;
        }

        return playerActions.get(
                actionType
        );
    }

    public synchronized
    Map<ParallelNightActionType, UUID>
    getPlayerActions(UUID actorId) {

        Map<ParallelNightActionType, UUID>
                playerActions = actions.get(
                        actorId
                );

        if (playerActions == null) {

            return Map.of();
        }

        return Map.copyOf(
                playerActions
        );
    }

    public synchronized Map<UUID, UUID>
    getActionsByType(
            ParallelNightActionType actionType
    ) {

        Map<UUID, UUID> result =
                new HashMap<>();

        for (
                Map.Entry<
                        UUID,
                        Map<ParallelNightActionType, UUID>
                > entry : actions.entrySet()
        ) {

            UUID target = entry
                    .getValue()
                    .get(actionType);

            if (target != null) {

                result.put(
                        entry.getKey(),
                        target
                );
            }
        }

        return Map.copyOf(result);
    }

    public synchronized Map<UUID, Integer>
    getMafiaVoteCounts(
            Set<UUID> eligibleMafia
    ) {

        Map<UUID, Integer> counts =
                new HashMap<>();

        Map<UUID, UUID> mafiaVotes =
                getActionsByType(
                        ParallelNightActionType.MAFIA_KILL
                );

        for (
                Map.Entry<UUID, UUID> vote :
                mafiaVotes.entrySet()
        ) {

            if (
                    !eligibleMafia.contains(
                            vote.getKey()
                    )
            ) {

                continue;
            }

            if (
                    isMafiaRunoff()

                    && !mafiaCandidates.contains(
                            vote.getValue()
                    )
            ) {

                continue;
            }

            counts.merge(
                    vote.getValue(),
                    1,
                    Integer::sum
            );
        }

        return Map.copyOf(counts);
    }

    public synchronized boolean resolveDeadline(

            Set<UUID> eligibleMafia,

            Set<UUID> eligibleTargets

    ) {

        if (isCompleted() || !isExpired()) {

            return false;
        }

        Objects.requireNonNull(eligibleMafia);

        Objects.requireNonNull(eligibleTargets);

        Map<UUID, Integer> validVotes =
                new HashMap<>(
                        getMafiaVoteCounts(
                                eligibleMafia
                        )
                );

        validVotes.keySet().retainAll(
                eligibleTargets
        );

        if (validVotes.isEmpty()) {

            mafiaTarget = null;

            completeNight();

            return true;
        }

        int maxVotes = validVotes
                .values()
                .stream()
                .mapToInt(Integer::intValue)
                .max()
                .orElse(0);

        Set<UUID> topCandidates =
                new HashSet<>();

        for (
                Map.Entry<UUID, Integer> entry :
                validVotes.entrySet()
        ) {

            if (entry.getValue() == maxVotes) {

                topCandidates.add(
                        entry.getKey()
                );
            }
        }

        if (topCandidates.size() == 1) {

            mafiaTarget = topCandidates
                    .iterator()
                    .next();

            completeNight();

            return true;
        }

        startMafiaRunoff(
                topCandidates
        );

        return true;
    }

    private void startMafiaRunoff(
            Set<UUID> candidates
    ) {

        mafiaVotingRound++;

        mafiaCandidates =
                new HashSet<>(candidates);

        for (
                Map<ParallelNightActionType, UUID>
                        playerActions : actions.values()
        ) {

            playerActions.remove(
                    ParallelNightActionType.MAFIA_KILL
            );
        }

        deadline = clock.instant()
                .plusSeconds(
                        DURATION_SECONDS
                );
    }

    private void completeNight() {

        status =
                ParallelNightStatus.COMPLETED;
    }

    private void ensureActive() {

        if (isCompleted()) {

            throw new IllegalStateException(
                    "Night is already completed"
            );
        }
    }
}