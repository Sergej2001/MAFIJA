package com.mafija.backend.dto;

import com.mafija.backend.model.Winner;

import java.util.List;
import java.util.UUID;

public record GameResultResponse(

        UUID gameId,
        Winner winner,

        int round,

        List<NightPlayerResponse> winners

) {
}