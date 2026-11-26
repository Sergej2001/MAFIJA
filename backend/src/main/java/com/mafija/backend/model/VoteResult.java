package com.mafija.backend.model;

import java.util.Map;
import java.util.Objects;
import java.util.UUID;

public record VoteResult(

        int round,

        VoteOutcome outcome,

        UUID eliminatedPlayerId,

        Map<UUID, Integer> voteCounts,

        int skipVotes,

        int totalVoters,

        int submittedVotes

) {

    public VoteResult {

        if (round < 1) {

            throw new IllegalArgumentException(
                    "Invalid round number"
            );
        }

        Objects.requireNonNull(outcome);

        voteCounts = Map.copyOf(voteCounts);

        if (outcome == VoteOutcome.ELIMINATED &&
                eliminatedPlayerId == null) {

            throw new IllegalArgumentException(
                    "Eliminated player is required"
            );
        }

        if (outcome != VoteOutcome.ELIMINATED &&
                eliminatedPlayerId != null) {

            throw new IllegalArgumentException(
                    "Unexpected eliminated player"
            );
        }

        if (skipVotes < 0 ||
                totalVoters < 0 ||
                submittedVotes < 0 ||
                submittedVotes > totalVoters) {

            throw new IllegalArgumentException(
                    "Invalid vote counts"
            );
        }
    }
}