package com.mafija.backend.model;

public enum ParallelNightActionType {

    MAFIA_KILL,

    SILENCE,

    HYPNOTIZE,

    JAIL,

    SHERIFF_ATTACK,

    SERIAL_ATTACK,

    CLEAN,

    FRAME,

    INFORM,

    HEAL,

    INVESTIGATE,

    COMPARE_TEAMS,

    PROTECT,

    SUSPICION;

    public boolean isOptional() {
        return this == CLEAN || this == FRAME || this == INFORM || this == COMPARE_TEAMS || isBlockAction() || isIndependentAttack();
    }

    public boolean isIndependentAttack() {
        return this == SHERIFF_ATTACK || this == SERIAL_ATTACK;
    }

    public boolean isBlockAction() {
        return this == HYPNOTIZE || this == JAIL;
    }
}