package com.mafija.backend.service;

import com.mafija.backend.model.*;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

record ParallelNightIntelligence(
        InvestigationResult investigation, List<InformantResult> reports, List<JournalistResult> comparisons
) {

    static ParallelNightIntelligence resolve(GameState game, NightParticipants snapshot) {
        var night = snapshot.night();
        var living = snapshot.living();

        Set<UUID> cleaned = targets(snapshot, ParallelNightActionType.CLEAN, Role.CLEANER)
                .values().stream().collect(Collectors.toSet());
        Set<UUID> framed = targets(snapshot, ParallelNightActionType.FRAME, Role.FRAMER)
                .values().stream().collect(Collectors.toSet());

        Map<UUID, UUID> investigations = targets(snapshot, ParallelNightActionType.INVESTIGATE, Role.DETECTIVE);
        InvestigationResult investigation = investigations.keySet().stream()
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

        List<InformantResult> reports = targets(snapshot, ParallelNightActionType.INFORM, Role.INFORMANT)
                .entrySet().stream()
                .map(action -> {
                    NightParticipants.Participant target = living.get(action.getValue());
                    return new InformantResult(game.getRound(), action.getKey(), action.getValue(),
                            target.nickname(), target.role());
                })
                .toList();

        List<JournalistResult> comparisons = new ArrayList<>();
        night.getComparisons().forEach((ownerId, pair) -> {
            NightParticipants.Participant owner = living.get(ownerId);
            NightParticipants.Participant first = living.get(pair.first());
            NightParticipants.Participant second = living.get(pair.second());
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

    private static Map<UUID, UUID> targets(NightParticipants snapshot, ParallelNightActionType action, Role role) {
        var valid = snapshot.choices(action, role);
        if (action != ParallelNightActionType.INVESTIGATE) {
            valid.values().removeIf(target ->
                    snapshot.living().get(target).role().isMafia() != (action == ParallelNightActionType.CLEAN));
        }
        return valid;
    }
}
