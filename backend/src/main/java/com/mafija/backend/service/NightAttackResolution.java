package com.mafija.backend.service;

import com.mafija.backend.model.*;

import java.util.EnumSet;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static com.mafija.backend.model.ParallelNightActionType.*;
import static com.mafija.backend.model.Role.*;

final class NightAttackResolution {

    private NightAttackResolution() {}

    static Set<UUID> resolve(GameState game, NightParticipants snapshot) {
        var living = snapshot.living();
        Map<UUID, EnumSet<Attack>> attacks = new HashMap<>();
        Set<UUID> eliminated = new HashSet<>();

        UUID mafiaTarget = snapshot.night().getMafiaTarget();
        var mafiaVictim = living.get(mafiaTarget);
        if (mafiaVictim != null && !mafiaVictim.role().isMafia()) {
            addAttack(attacks, mafiaTarget, Attack.MAFIA);
        }
        snapshot.choices(SHERIFF_ATTACK, SHERIFF).forEach((actor, target) -> {
            if (living.get(target).role().isMafia()) {
                addAttack(attacks, target, Attack.SHERIFF);
            } else {
                eliminated.add(actor);
            }
        });
        snapshot.choices(SERIAL_ATTACK, SERIAL_KILLER).values()
                .forEach(target -> addAttack(attacks, target, Attack.SERIAL_KILLER));

        UUID jailed = snapshot.night().getJailedPlayer();
        var healed = snapshot.choices(HEAL, DOCTOR).values();
        var guards = snapshot.choices(PROTECT, BODYGUARD);
        for (UUID target : attacks.keySet()) {
            if (target.equals(jailed) || healed.contains(target)) continue;
            if (living.get(target).role() == SERIAL_KILLER && game.hasSerialKillerShield(target)) {
                game.spendSerialKillerShield(target);
                continue;
            }
            UUID guard = guards.entrySet().stream().filter(entry -> target.equals(entry.getValue()))
                    .map(Map.Entry::getKey).findFirst().orElse(null);
            eliminated.add(guard == null ? target : guard);
        }
        return eliminated;
    }

    private static void addAttack(Map<UUID, EnumSet<Attack>> attacks, UUID target, Attack attack) {
        attacks.computeIfAbsent(target, ignored -> EnumSet.noneOf(Attack.class)).add(attack);
    }

    private enum Attack { MAFIA, SHERIFF, SERIAL_KILLER }
}
