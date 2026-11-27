package com.mafija.backend.dto;

import com.mafija.backend.model.ParallelNightActionType;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record ParallelNightActionRequest(

        @NotNull
        UUID gameId,
        @NotNull
        ParallelNightActionType actionType,

        UUID targetId,

        @NotNull
        @Min(1)
        Integer round,

        @NotNull
        @Min(1)
        Integer mafiaVotingRound,

        UUID secondTargetId

) {
    @AssertTrue
    public boolean isTargetPresentOrSheriffSkip() {
        return targetId != null || ((actionType == ParallelNightActionType.SHERIFF_ATTACK || actionType == ParallelNightActionType.REVIVE)
                && secondTargetId == null);
    }

    public ParallelNightActionRequest(
            UUID gameId,
            ParallelNightActionType actionType,
            UUID targetId,
            Integer round,
            Integer mafiaVotingRound
    ) {
        this(gameId, actionType, targetId, round, mafiaVotingRound, null);
    }
}