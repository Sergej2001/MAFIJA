package com.mafija.backend.model;

import java.time.Instant;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

public class NightState {

    public static final int ACTION_DURATION_SECONDS = 30;

    private final int round;

    private NightStage stage;

    private Instant deadline;

    private int mafiaVotingRound;

    private final Map<UUID, UUID> mafiaVotes;

    private final Set<UUID> mafiaCandidates;

    private UUID mafiaTarget;

    private UUID silencedPlayer;

    private UUID healedPlayer;

    private UUID investigatedPlayer;

    private UUID protectedPlayer;

    public NightState(int round) {

        if (round < 1) {
            throw new IllegalArgumentException(
                    "Invalid round number"
            );
        }

        this.round = round;

        this.stage = NightStage.MAFIA;

        this.deadline = Instant.now()
                .plusSeconds(ACTION_DURATION_SECONDS);

        this.mafiaVotingRound = 1;

        this.mafiaVotes = new HashMap<>();

        this.mafiaCandidates = new HashSet<>();
    }

    public synchronized int getRound() {
        return round;
    }

    public synchronized NightStage getStage() {
        return stage;
    }

    public synchronized Instant getDeadline() {
        return deadline;
    }

    public synchronized boolean isExpired() {

        return !Instant.now().isBefore(deadline);
    }

    public synchronized int getMafiaVotingRound() {

        return mafiaVotingRound;
    }

    public synchronized Map<UUID, UUID> getMafiaVotes() {

        return Map.copyOf(mafiaVotes);
    }

    public synchronized Set<UUID> getMafiaCandidates() {

        return Set.copyOf(mafiaCandidates);
    }

    public synchronized UUID getMafiaTarget() {

        return mafiaTarget;
    }

    public synchronized UUID getSilencedPlayer() {

        return silencedPlayer;
    }

    public synchronized UUID getHealedPlayer() {

        return healedPlayer;
    }

    public synchronized UUID getInvestigatedPlayer() {

        return investigatedPlayer;
    }

    public synchronized UUID getProtectedPlayer() {

        return protectedPlayer;
    }

    public synchronized void submitMafiaVote(
            UUID playerId,
            UUID targetId
    ) {

        ensureStage(NightStage.MAFIA);

        ensureNotExpired();

        Objects.requireNonNull(playerId);
        Objects.requireNonNull(targetId);

        if (!mafiaCandidates.isEmpty() &&
                !mafiaCandidates.contains(targetId)) {

            throw new IllegalArgumentException(
                    "Target is not available in this voting round"
            );
        }

        mafiaVotes.put(playerId, targetId);
    }

    public synchronized boolean resolveMafiaVoting(
            Set<UUID> eligibleVoters
    ) {

        ensureStage(NightStage.MAFIA);

        Map<UUID, Integer> voteCounts =
                new HashMap<>();

        mafiaVotes.forEach((voter, target) -> {

            if (eligibleVoters.contains(voter)) {

                voteCounts.merge(
                        target,
                        1,
                        Integer::sum
                );
            }
        });

        if (voteCounts.isEmpty()) {

            mafiaTarget = null;

            advanceStage();

            return true;
        }

        int maxVotes = voteCounts.values()
                .stream()
                .mapToInt(Integer::intValue)
                .max()
                .orElse(0);

        Set<UUID> winners = new HashSet<>();

        voteCounts.forEach((target, count) -> {

            if (count == maxVotes) {

                winners.add(target);
            }
        });

        if (winners.size() == 1) {

            mafiaTarget = winners.iterator().next();

            advanceStage();

            return true;
        }

        // A tie requires another voting round.
        mafiaVotingRound++;

        mafiaVotes.clear();

        mafiaCandidates.clear();

        mafiaCandidates.addAll(winners);

        resetDeadline();

        return false;
    }

    public synchronized void submitSilence(
            UUID targetId
    ) {

        ensureStage(NightStage.SILENCER);

        ensureNotExpired();

        silencedPlayer = Objects.requireNonNull(targetId);

        advanceStage();
    }

    public synchronized void submitHeal(
            UUID targetId
    ) {

        ensureStage(NightStage.DOCTOR);

        ensureNotExpired();

        healedPlayer = Objects.requireNonNull(targetId);

        advanceStage();
    }

    public synchronized void submitInvestigation(
            UUID targetId
    ) {

        ensureStage(NightStage.DETECTIVE);

        ensureNotExpired();

        investigatedPlayer =
                Objects.requireNonNull(targetId);

        advanceStage();
    }

    public synchronized void submitProtection(
            UUID targetId
    ) {

        ensureStage(NightStage.BODYGUARD);

        ensureNotExpired();

        protectedPlayer =
                Objects.requireNonNull(targetId);

        advanceStage();
    }

    public synchronized void advanceStage() {

        if (stage == NightStage.COMPLETED) {
            return;
        }

        stage = stage.next();

        resetDeadline();
    }

    private void resetDeadline() {

        deadline = Instant.now()
                .plusSeconds(ACTION_DURATION_SECONDS);
    }

    private void ensureStage(
            NightStage expectedStage
    ) {

        if (stage != expectedStage) {

            throw new IllegalStateException(
                    "Action is not available in current stage"
            );
        }
    }

    private void ensureNotExpired() {

        if (isExpired()) {

            throw new IllegalStateException(
                    "Action time has expired"
            );
        }
    }
}