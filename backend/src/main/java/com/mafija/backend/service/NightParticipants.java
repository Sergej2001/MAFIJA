package com.mafija.backend.service;

import com.mafija.backend.model.*;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

record NightParticipants(Map<UUID, Participant> living, ParallelNightState night) {

    static NightParticipants capture(GameState game, ParallelNightState night, List<Player> players) {
        Map<UUID, Participant> living = new LinkedHashMap<>();
        for (Player player : players) {
            if (player.isAlive()) {
                Role role = game.getPlayerRole(player.getId());
                if (role != null) living.put(player.getId(), new Participant(player.getNickname(), role));
            }
        }
        return new NightParticipants(Collections.unmodifiableMap(living), night);
    }

    Map<UUID, UUID> choices(ParallelNightActionType action, Role role) {
        Map<UUID, UUID> saved = night.getActionsByType(action);
        Map<UUID, UUID> valid = new LinkedHashMap<>();
        for (var entry : living.entrySet()) {
            UUID actor = entry.getKey();
            UUID target = saved.get(actor);
            if (entry.getValue().role() == role && !night.isBlocked(actor) && living.containsKey(target)
                    && (!actor.equals(target) || action == ParallelNightActionType.HEAL
                        || action == ParallelNightActionType.SILENCE)) {
                valid.put(actor, target);
            }
        }
        return valid;
    }

    record Participant(String nickname, Role role) {}
}
