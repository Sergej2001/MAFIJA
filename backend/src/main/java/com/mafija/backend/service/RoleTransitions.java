package com.mafija.backend.service;

import com.mafija.backend.model.GameState;
import com.mafija.backend.model.Player;

import java.util.List;
import java.util.Set;
import java.util.UUID;

final class RoleTransitions {

    private RoleTransitions() {}

    static void afterEliminations(GameState game, List<Player> players, Set<UUID> deaths, boolean night) {
        game.updateMimic(players, deaths);
        game.updateExecutionerObjective(players, night ? deaths : Set.of());
        game.updateSilencerRole(players);
    }
}
