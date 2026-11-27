package com.mafija.backend.model;

import java.util.Set;
import java.util.UUID;

public record LifeEvent(UUID playerId, int round, GamePhase phase, Role role, boolean revived,
                        Set<DeathCause> causes) {
    public LifeEvent {
        causes = Set.copyOf(causes);
    }

    public Team team() {
        return role.getTeam();
    }

    public enum DeathCause {
        MAFIA_ATTACK, SHERIFF_ATTACK, SERIAL_KILLER_ATTACK, SHERIFF_PENALTY,
        BODYGUARD_SACRIFICE, DAY_ELIMINATION
    }
}
