package com.mafija.backend.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.mafija.backend.model.ParallelNightActionType;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public record ParallelNightResponse(

        UUID gameId,

        int round,

        boolean alive,

        boolean canAct,

        Instant deadline,

        Instant serverTime,

        int mafiaVotingRound,

        List<ActionResponse> actions,

        Map<UUID, UUID> mafiaVotes

) {

    public ParallelNightResponse {

        actions = List.copyOf(actions);

        mafiaVotes = Map.copyOf(mafiaVotes);
    }

    public record ActionResponse(

            ParallelNightActionType actionType,

            List<NightPlayerResponse> availableTargets,

            boolean optional,

            UUID selectedTargetId,

            @JsonInclude(JsonInclude.Include.NON_NULL)
            List<UUID> selectedTargetIds,

            @JsonInclude(JsonInclude.Include.NON_NULL)
            Boolean locked

    ) {

        public ActionResponse {

            availableTargets =
                    List.copyOf(availableTargets);
        }
    }
}