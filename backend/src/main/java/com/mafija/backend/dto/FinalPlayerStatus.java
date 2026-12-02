package com.mafija.backend.dto;

import com.mafija.backend.model.GameState;
import com.mafija.backend.model.Player;

public enum FinalPlayerStatus {
    SURVIVED, ELIMINATED, DEPARTED;

    public static FinalPlayerStatus from(Player player, GameState game) {
        if (game.departureStatus(player.getId()) == GameState.DepartureStatus.DEPARTED) return DEPARTED;
        return player.isAlive() ? SURVIVED : ELIMINATED;
    }
}
