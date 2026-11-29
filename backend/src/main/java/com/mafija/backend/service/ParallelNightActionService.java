package com.mafija.backend.service;

import com.mafija.backend.model.*;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Objects;
import java.util.UUID;

@Service
public class ParallelNightActionService {

    private final ParallelNightRulesService rulesService;

    public ParallelNightActionService(
            ParallelNightRulesService rulesService
    ) {

        this.rulesService = rulesService;
    }

    public void submitAction(

            Room room,

            Player actor,

            ParallelNightActionType actionType,

            UUID targetId,

            int round,

            int mafiaVotingRound

    ) {
        submitAction(room, actor, actionType, targetId, round, mafiaVotingRound, null);
    }

    public void submitAction(
            Room room, Player actor, ParallelNightActionType actionType, UUID targetId,
            int round, int mafiaVotingRound, UUID secondTargetId
    ) {

        synchronized (room) {

            GameState game = room.getGameState();

            if (game == null) {

                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Game has not started"
                );
            }

            if (game.getPhase() != GamePhase.NIGHT) {

                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Night phase is not active"
                );
            }

            ParallelNightState night =
                    game.getParallelNightState();

            if (night == null || night.isCompleted()) {

                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Night is not active"
                );
            }

            if (round != game.getRound()
                    || round != night.getRound()) {

                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Invalid game round"
                );
            }

            if (mafiaVotingRound
                    != night.getMafiaVotingRound()) {

                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Invalid night voting round"
                );
            }

            if (night.isExpired()) {

                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Night action time has expired"
                );
            }

            List<Player> players =
                    room.getPlayers();

            Player roomActor = players.stream()

                    .filter(player ->
                            actor != null
                            && player.getId().equals(
                                    actor.getId()
                            )
                    )

                    .findFirst()

                    .orElseThrow(() ->
                            new ResponseStatusException(
                                    HttpStatus.FORBIDDEN,
                                    "Player does not belong to room"
                            )
                    );

            if (!roomActor.isAlive()) {

                throw new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "Eliminated players cannot perform actions"
                );
            }

            boolean skip = (actionType == ParallelNightActionType.SHERIFF_ATTACK || actionType == ParallelNightActionType.REVIVE)
                    && targetId == null
                    && secondTargetId == null;
            if (actionType == null || (targetId == null && !skip)) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Action type and target are required"
                );
            }

            if (!rulesService
                    .getAvailableActions(game, roomActor)
                    .contains(actionType)) {

                throw new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "Action is not allowed for this role"
                );
            }

            if (night.isActionLocked(actionType)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Action is locked during the mafia runoff");
            }

            boolean comparison = actionType == ParallelNightActionType.COMPARE_TEAMS;
            if (comparison != (secondTargetId != null) || (comparison && targetId.equals(secondTargetId))) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid number of distinct action targets");
            }

            if (comparison && !rulesService.isActionAllowed(game, night, roomActor, actionType, secondTargetId, players)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid second action target");
            }

            if (!skip && !rulesService.isActionAllowed(

                    game,

                    night,

                    roomActor,

                    actionType,

                    targetId,

                    players

            )) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Invalid action target"
                );
            }

            try {

                if (skip) {
                    night.clearOptionalAction(roomActor.getId(), actionType, round, mafiaVotingRound);
                } else if (comparison) {
                    night.submitComparison(roomActor.getId(), new ParallelNightState.TargetPair(targetId, secondTargetId),
                            round, mafiaVotingRound);
                } else {
                    night.submitAction(roomActor.getId(), actionType, targetId, round, mafiaVotingRound);
                }

            } catch (IllegalStateException exception) {

                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        exception.getMessage()
                );

            } catch (IllegalArgumentException exception) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        exception.getMessage()
                );
            }
        }
    }

    public boolean processDeadline(Room room) {

        synchronized (room) {

            GameState game = room.getGameState();

            if (game == null
                    || game.getPhase() != GamePhase.NIGHT) {

                return false;
            }

            ParallelNightState night =
                    game.getParallelNightState();

            if (night == null
                    || night.isCompleted()
                    || !night.isExpired()) {

                return false;
            }

            if (game.hasNightBlockers() && night.needsBlockingResolution()) {
                NightBlockingResolution.freeze(game, night, room.getPlayers());
            }

            game.lockMimicTarget(room.getPlayers());

            var eligibleMafia = room.getPlayers()
                    .stream()

                    .filter(Player::isAlive)

                    .filter(player -> {

                        Role role = game.getPlayerRole(
                                player.getId()
                        );

                        return role != null
                                && role.isMafia();
                    })

                    .map(Player::getId)

                    .collect(
                            java.util.stream.Collectors.toSet()
                    );

            var eligibleTargets = room.getPlayers()
                    .stream()

                    .filter(Player::isAlive)

                    .filter(player -> {

                        Role role = game.getPlayerRole(
                                player.getId()
                        );

                        return Objects.nonNull(role)
                                && !role.isMafia();
                    })

                    .map(Player::getId)

                    .collect(
                            java.util.stream.Collectors.toSet()
                    );

            var prospectiveTargets = eligibleTargets.stream()
                    .filter(id -> game.departureStatus(id) == null)
                    .collect(java.util.stream.Collectors.toSet());
            boolean canStartAnotherAttack = eligibleMafia.stream()
                    .anyMatch(id -> game.departureStatus(id) == null && !night.isBlocked(id));
            return night.resolveDeadline(eligibleMafia, eligibleTargets, prospectiveTargets, canStartAnotherAttack);
        }
    }
}
