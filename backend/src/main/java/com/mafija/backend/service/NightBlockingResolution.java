package com.mafija.backend.service;

import com.mafija.backend.model.*;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;

final class NightBlockingResolution {

    private NightBlockingResolution() {}

    static void freeze(GameState game, ParallelNightState night, List<Player> players) {
        Map<UUID, Role> living = new HashMap<>();
        for (Player player : players) {
            if (player.isAlive()) {
                Role role = game.getPlayerRole(player.getId());
                if (role != null) living.put(player.getId(), role);
            }
        }

        var hypnosis = selection(living, night.getActionsByType(ParallelNightActionType.HYPNOTIZE),
                Role.HYPNOTIST, null);
        var jail = selection(living, night.getActionsByType(ParallelNightActionType.JAIL),
                Role.JAILOR, game.getPreviousJailTarget());

        boolean hypnotistJailed = jail != null && hypnosis != null && jail.target().equals(hypnosis.actor());
        boolean hypnosisSucceeds = hypnosis != null && !hypnotistJailed;
        boolean jailSucceeds = jail != null && !(hypnosisSucceeds && hypnosis.target().equals(jail.actor()));

        UUID jailed = jailSucceeds ? jail.target() : null;
        var blocked = new HashSet<UUID>();
        if (jailed != null) blocked.add(jailed);
        if (hypnosisSucceeds) blocked.add(hypnosis.target());
        night.freezeBlocks(blocked, jailed);
    }

    private static Selection selection(Map<UUID, Role> living, Map<UUID, UUID> choices, Role role, UUID previous) {
        return choices.entrySet().stream()
                .filter(choice -> living.get(choice.getKey()) == role)
                .filter(choice -> !choice.getKey().equals(choice.getValue()) && living.containsKey(choice.getValue()))
                .filter(choice -> role == Role.HYPNOTIST
                        ? !living.get(choice.getValue()).isMafia()
                        : !choice.getValue().equals(previous))
                .map(choice -> new Selection(choice.getKey(), choice.getValue()))
                .findFirst()
                .orElse(null);
    }

    private record Selection(UUID actor, UUID target) {}
}
