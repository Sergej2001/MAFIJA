package com.mafija.backend.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.mafija.backend.model.GamePhase;
import com.mafija.backend.model.GameState;
import com.mafija.backend.model.Player;
import com.mafija.backend.model.Role;

import java.util.UUID;

public record EliminatedPlayerResponse(
        UUID id, String nickname, @JsonInclude(JsonInclude.Include.NON_NULL) Role role
) {
    public static EliminatedPlayerResponse from(Player player, GameState game, int round, GamePhase deathPhase) {
        var rules = game.getCustomRules();
        Role role = null;
        if (rules != null && rules.revealRoleOnElimination()) {
            var death = game.getLastDeath(player.getId());
            if (death != null && death.round() == round && death.phase() == deathPhase) {
                role = death.role();
            }
        }
        return new EliminatedPlayerResponse(player.getId(), player.getNickname(), role);
    }
}
