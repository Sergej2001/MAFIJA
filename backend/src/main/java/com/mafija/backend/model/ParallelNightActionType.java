package com.mafija.backend.model;

public enum ParallelNightActionType {

    MAFIA_KILL,

    SILENCE,

    HYPNOTIZE,

    JAIL,

    CLEAN,

    FRAME,

    INFORM,

    HEAL,

    INVESTIGATE,

    COMPARE_TEAMS,

    PROTECT,

    SUSPICION;

    public boolean isOptional() {
        return this == CLEAN || this == FRAME || this == INFORM || this == COMPARE_TEAMS || isBlockAction();
    }

    public boolean isBlockAction() {
        return this == HYPNOTIZE || this == JAIL;
    }
}