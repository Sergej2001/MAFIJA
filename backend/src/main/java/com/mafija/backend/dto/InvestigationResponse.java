package com.mafija.backend.dto;

import java.util.UUID;

public record InvestigationResponse(

        int round,

        UUID targetId,

        String targetNickname,

        boolean mafia

) {
}