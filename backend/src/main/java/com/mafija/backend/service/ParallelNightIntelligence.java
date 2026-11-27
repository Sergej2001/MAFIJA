package com.mafija.backend.service;

import com.mafija.backend.model.*;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

record ParallelNightIntelligence(
        InvestigationResult investigation, List<InformantResult> reports, List<JournalistResult> comparisons
) {

    static ParallelNightIntelligence resolve(GameState game, ParallelNightState night, List<Player> players) {
        Map<UUID, LivingPlayer> living = new HashMap<>();
        for (Player player : players) {
            if (player.isAlive()) {
                Role role = game.getPlayerRole(player.getId());
                if (role != null) {
                    living.put(player.getId(), new LivingPlayer(player.getNickname(), role));
                }
            }
        }

        Set<UUID> cleaned = targets(night, living, ParallelNightActionType.CLEAN, Role.CLEANER)
                .values().stream().collect(Collectors.toSet());
        Set<UUID> framed = targets(night, living, ParallelNightActionType.FRAME, Role.FRAMER)
                .values().stream().collect(Collectors.toSet());

        Map<UUID, UUID> investigations = targets(night, living, ParallelNightActionType.INVESTIGATE, Role.DETECTIVE);
        InvestigationResult investigation = players.stream()
                .map(Player::getId)
                .filter(investigations::containsKey)
                .findFirst()
                .map(owner -> {
                    UUID target = investigations.get(owner);
                    Role role = living.get(target).role();
                    boolean mafia = role.isMafia()
                            ? role != Role.SILENCER && !cleaned.contains(target)
                            : framed.contains(target);
                    return new InvestigationResult(game.getRound(), owner, target, mafia);
                })
                .orElse(null);

        List<InformantResult> reports = targets(night, living, ParallelNightActionType.INFORM, Role.INFORMANT)
                .entrySet().stream()
                .map(action -> {
                    LivingPlayer target = living.get(action.getValue());
                    return new InformantResult(game.getRound(), action.getKey(), action.getValue(),
                            target.nickname(), target.role());
                })
                .toList();

        List<JournalistResult> comparisons = new ArrayList<>();
        night.getComparisons().forEach((ownerId, pair) -> {
            LivingPlayer owner = living.get(ownerId);
            LivingPlayer first = living.get(pair.first());
            LivingPlayer second = living.get(pair.second());
            if (owner != null && owner.role() == Role.JOURNALIST && !night.isBlocked(ownerId)
                    && first != null && second != null
                    && !ownerId.equals(pair.first()) && !ownerId.equals(pair.second())) {
                comparisons.add(new JournalistResult(game.getRound(), ownerId,
                        new JournalistResult.Target(pair.first(), first.nickname()),
                        new JournalistResult.Target(pair.second(), second.nickname()),
                        first.role().getTeam() == second.role().getTeam()));
            }
        });

        return new ParallelNightIntelligence(investigation, reports, comparisons);
    }

    private static Map<UUID, UUID> targets(
            ParallelNightState night,
            Map<UUID, LivingPlayer> living,
            ParallelNightActionType action,
            Role requiredRole
    ) {
        Map<UUID, UUID> validTargets = new HashMap<>();
        night.getActionsByType(action).forEach((actorId, targetId) -> {
            LivingPlayer actor = living.get(actorId);
            LivingPlayer target = living.get(targetId);
            if (actor != null && actor.role() == requiredRole && !night.isBlocked(actorId)
                    && target != null && !actorId.equals(targetId)
                    && (action == ParallelNightActionType.INVESTIGATE
                        || target.role().isMafia() == (action == ParallelNightActionType.CLEAN))) {
                validTargets.put(actorId, targetId);
            }
        });
        return validTargets;
    }

    private record LivingPlayer(String nickname, Role role) {}
}
