package com.mafija.backend.service;

import com.mafija.backend.model.*;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.UUID;

@Service
public class ParallelNightResolutionService {

    public boolean resolveNight(Room room) {
        synchronized (room) {
            GameState game = room.getGameState();
            if (game == null || game.getPhase() != GamePhase.NIGHT) {
                return false;
            }

            ParallelNightState night = game.getParallelNightState();
            if (night == null || !night.isCompleted() || night.getRound() != game.getRound()) {
                return false;
            }

            List<Player> players = room.getPlayers();
            var snapshot = NightParticipants.capture(game, night, players);
            UUID silenced = snapshot.choices(ParallelNightActionType.SILENCE, Role.SILENCER)
                    .values().stream().findFirst().orElse(null);
            var intelligence = ParallelNightIntelligence.resolve(game, snapshot);
            var eliminated = NightAttackResolution.resolve(game, snapshot);

            List<UUID> eliminatedPlayers = players.stream()
                    .filter(player -> eliminated.containsKey(player.getId()))
                    .map(player -> {
                        game.recordDeath(player, eliminated.get(player.getId()));
                        player.setAlive(false);
                        return player.getId();
                    })
                    .toList();

            List<UUID> revived = revive(game, snapshot, players);
            RoleTransitions.afterEliminations(game, players, eliminated.keySet(), true);
            room.finalizeDepartures();
            NightResult result = new NightResult(game.getRound(), eliminatedPlayers,
                    silenced != null && !eliminated.containsKey(silenced) && game.departureStatus(silenced) == null ? silenced : null, revived);
            game.completeParallelNight(result, intelligence.investigation(),
                    intelligence.reports(), intelligence.comparisons());
            return true;
        }
    }
    private List<UUID> revive(GameState game, NightParticipants snapshot, List<Player> players) {
        var choices = snapshot.night().getActionsByType(ParallelNightActionType.REVIVE);
        List<UUID> revived = new java.util.ArrayList<>();
        for (var entry : snapshot.living().entrySet()) {
            UUID priest = entry.getKey();
            UUID target = choices.get(priest);
            if (entry.getValue().role() != Role.PRIEST || target == null || snapshot.living().containsKey(target)
                    || snapshot.night().isBlocked(priest)) continue;
            players.stream().filter(player -> player.getId().equals(target)).findFirst().ifPresent(player -> {
                if (game.revive(priest, player)) revived.add(target);
            });
        }
        return revived;
    }
}
