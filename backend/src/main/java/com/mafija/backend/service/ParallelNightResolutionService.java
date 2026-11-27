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
                    .filter(player -> eliminated.contains(player.getId()))
                    .map(player -> {
                        player.setAlive(false);
                        return player.getId();
                    })
                    .toList();

            RoleTransitions.afterEliminations(game, players, eliminated);
            NightResult result = new NightResult(game.getRound(), eliminatedPlayers,
                    silenced != null && !eliminated.contains(silenced) ? silenced : null);
            game.completeParallelNight(result, intelligence.investigation(),
                    intelligence.reports(), intelligence.comparisons());
            return true;
        }
    }
}
