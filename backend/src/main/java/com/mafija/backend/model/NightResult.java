package com.mafija.backend.model;

import java.util.List;
import java.util.UUID;

public record NightResult(
        int round,
        List<UUID> eliminatedPlayerIds,
        UUID silencedPlayerId,
        List<UUID> revivedPlayerIds
) {

    public NightResult(int round, List<UUID> eliminatedPlayerIds, UUID silencedPlayerId) {
        this(round, eliminatedPlayerIds, silencedPlayerId, List.of());
    }

    public NightResult {
        revivedPlayerIds = List.copyOf(revivedPlayerIds);
        eliminatedPlayerIds =
                List.copyOf(eliminatedPlayerIds);
    }
}