package com.mafija.backend.dto;

import com.mafija.backend.model.VoteOutcome;

import java.util.List;
import java.util.UUID;

public record VoteResultResponse(

        UUID gameId,
        int round,

        VoteOutcome outcome,

        EliminatedPlayerResponse eliminatedPlayer,

        List<CandidateResult> candidates,

        int skipVotes,

        int totalVoters,

        int submittedVotes

) {

    public record CandidateResult(

            UUID playerId,

            String nickname,

            int votes

    ) {
    }
}