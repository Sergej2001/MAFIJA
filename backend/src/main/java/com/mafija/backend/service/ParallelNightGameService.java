package com.mafija.backend.service;

import com.mafija.backend.dto.*;
import com.mafija.backend.model.*;
import com.mafija.backend.repository.RoomRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class ParallelNightGameService {

    private final RoomRepository roomRepository;

    private final ParallelNightRulesService rulesService;

    private final ParallelNightActionService actionService;

    public ParallelNightGameService(
            RoomRepository roomRepository,
            ParallelNightRulesService rulesService,
            ParallelNightActionService actionService
    ) {

        this.roomRepository = roomRepository;
        this.rulesService = rulesService;
        this.actionService = actionService;
    }

    public ParallelNightResponse getNightAction(
            String code,
            String token
    ) {

        Room room = findRoom(code);

        synchronized (room) {

            ensureRoomExists(code, room);

            Player actor = authenticate(room, token);

            return buildResponse(room, actor);
        }
    }

    public ParallelNightResponse submitNightAction(
            String code,
            String token,
            ParallelNightActionRequest request
    ) {

        Room room = findRoom(code);

        synchronized (room) {

            ensureRoomExists(code, room);

            Player actor = authenticate(room, token);

            GameSessionGuard.requireCurrentGame(room, request.gameId());

            if (request.actionType() == ParallelNightActionType.COMPARE_TEAMS || request.secondTargetId() != null) {
                actionService.submitAction(room, actor, request.actionType(), request.targetId(),
                        request.round(), request.mafiaVotingRound(), request.secondTargetId());
            } else {
                actionService.submitAction(room, actor, request.actionType(), request.targetId(),
                        request.round(), request.mafiaVotingRound());
            }

            return buildResponse(room, actor);
        }
    }

    private ParallelNightResponse buildResponse(
            Room room,
            Player actor
    ) {

        GameState game = room.getGameState();

        if (game == null
                || game.getPhase() != GamePhase.NIGHT) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Night phase is not active"
            );
        }

        ParallelNightState night =
                game.getParallelNightState();

        if (night == null) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Night state is unavailable"
            );
        }

        boolean canAct = actor.isAlive()

                && !night.isCompleted()

                && !night.isExpired();

        List<ParallelNightResponse.ActionResponse> actions =
                actor.isAlive()

                        ? rulesService
                                .getAvailableActions(game, actor)

                                .stream()

                                .filter(actionType -> !night.isActionLocked(actionType)
                                        || actionType == ParallelNightActionType.COMPARE_TEAMS || actionType.isBlockAction()
                                        || actionType.isIndependentAttack())
                                .map(actionType -> buildAction(room, game, night, actor, actionType))
                                .toList()

                        : List.of();

        Map<UUID, UUID> mafiaVotes =
                getVisibleMafiaVotes(
                        game,
                        night,
                        actor,
                        room.getPlayers()
                );

        return new ParallelNightResponse(
                game.getGameId(),

                game.getRound(),

                actor.isAlive(),

                canAct && actions.stream().anyMatch(
                        action -> !night.isActionLocked(action.actionType()) && action.availableTargets().size() >=
                                (action.actionType() == ParallelNightActionType.COMPARE_TEAMS ? 2 : 1)
                ),

                night.getDeadline(),

                game.getServerTime(),

                night.getMafiaVotingRound(),

                actions,

                mafiaVotes
        );
    }

    private ParallelNightResponse.ActionResponse buildAction(
            Room room, GameState game, ParallelNightState night, Player actor, ParallelNightActionType action
    ) {
        List<UUID> selectedTargetIds = null;
        List<Player> players = room.getPlayers();
        List<Player> available = rulesService.getAvailableTargets(game, night, actor, action, players);
        if (action == ParallelNightActionType.COMPARE_TEAMS) {
            var pair = night.getComparison(actor.getId());
            selectedTargetIds = pair == null ? List.of() : List.of(pair.first(), pair.second());
            if (pair != null && night.isActionLocked(action)) {
                available = players.stream()
                        .filter(player -> player.getId().equals(pair.first()) || player.getId().equals(pair.second()))
                        .toList();
            }
        }
        UUID selected = night.getSelectedTarget(actor.getId(), action);
        boolean lockedChoice = (action.isBlockAction() || action.isIndependentAttack()) && night.isActionLocked(action);
        if (lockedChoice && selected != null) {
            available = players.stream().filter(player -> player.getId().equals(selected)).toList();
        }
        var targets = available.stream()
                .map(player -> new NightPlayerResponse(player.getId(), player.getNickname()))
                .toList();
        return new ParallelNightResponse.ActionResponse(action, targets, action.isOptional(),
                selected, selectedTargetIds, lockedChoice ? Boolean.TRUE : null);
    }

    private Map<UUID, UUID> getVisibleMafiaVotes(

            GameState game,

            ParallelNightState night,

            Player actor,

            List<Player> players

    ) {

        if (!actor.isAlive()) {

            return Map.of();
        }

        Role actorRole =
                game.getPlayerRole(actor.getId());

        if (actorRole == null || !actorRole.isMafia()) {

            return Map.of();
        }

        Map<UUID, UUID> allVotes =
                night.getActionsByType(
                        ParallelNightActionType.MAFIA_KILL
                );

        Map<UUID, UUID> visibleVotes =
                new HashMap<>();

        for (Player player : players) {

            if (!player.isAlive()) {

                continue;
            }

            Role playerRole =
                    game.getPlayerRole(player.getId());

            if (playerRole == null || !playerRole.isMafia()) {

                continue;
            }

            UUID targetId =
                    allVotes.get(player.getId());

            if (targetId != null) {

                visibleVotes.put(
                        player.getId(),
                        targetId
                );
            }
        }

        return Map.copyOf(visibleVotes);
    }

    private Room findRoom(String code) {

        return roomRepository.findByCode(code)

                .orElseThrow(() ->

                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Room not found"
                        )
                );
    }

    private void ensureRoomExists(
            String code,
            Room room
    ) {

        if (roomRepository.findByCode(code)
                .orElse(null) != room) {

            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Room no longer exists"
            );
        }
    }

    private Player authenticate(
            Room room,
            String token
    ) {

        if (token == null || token.isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Session token is required"
            );
        }

        return room.findPlayerByToken(token)

                .orElseThrow(() ->

                        new ResponseStatusException(
                                HttpStatus.UNAUTHORIZED,
                                "Invalid session token"
                        )
                );
    }
}