package com.mafija.backend.service;

import com.mafija.backend.dto.NightActionRequest;

import com.mafija.backend.model.GamePhase;
import com.mafija.backend.model.GameState;
import com.mafija.backend.model.NightStage;
import com.mafija.backend.model.NightState;
import com.mafija.backend.model.Player;
import com.mafija.backend.model.Role;
import com.mafija.backend.model.Room;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class NightActionService {

    public void submitAction(
            Room room,
            Player actor,
            NightActionRequest request
    ) {

        synchronized (room) {

            GameState game = requireNightGame(room);

            NightState night = game.getNightState();

            if (request.round() == null ||
                    request.round() != night.getRound()) {

                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Invalid game round"
                );
            }

            if (night.isExpired()) {

                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Action time has expired"
                );
            }

            if (!actor.isAlive()) {

                throw new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "Eliminated players cannot perform actions"
                );
            }

            Player target = room.getPlayers()
                    .stream()
                    .filter(player ->
                            player.getId().equals(
                                    request.targetId()
                            )
                    )
                    .findFirst()
                    .orElseThrow(() ->
                            new ResponseStatusException(
                                    HttpStatus.BAD_REQUEST,
                                    "Target player does not exist"
                            )
                    );

            if (!target.isAlive()) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Target player is eliminated"
                );
            }

            Role actorRole =
                    game.getPlayerRole(actor.getId());

            Role targetRole =
                    game.getPlayerRole(target.getId());

            try {

                switch (request.actionType()) {

                    case MAFIA_KILL -> {

                        requireStage(
                                night,
                                NightStage.MAFIA
                        );

                        if (!actorRole.isMafia()) {
                            throw forbidden();
                        }

                        if (targetRole.isMafia()) {
                            throw invalidTarget();
                        }

                        if (request.mafiaVotingRound() == null ||
                                request.mafiaVotingRound()
                                        != night.getMafiaVotingRound()) {

                            throw new ResponseStatusException(
                                    HttpStatus.CONFLICT,
                                    "Invalid mafia voting round"
                            );
                        }

                        night.submitMafiaVote(
                                actor.getId(),
                                target.getId()
                        );

                        Set<UUID> eligibleVoters =
                                getAliveMafiaIds(room);

                        if (night.getMafiaVotes()
                                .keySet()
                                .containsAll(eligibleVoters)) {

                            night.resolveMafiaVoting(
                                    eligibleVoters
                            );
                        }
                    }

                    case SILENCE -> {

                        requireStage(
                                night,
                                NightStage.SILENCER
                        );

                        requireRole(
                                actorRole,
                                Role.SILENCER
                        );

                        if (targetRole.isMafia()) {
                            throw invalidTarget();
                        }

                        night.submitSilence(
                                target.getId()
                        );
                    }

                    case HEAL -> {

                        requireStage(
                                night,
                                NightStage.DOCTOR
                        );

                        requireRole(
                                actorRole,
                                Role.DOCTOR
                        );

                        night.submitHeal(
                                target.getId()
                        );
                    }

                    case INVESTIGATE -> {

                        requireStage(
                                night,
                                NightStage.DETECTIVE
                        );

                        requireRole(
                                actorRole,
                                Role.DETECTIVE
                        );

                        requireDifferentPlayer(
                                actor,
                                target
                        );

                        night.submitInvestigation(
                                target.getId()
                        );
                    }

                    case PROTECT -> {

                        requireStage(
                                night,
                                NightStage.BODYGUARD
                        );

                        requireRole(
                                actorRole,
                                Role.BODYGUARD
                        );

                        requireDifferentPlayer(
                                actor,
                                target
                        );

                        night.submitProtection(
                                target.getId()
                        );
                    }
                }

                skipUnavailableStages(room);

            } catch (IllegalArgumentException exception) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        exception.getMessage()
                );

            } catch (IllegalStateException exception) {

                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        exception.getMessage()
                );
            }
        }
    }

    public boolean processTimeout(Room room) {

        synchronized (room) {

            GameState game = room.getGameState();

            if (game == null ||
                    game.getPhase() != GamePhase.NIGHT) {

                return false;
            }

            NightState night = game.getNightState();

            if (night == null) {
                return false;
            }

            if (night.getStage() == NightStage.COMPLETED) {

                return false;
            }

            boolean changed = skipUnavailableStages(room);

            if (night.getStage() == NightStage.COMPLETED) {

                return changed;
            }

            if (!night.isExpired()) {

                return changed;
            }

            if (night.getStage() == NightStage.MAFIA) {

                night.resolveMafiaVoting(
                        getAliveMafiaIds(room)
                );

            } else {

                night.advanceStage();
            }

            skipUnavailableStages(room);

            return true;
        }
    }

    public boolean skipUnavailableStages(Room room) {

        synchronized (room) {

            GameState game = requireNightGame(room);

            NightState night = game.getNightState();

            boolean changed = false;

            while (night.getStage() != NightStage.COMPLETED) {

                if (hasEligibleActor(
                        room,
                        night.getStage()
                )) {

                    break;
                }

                if (night.getStage() == NightStage.MAFIA) {

                    night.resolveMafiaVoting(
                            Set.of()
                    );

                } else {

                    night.advanceStage();
                }

                changed = true;
            }

            return changed;
        }
    }

    private boolean hasEligibleActor(
            Room room,
            NightStage stage
    ) {

        GameState game = room.getGameState();

        List<Player> alivePlayers = room.getPlayers()
                .stream()
                .filter(Player::isAlive)
                .toList();

        return alivePlayers.stream()
                .anyMatch(player -> {

                    Role role = game.getPlayerRole(
                            player.getId()
                    );

                    if (role == null) {
                        return false;
                    }

                    return switch (stage) {

                        case MAFIA -> role.isMafia();

                        case SILENCER ->
                                role == Role.SILENCER;

                        case DOCTOR ->
                                role == Role.DOCTOR;

                        case DETECTIVE ->
                                role == Role.DETECTIVE;

                        case BODYGUARD ->
                                role == Role.BODYGUARD;

                        case COMPLETED -> false;
                    };
                });
    }

    private Set<UUID> getAliveMafiaIds(Room room) {

        GameState game = room.getGameState();

        return room.getPlayers()
                .stream()
                .filter(Player::isAlive)
                .filter(player -> {

                    Role role = game.getPlayerRole(
                            player.getId()
                    );

                    return role != null &&
                            role.isMafia();
                })
                .map(Player::getId)
                .collect(Collectors.toSet());
    }

    private GameState requireNightGame(Room room) {

        GameState game = room.getGameState();

        if (game == null ||
                game.getPhase() != GamePhase.NIGHT ||
                game.getNightState() == null) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Game is not in night phase"
            );
        }

        return game;
    }

    private void requireStage(
            NightState night,
            NightStage expected
    ) {

        if (night.getStage() != expected) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Action is not available in current stage"
            );
        }
    }

    private void requireRole(
            Role actual,
            Role expected
    ) {

        if (actual != expected) {
            throw forbidden();
        }
    }

    private void requireDifferentPlayer(
            Player actor,
            Player target
    ) {

        if (actor.getId().equals(target.getId())) {
            throw invalidTarget();
        }
    }

    private ResponseStatusException forbidden() {

        return new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "Your role cannot perform this action"
        );
    }

    private ResponseStatusException invalidTarget() {

        return new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Invalid target player"
        );
    }
}