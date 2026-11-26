package com.mafija.backend.dto;

import java.util.List;

public record NightResultResponse(

        int round,

        List<NightPlayerResponse> eliminatedPlayers,

        NightPlayerResponse silencedPlayer

) {
}