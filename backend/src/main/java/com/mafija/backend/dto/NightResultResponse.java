package com.mafija.backend.dto;

import java.util.List;
import java.util.UUID;

public record NightResultResponse(

        UUID gameId,
        int round,

        List<NightPlayerResponse> eliminatedPlayers,

        NightPlayerResponse silencedPlayer

) {
}