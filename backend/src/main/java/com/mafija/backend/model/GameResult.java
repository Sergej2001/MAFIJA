package com.mafija.backend.model;

import java.util.List;
import java.util.Objects;
import java.util.UUID;

public record GameResult(

        Winner winner,

        int round,

        List<UUID> winnerPlayerIds

) {

    public GameResult {

        Objects.requireNonNull(winner);

        if (round < 1) {

            throw new IllegalArgumentException(
                    "Invalid round number"
            );
        }

        winnerPlayerIds =
                List.copyOf(winnerPlayerIds);
    }
}