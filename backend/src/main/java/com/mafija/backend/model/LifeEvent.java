package com.mafija.backend.model;

import java.util.UUID;

public record LifeEvent(UUID playerId, int round, GamePhase phase, Role role, boolean revived) {
    public Team team() {
        return role.getTeam();
    }
}
