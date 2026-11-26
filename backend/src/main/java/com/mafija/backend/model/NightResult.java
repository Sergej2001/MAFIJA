package com.mafija.backend.model;

import java.util.List;
import java.util.UUID;

public record NightResult(
        int round,
        List<UUID> eliminatedPlayerIds,
        UUID silencedPlayerId
) {

    public NightResult {
        eliminatedPlayerIds =
                List.copyOf(eliminatedPlayerIds);
    }
}