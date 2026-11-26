package com.mafija.backend.model;

import java.util.UUID;

public record DayVote(

        UUID targetId,

        boolean skip

) {

    public DayVote {

        if (skip && targetId != null) {

            throw new IllegalArgumentException(
                    "Skipped vote cannot have a target"
            );
        }

        if (!skip && targetId == null) {

            throw new IllegalArgumentException(
                    "Vote target is required"
            );
        }
    }

    public static DayVote forPlayer(
            UUID targetId
    ) {

        return new DayVote(
                targetId,
                false
        );
    }

    public static DayVote skipVote() {

        return new DayVote(
                null,
                true
        );
    }
}