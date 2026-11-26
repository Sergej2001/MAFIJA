package com.mafija.backend.model;

public enum NightStage {

    MAFIA,
    SILENCER,
    DOCTOR,
    DETECTIVE,
    BODYGUARD,
    COMPLETED;

    public NightStage next() {

        return switch (this) {

            case MAFIA -> SILENCER;

            case SILENCER -> DOCTOR;

            case DOCTOR -> DETECTIVE;

            case DETECTIVE -> BODYGUARD;

            case BODYGUARD -> COMPLETED;

            case COMPLETED -> COMPLETED;
        };
    }
}