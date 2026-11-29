package com.mafija.backend.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.mafija.backend.model.GamePhase;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record DayActionResponse(

        int round,

        GamePhase phase,

        boolean alive,

        boolean silenced,

        Instant deadline,

        Instant serverTime,

        int confirmedPlayerCount,

        int requiredConfirmationCount,

        boolean confirmed,

        boolean canConfirm,

        int votedPlayerCount,

        int eligibleVoterCount,

        boolean voted,

        boolean canVote,

        List<NightPlayerResponse> availableTargets,

        UUID selectedTargetId,

        boolean skipped,

        UUID gameId,

        int discussionSkipVoteCount,

        int requiredDiscussionSkipVotes,

        boolean votedToSkipDiscussion,

        boolean canVoteToSkipDiscussion,

        @JsonInclude(JsonInclude.Include.NON_NULL)
        Boolean nightAbilityBlocked,

        @JsonInclude(JsonInclude.Include.NON_NULL)
        Boolean shieldSpentTonight,

        @JsonInclude(JsonInclude.Include.NON_NULL)
        Boolean executionerBecameJester,

        @JsonInclude(JsonInclude.Include.NON_NULL)
        Boolean allowDiscussionSkip,

        @JsonInclude(JsonInclude.Include.NON_NULL)
        Boolean allowEliminationSkip

) {
}