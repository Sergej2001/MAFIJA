package com.mafija.backend.model;

import java.time.Clock;
import java.time.Instant;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

public class DayState {

    public static final int DAY_RESULTS_DURATION_SECONDS = 15;

    public static final int VOTING_DURATION_SECONDS = 30;

    public static final int VOTE_RESULTS_DURATION_SECONDS = 10;

    private final int round;

    private final Clock clock;

    private GamePhase phase;

    private Instant deadline;

    private final Set<UUID> confirmedPlayers =
            new HashSet<>();

    private final Set<UUID> discussionSkipVotes =
            new HashSet<>();

    private final Map<UUID, DayVote> votes =
            new HashMap<>();

    private final int votingSeconds;

    private VoteResult voteResult;

    public DayState(int round) {

        this(round, Clock.systemUTC());
    }

    public DayState(int round, Clock clock) {
        this(round, clock, VOTING_DURATION_SECONDS);
    }

    DayState(int round, Clock clock, int votingSeconds) {
        this.votingSeconds = votingSeconds;

        if (round < 1) {

            throw new IllegalArgumentException(
                    "Invalid round number"
            );
        }

        this.round = round;

        this.clock = Objects.requireNonNull(clock);

        this.phase = GamePhase.DAY_RESULTS;
        this.deadline = clock.instant().plusSeconds(DAY_RESULTS_DURATION_SECONDS);
    }

    public synchronized int getRound() {

        return round;
    }

    public synchronized GamePhase getPhase() {

        return phase;
    }

    public synchronized Instant getDeadline() {

        return deadline;
    }

    public synchronized boolean isExpired() {

        return deadline != null &&
                !clock.instant().isBefore(deadline);
    }

    public synchronized int getConfirmedPlayerCount() {

        return confirmedPlayers.size();
    }

    public synchronized boolean isPlayerConfirmed(
            UUID playerId
    ) {

        return confirmedPlayers.contains(playerId);
    }

    public synchronized Map<UUID, DayVote> getVotes() {

        return Map.copyOf(votes);
    }

    public synchronized int getVoteCount() {

        return votes.size();
    }

    public synchronized boolean hasPlayerVoted(
            UUID playerId
    ) {

        return votes.containsKey(playerId);
    }

    public synchronized VoteResult getVoteResult() {

        return voteResult;
    }

    public synchronized void confirmResults(
            UUID playerId
    ) {

        ensurePhase(GamePhase.DAY_RESULTS);

        confirmedPlayers.add(
                Objects.requireNonNull(playerId)
        );
    }

    public synchronized boolean areAllPlayersConfirmed(
            Set<UUID> requiredPlayers
    ) {

        return confirmedPlayers.containsAll(
                requiredPlayers
        );
    }

    public synchronized void startDiscussion(
            int durationSeconds
    ) {

        ensurePhase(GamePhase.DAY_RESULTS);

        if (durationSeconds <= 0) {

            throw new IllegalArgumentException(
                    "Discussion duration must be positive"
            );
        }

        discussionSkipVotes.clear();

        phase = GamePhase.DISCUSSION;

        deadline = clock.instant()
                .plusSeconds(durationSeconds);
    }

    public synchronized void setDiscussionSkipVote(
            UUID playerId,
            boolean skip
    ) {

        ensurePhase(GamePhase.DISCUSSION);

        if (isExpired()) {

            throw new IllegalStateException(
                    "Discussion time has expired"
            );
        }

        Objects.requireNonNull(playerId);

        if (skip) {

            discussionSkipVotes.add(playerId);

        } else {

            discussionSkipVotes.remove(playerId);
        }
    }

    public synchronized boolean hasPlayerVotedToSkipDiscussion(
            UUID playerId
    ) {

        return discussionSkipVotes.contains(playerId);
    }

    public synchronized int getDiscussionSkipVoteCount(
            Set<UUID> eligiblePlayers
    ) {

        return (int) discussionSkipVotes.stream()
                .filter(eligiblePlayers::contains)
                .count();
    }

    public synchronized int getRequiredDiscussionSkipVotes(
            Set<UUID> eligiblePlayers
    ) {

        return eligiblePlayers.size() / 2 + 1;
    }

    public synchronized boolean hasDiscussionSkipMajority(
            Set<UUID> eligiblePlayers
    ) {

        return !eligiblePlayers.isEmpty()
                && getDiscussionSkipVoteCount(eligiblePlayers)
                >= getRequiredDiscussionSkipVotes(eligiblePlayers);
    }

    public synchronized void startVoting() {

        ensurePhase(GamePhase.DISCUSSION);

        phase = GamePhase.VOTING;

        discussionSkipVotes.clear();

        votes.clear();

        deadline = clock.instant().plusSeconds(votingSeconds);
    }

    public synchronized void submitVote(
            UUID voterId,
            DayVote vote
    ) {

        ensurePhase(GamePhase.VOTING);

        if (isExpired()) {

            throw new IllegalStateException(
                    "Voting time has expired"
            );
        }

        Objects.requireNonNull(voterId);

        Objects.requireNonNull(vote);

        if (votes.containsKey(voterId)) {

            throw new IllegalStateException(
                    "Player has already voted"
            );
        }

        if (!vote.skip() &&
                voterId.equals(vote.targetId())) {

            throw new IllegalArgumentException(
                    "Players cannot vote for themselves"
            );
        }

        votes.put(voterId, vote);
    }

    public synchronized boolean haveAllPlayersVoted(
            Set<UUID> eligibleVoters
    ) {

        return votes.keySet()
                .containsAll(eligibleVoters);
    }

    public synchronized void completeVoting(
            VoteResult result
    ) {

        ensurePhase(GamePhase.VOTING);

        Objects.requireNonNull(result);

        if (result.round() != round) {

            throw new IllegalArgumentException(
                    "Invalid voting round"
            );
        }

        voteResult = result;

        phase = GamePhase.VOTE_RESULTS;

        deadline = clock.instant()
                .plusSeconds(
                        VOTE_RESULTS_DURATION_SECONDS
                );
    }

    private void ensurePhase(
            GamePhase expectedPhase
    ) {

        if (phase != expectedPhase) {

            throw new IllegalStateException(
                    "Action is not available in current phase"
            );
        }
    }
}