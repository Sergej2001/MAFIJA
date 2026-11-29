package com.mafija.backend.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.List;
import java.util.UUID;

public record NightResultResponse(

        UUID gameId,
        int round,

        List<EliminatedPlayerResponse> eliminatedPlayers,

        NightPlayerResponse silencedPlayer,

        @JsonInclude(JsonInclude.Include.NON_EMPTY)
        List<NightPlayerResponse> revivedPlayers

) {
}