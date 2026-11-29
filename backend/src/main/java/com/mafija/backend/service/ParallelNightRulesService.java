package com.mafija.backend.service;

import com.mafija.backend.model.*;

import org.springframework.stereotype.Service;

import java.util.List;
import java.util.UUID;

@Service
public class ParallelNightRulesService {

    public List<ParallelNightActionType>
    getAvailableActions(Role role) {

        return switch (role) {

            case MAFIOSO -> List.of(
                    ParallelNightActionType.MAFIA_KILL
            );

            case SILENCER -> List.of(
                    ParallelNightActionType.MAFIA_KILL,
                    ParallelNightActionType.SILENCE
            );

            case CLEANER -> List.of(ParallelNightActionType.MAFIA_KILL, ParallelNightActionType.CLEAN);
            case FRAMER -> List.of(ParallelNightActionType.MAFIA_KILL, ParallelNightActionType.FRAME);
            case INFORMANT -> List.of(ParallelNightActionType.MAFIA_KILL, ParallelNightActionType.INFORM);

            case HYPNOTIST -> List.of(ParallelNightActionType.MAFIA_KILL, ParallelNightActionType.HYPNOTIZE);
            case JAILOR -> List.of(ParallelNightActionType.JAIL);

            case SHERIFF -> List.of(ParallelNightActionType.SHERIFF_ATTACK);
            case SERIAL_KILLER -> List.of(ParallelNightActionType.SERIAL_ATTACK);

            case DOCTOR -> List.of(
                    ParallelNightActionType.HEAL
            );

            case DETECTIVE -> List.of(
                    ParallelNightActionType.INVESTIGATE
            );

            case JOURNALIST -> List.of(ParallelNightActionType.COMPARE_TEAMS);

            case BODYGUARD -> List.of(
                    ParallelNightActionType.PROTECT
            );

            case EXECUTIONER -> List.of();
            case PRIEST -> List.of(ParallelNightActionType.REVIVE);
            case MIMIC -> List.of(ParallelNightActionType.MIMIC_TARGET);

            case CIVILIAN, MAYOR, JESTER -> List.of(
                    ParallelNightActionType.SUSPICION
            );
        };
    }

    public List<ParallelNightActionType>
    getAvailableActions(
            GameState game,
            Player actor
    ) {

        if (actor == null || !actor.isAlive()) {

            return List.of();
        }

        if (game.getPhase() != GamePhase.NIGHT) {

            return List.of();
        }

        Role role = game.getPlayerRole(
                actor.getId()
        );

        if (role == null) {

            return List.of();
        }

        if (role == Role.PRIEST && !game.hasRevival(actor.getId())) return List.of();
        if (role == Role.MIMIC && !game.canChooseMimicTarget(actor.getId())
                && !(game.getRound() == 1 && game.getParallelNightState().isActionLocked(ParallelNightActionType.MIMIC_TARGET)
                        && game.getMimicTarget(actor.getId()) != null)) return List.of();
        return getAvailableActions(role);
    }

    public List<Player> getAvailableTargets(

            GameState game,

            ParallelNightState night,

            Player actor,

            ParallelNightActionType actionType,

            List<Player> players

    ) {

        if (night.isCompleted() || night.isExpired() || night.isActionLocked(actionType)) {

            return List.of();
        }

        if (night.getRound() != game.getRound()) {

            return List.of();
        }

        if (!getAvailableActions(game, actor)
                .contains(actionType)) {

            return List.of();
        }

        boolean actorBelongsToRoom = players
                .stream()
                .anyMatch(player ->
                        player.getId().equals(actor.getId())
                                && player.isAlive()
                );

        if (!actorBelongsToRoom) {

            return List.of();
        }

        return players.stream()

                .filter(target -> target.isAlive() != (actionType == ParallelNightActionType.REVIVE))
                .filter(target -> actionType != ParallelNightActionType.REVIVE || game.departureStatus(target.getId()) == null)

                .filter(target ->
                        isAllowedTarget(
                                game,
                                night,
                                actor,
                                target,
                                actionType
                        )
                )

                .toList();
    }

    public boolean isActionAllowed(

            GameState game,

            ParallelNightState night,

            Player actor,

            ParallelNightActionType actionType,

            UUID targetId,

            List<Player> players

    ) {

        if (targetId == null) {

            return false;
        }

        return getAvailableTargets(

                game,

                night,

                actor,

                actionType,

                players

        ).stream().anyMatch(
                target -> target.getId().equals(targetId)
        );
    }

    private boolean isAllowedTarget(

            GameState game,

            ParallelNightState night,

            Player actor,

            Player target,

            ParallelNightActionType actionType

    ) {

        boolean selfTarget = actor.getId()
                .equals(target.getId());

        Role targetRole = game.getPlayerRole(
                target.getId()
        );

        if (targetRole == null) {

            return false;
        }

        return switch (actionType) {

            case MAFIA_KILL ->

                    !selfTarget

                    && !targetRole.isMafia()

                    && (
                            !night.isMafiaRunoff()

                            || (game.departureStatus(target.getId()) == null
                                && night.getMafiaCandidates().contains(target.getId()))
                    );

            case CLEAN -> !selfTarget && targetRole.isMafia();

            case FRAME, INFORM, HYPNOTIZE -> !selfTarget && !targetRole.isMafia();

            case JAIL -> !selfTarget && !target.getId().equals(game.getPreviousJailTarget());

            case SILENCE, HEAL -> true;

            case INVESTIGATE, COMPARE_TEAMS, SHERIFF_ATTACK, SERIAL_ATTACK, REVIVE, MIMIC_TARGET,

                 PROTECT,

                 SUSPICION -> !selfTarget;
        };
    }
}