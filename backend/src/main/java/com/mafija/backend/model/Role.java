package com.mafija.backend.model;

public enum Role {

    MAFIOSO(Team.MAFIA),
    SILENCER(Team.MAFIA),
    CLEANER(Team.MAFIA),
    FRAMER(Team.MAFIA),
    INFORMANT(Team.MAFIA),
    HYPNOTIST(Team.MAFIA),

    CIVILIAN(Team.TOWN),
    DOCTOR(Team.TOWN),
    DETECTIVE(Team.TOWN),
    JOURNALIST(Team.TOWN),
    JAILOR(Team.TOWN),
    SHERIFF(Team.TOWN),
    PRIEST(Team.TOWN),
    BODYGUARD(Team.TOWN),
    MAYOR(Team.TOWN),

    JESTER(Team.NEUTRAL),
    SERIAL_KILLER(Team.NEUTRAL),
    EXECUTIONER(Team.NEUTRAL),
    MIMIC(Team.NEUTRAL);

    private final Team team;

    Role(Team team) {
        this.team = team;
    }

    public Team getTeam() {
        return team;
    }

    public boolean isMafia() {
        return team == Team.MAFIA;
    }
}