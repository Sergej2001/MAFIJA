package com.mafija.backend.service;

import com.mafija.backend.model.*;

import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class ParallelNightResolutionService {

    public boolean resolveNight(Room room) {

        synchronized (room) {

            GameState game = room.getGameState();

            if (game == null
                    || game.getPhase() != GamePhase.NIGHT) {

                return false;
            }

            ParallelNightState night =
                    game.getParallelNightState();

            if (night == null
                    || !night.isCompleted()
                    || night.getRound() != game.getRound()) {

                return false;
            }

            List<Player> players =
                    room.getPlayers();

            int round = game.getRound();

            List<UUID> eliminatedPlayers =
                    new ArrayList<>();

            UUID mafiaTarget =
                    night.getMafiaTarget();

            UUID silencedPlayer =
                    findValidActionTarget(
                            game,
                            night,
                            players,
                            ParallelNightActionType.SILENCE,
                            Role.SILENCER
                    );

            UUID healedPlayer =
                    findValidActionTarget(
                            game,
                            night,
                            players,
                            ParallelNightActionType.HEAL,
                            Role.DOCTOR
                    );

            ParallelNightIntelligence intelligence =
                    ParallelNightIntelligence.resolve(game, night, players);

            Player victim = findAlivePlayer(
                    players,
                    mafiaTarget
            );

            if (victim != null) {

                Role victimRole = game.getPlayerRole(
                        victim.getId()
                );

                if (victimRole != null
                        && !victimRole.isMafia()
                        && !victim.getId().equals(night.getJailedPlayer())
                        && !victim.getId().equals(healedPlayer)) {

                    Player bodyguard =
                            findProtectingBodyguard(
                                    game,
                                    night,
                                    players,
                                    victim.getId()
                            );

                    Player eliminated =
                            bodyguard != null
                                    ? bodyguard
                                    : victim;

                    eliminated.setAlive(false);

                    eliminatedPlayers.add(
                            eliminated.getId()
                    );
                }
            }

            game.updateSilencerRole(players);

            if (findAlivePlayer(
                    players,
                    silencedPlayer
            ) == null) {

                silencedPlayer = null;
            }

            NightResult result = new NightResult(
                    round,
                    eliminatedPlayers,
                    silencedPlayer
            );

            game.completeParallelNight(
                    result,
                    intelligence.investigation(),
                    intelligence.reports(),
                    intelligence.comparisons()
            );

            return true;
        }
    }

    private UUID findValidActionTarget(

            GameState game,

            ParallelNightState night,

            List<Player> players,

            ParallelNightActionType actionType,

            Role requiredRole

    ) {

        Map<UUID, UUID> actions =
                night.getActionsByType(actionType);

        for (Player actor : players) {

            if (!actor.isAlive() || night.isBlocked(actor.getId())) {

                continue;
            }

            if (game.getPlayerRole(actor.getId())
                    != requiredRole) {

                continue;
            }

            UUID targetId = actions.get(
                    actor.getId()
            );

            Player target =
                    findAlivePlayer(
                            players,
                            targetId
                    );

            if (target == null) {

                continue;
            }

            return targetId;
        }

        return null;
    }

    private Player findProtectingBodyguard(

            GameState game,

            ParallelNightState night,

            List<Player> players,

            UUID victimId

    ) {

        Map<UUID, UUID> actions =
                night.getActionsByType(
                        ParallelNightActionType.PROTECT
                );

        for (Player player : players) {

            if (!player.isAlive() || night.isBlocked(player.getId())) {

                continue;
            }

            if (game.getPlayerRole(player.getId())
                    != Role.BODYGUARD) {

                continue;
            }

            if (player.getId().equals(victimId)) {

                continue;
            }

            UUID protectedPlayerId =
                    actions.get(player.getId());

            if (victimId.equals(protectedPlayerId)) {

                return player;
            }
        }

        return null;
    }

    private Player findAlivePlayer(

            List<Player> players,

            UUID playerId

    ) {

        if (playerId == null) {

            return null;
        }

        return players.stream()

                .filter(Player::isAlive)

                .filter(player ->
                        player.getId().equals(playerId)
                )

                .findFirst()

                .orElse(null);
    }
}