package com.mafija.backend.dto;

import com.mafija.backend.model.Winner;

import java.util.List;

public record GameResultResponse(

        Winner winner,

        int round,

        List<NightPlayerResponse> winners

) {
}