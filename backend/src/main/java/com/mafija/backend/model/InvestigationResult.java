package com.mafija.backend.model;

import java.util.UUID;

public record InvestigationResult(
        int round,
        UUID detectiveId,
        UUID targetId,
        boolean mafia
) {
}