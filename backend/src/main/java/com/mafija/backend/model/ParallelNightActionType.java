package com.mafija.backend.model;

public enum ParallelNightActionType {

    MAFIA_KILL,

    SILENCE,

    CLEAN,

    FRAME,

    INFORM,

    HEAL,

    INVESTIGATE,

    PROTECT,

    SUSPICION;

    public boolean isOptional() {
        return this == CLEAN || this == FRAME || this == INFORM;
    }
}