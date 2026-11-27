package com.mafija.backend.service;

import com.mafija.backend.model.GameResult;
import com.mafija.backend.model.GameState;
import com.mafija.backend.model.Player;
import com.mafija.backend.model.Role;
import com.mafija.backend.model.Team;
import com.mafija.backend.model.Winner;

import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class WinConditionService {

    public Optional<GameResult> checkWinner(

            GameState game,

            List<Player> players,

            UUID votedOutPlayerId

    ) {

        // Jester wins only by being voted out.
        if (votedOutPlayerId != null) {

            Role eliminatedRole =
                    game.getPlayerRole(
                            votedOutPlayerId
                    );

            if (eliminatedRole == Role.JESTER) {

                return Optional.of(

                        new GameResult(

                                Winner.JESTER,

                                game.getRound(),

                                List.of(
                                        votedOutPlayerId
                                )
                        )
                );
            }
        }

        List<Player> alivePlayers = players
                .stream()
                .filter(Player::isAlive)
                .toList();

        if (votedOutPlayerId != null && players.stream().anyMatch(
                player -> player.getId().equals(votedOutPlayerId) && !player.isAlive())) {
            Optional<Player> executioner = alivePlayers.stream()
                    .filter(player -> votedOutPlayerId.equals(game.getExecutionerTarget(player.getId())))
                    .findFirst();
            if (executioner.isPresent()) {
                return Optional.of(new GameResult(Winner.EXECUTIONER, game.getRound(),
                        List.of(executioner.get().getId())));
            }
        }

        if (alivePlayers.isEmpty()) {

            return Optional.of(

                    new GameResult(

                            Winner.DRAW,

                            game.getRound(),

                            List.of()
                    )
            );
        }

        Optional<Player> serialKiller = alivePlayers.stream()
                .filter(player -> game.getPlayerRole(player.getId()) == Role.SERIAL_KILLER)
                .findFirst();
        if (serialKiller.isPresent()) {
            return alivePlayers.size() == 1
                    ? Optional.of(new GameResult(Winner.SERIAL_KILLER, game.getRound(),
                            List.of(serialKiller.get().getId())))
                    : Optional.empty();
        }

        long aliveMafia = alivePlayers
                .stream()
                .filter(player ->

                        isMafia(
                                game,
                                player
                        )
                )
                .count();

        long aliveOthers =
                alivePlayers.size() - aliveMafia;

        if (aliveMafia == 0) {

            return Optional.of(

                    new GameResult(

                            Winner.TOWN,

                            game.getRound(),

                            getTeamMembers(
                                    game,
                                    players,
                                    Team.TOWN
                            )
                    )
            );
        }

        if (aliveMafia >= aliveOthers) {

            return Optional.of(

                    new GameResult(

                            Winner.MAFIA,

                            game.getRound(),

                            getTeamMembers(
                                    game,
                                    players,
                                    Team.MAFIA
                            )
                    )
            );
        }

        return Optional.empty();
    }

    private boolean isMafia(

            GameState game,

            Player player

    ) {

        Role role = game.getPlayerRole(
                player.getId()
        );

        return role != null &&
                role.isMafia();
    }

    private List<UUID> getTeamMembers(

            GameState game,

            List<Player> players,

            Team team

    ) {

        return players.stream()

                .filter(player -> {

                    Role role = game.getPlayerRole(
                            player.getId()
                    );

                    return role != null &&
                            role.getTeam() == team;
                })

                .map(Player::getId)

                .toList();
    }
}