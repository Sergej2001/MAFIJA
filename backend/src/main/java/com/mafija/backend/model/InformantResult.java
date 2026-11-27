package com.mafija.backend.model;

import java.util.UUID;

public record InformantResult(
        int round,
        UUID ownerId,
        UUID targetId,
        String targetNickname,
        Role role
) {}
