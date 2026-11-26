package com.mafija.backend.dto;

import com.mafija.backend.model.NightActionType;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public record NightActionResponse(

        int round,

        boolean alive,

        boolean canAct,

        NightActionType actionType,

        Instant deadline,

        Instant serverTime,

        int mafiaVotingRound,

        List<NightPlayerResponse> availableTargets,

        UUID selectedTargetId,

        Map<UUID, Integer> mafiaVoteCounts

) {
}