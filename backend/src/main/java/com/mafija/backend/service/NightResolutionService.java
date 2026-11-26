package com.mafija.backend.service;

import com.mafija.backend.model.*;

import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
public class NightResolutionService {

    public NightResult resolveNight(Room room) {

        synchronized (room) {

            GameState game = room.getGameState();

            if (game == null ||
                    game.getPhase() != GamePhase.NIGHT) {

                throw new IllegalStateException(
                        "Game is not in night phase"
                );
            }

            NightState night = game.getNightState();

            if (night == null ||
                    night.getStage()
                            != NightStage.COMPLETED) {

                throw new IllegalStateException(
                        "Night actions are not completed"
                );
            }

            List<Player> players = room.getPlayers();

            List<UUID> eliminatedPlayers =
                    new ArrayList<>();

            // Resolve investigation before eliminations.
            InvestigationResult investigation =
                    resolveInvestigation(
                            game,
                            night,
                            players
                    );

            // Resolve mafia attack.
            resolveMafiaAttack(
                    game,
                    night,
                    players,
                    eliminatedPlayers
            );

            // Check if the silencer lost their partner.
            game.updateSilencerRole(players);

            // Resolve silencing.
            UUID silencedPlayerId =
                    resolveSilencing(
                            night,
                            players
                    );

            NightResult result = new NightResult(
                    night.getRound(),
                    eliminatedPlayers,
                    silencedPlayerId
            );

            game.completeNight(
                    result,
                    investigation
            );

            return result;
        }
    }

    private void resolveMafiaAttack(
            GameState game,
            NightState night,
            List<Player> players,
            List<UUID> eliminatedPlayers
    ) {

        Player target = findPlayer(
                players,
                night.getMafiaTarget()
        );

        if (target == null || !target.isAlive()) {
            return;
        }

        // Doctor protection takes priority.
        if (target.getId().equals(
                night.getHealedPlayer()
        )) {

            return;
        }

        // Bodyguard sacrifices themselves.
        if (target.getId().equals(
                night.getProtectedPlayer()
        )) {

            Player bodyguard = findAlivePlayerByRole(
                    game,
                    players,
                    Role.BODYGUARD
            );

            if (bodyguard != null) {

                eliminate(
                        bodyguard,
                        eliminatedPlayers
                );

                return;
            }
        }

        // No protection was available.
        eliminate(
                target,
                eliminatedPlayers
        );
    }

    private InvestigationResult resolveInvestigation(
            GameState game,
            NightState night,
            List<Player> players
    ) {

        UUID targetId =
                night.getInvestigatedPlayer();

        if (targetId == null) {
            return null;
        }

        Player detective = findAlivePlayerByRole(
                game,
                players,
                Role.DETECTIVE
        );

        Player target = findPlayer(
                players,
                targetId
        );

        if (detective == null ||
                target == null ||
                !target.isAlive()) {

            return null;
        }

        Role targetRole = game.getPlayerRole(
                target.getId()
        );

        if (targetRole == null) {
            return null;
        }

        return new InvestigationResult(
                night.getRound(),
                detective.getId(),
                target.getId(),
                targetRole.isMafia()
        );
    }

    private UUID resolveSilencing(
            NightState night,
            List<Player> players
    ) {

        Player target = findPlayer(
                players,
                night.getSilencedPlayer()
        );

        if (target == null || !target.isAlive()) {
            return null;
        }

        return target.getId();
    }

    private Player findAlivePlayerByRole(
            GameState game,
            List<Player> players,
            Role role
    ) {

        return players.stream()
                .filter(Player::isAlive)
                .filter(player ->
                        game.getPlayerRole(
                                player.getId()
                        ) == role
                )
                .findFirst()
                .orElse(null);
    }

    private Player findPlayer(
            List<Player> players,
            UUID playerId
    ) {

        if (playerId == null) {
            return null;
        }

        return players.stream()
                .filter(player ->
                        player.getId().equals(
                                playerId
                        )
                )
                .findFirst()
                .orElse(null);
    }

    private void eliminate(
            Player player,
            List<UUID> eliminatedPlayers
    ) {

        if (!player.isAlive()) {
            return;
        }

        player.setAlive(false);

        eliminatedPlayers.add(
                player.getId()
        );
    }
}