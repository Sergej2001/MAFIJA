package com.mafija.backend.service;

import com.mafija.backend.model.*;

import java.util.EnumSet;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

import static com.mafija.backend.model.ParallelNightActionType.*;
import static com.mafija.backend.model.Role.*;
import static com.mafija.backend.model.LifeEvent.DeathCause;
import static com.mafija.backend.model.LifeEvent.DeathCause.BODYGUARD_SACRIFICE;
import static com.mafija.backend.model.LifeEvent.DeathCause.MAFIA_ATTACK;
import static com.mafija.backend.model.LifeEvent.DeathCause.SERIAL_KILLER_ATTACK;
import static com.mafija.backend.model.LifeEvent.DeathCause.SHERIFF_PENALTY;

final class NightAttackResolution {

    private NightAttackResolution() {}

    static Map<UUID, EnumSet<DeathCause>> resolve(GameState game, NightParticipants snapshot) {
        var living = snapshot.living();
        Map<UUID, EnumSet<DeathCause>> attacks = new HashMap<>();
        Map<UUID, EnumSet<DeathCause>> eliminated = new HashMap<>();

        UUID mafiaTarget = snapshot.night().getMafiaTarget();
        var mafiaVictim = living.get(mafiaTarget);
        if (mafiaVictim != null && !mafiaVictim.role().isMafia()) {
            addCause(attacks, mafiaTarget, MAFIA_ATTACK);
        }
        snapshot.choices(SHERIFF_ATTACK, SHERIFF).forEach((actor, target) -> {
            if (living.get(target).role().isMafia()) {
                addCause(attacks, target, DeathCause.SHERIFF_ATTACK);
            } else {
                addCause(eliminated, actor, SHERIFF_PENALTY);
            }
        });
        snapshot.choices(SERIAL_ATTACK, SERIAL_KILLER).values()
                .forEach(target -> addCause(attacks, target, SERIAL_KILLER_ATTACK));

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
            if (guard == null) {
                eliminated.computeIfAbsent(target, ignored -> EnumSet.noneOf(DeathCause.class))
                        .addAll(attacks.get(target));
            } else {
                addCause(eliminated, guard, BODYGUARD_SACRIFICE);
            }
        }
        return eliminated;
    }

    private static void addCause(Map<UUID, EnumSet<DeathCause>> attacks, UUID target, DeathCause cause) {
        attacks.computeIfAbsent(target, ignored -> EnumSet.noneOf(DeathCause.class)).add(cause);
    }

}
