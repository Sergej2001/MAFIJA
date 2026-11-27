package com.mafija.backend.service;

import com.mafija.backend.dto.*;
import com.mafija.backend.model.*;

import com.mafija.backend.repository.RoomRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class NightGameService {

    private final RoomRepository roomRepository;

    private final NightActionService nightActionService;

    public NightGameService(
            RoomRepository roomRepository,
            NightActionService nightActionService
    ) {

        this.roomRepository = roomRepository;

        this.nightActionService =
                nightActionService;
    }

    public NightActionResponse getNightAction(
            String code,
            String sessionToken
    ) {

        Room room = findRoom(code);

        synchronized (room) {

            ensureRoomExists(code, room);

            Player player =
                    authenticate(room, sessionToken);

            return buildNightResponse(
                    room,
                    player
            );
        }
    }

    public NightActionResponse submitNightAction(
            String code,
            String sessionToken,
            NightActionRequest request
    ) {

        Room room = findRoom(code);

        synchronized (room) {

            ensureRoomExists(code, room);

            Player player =
                    authenticate(room, sessionToken);

            nightActionService.submitAction(
                    room,
                    player,
                    request
            );

            return buildNightResponse(
                    room,
                    player
            );
        }
    }

    public NightResultResponse getNightResult(
            String code,
            String sessionToken
    ) {

        Room room = findRoom(code);

        synchronized (room) {

            ensureRoomExists(code, room);

            authenticate(room, sessionToken);

            GameState game =
                    requireGame(room);

            NightResult result =
                    game.getNightResult();

            if (result == null) {

                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Night results are not available"
                );
            }

            List<NightPlayerResponse> eliminated =
                    room.getPlayers()
                            .stream()
                            .filter(player ->
                                    result.eliminatedPlayerIds()
                                            .contains(
                                                player.getId()
                                            )
                            )
                            .map(this::toPlayerResponse)
                            .toList();

            Player silenced = findPlayer(
                    room,
                    result.silencedPlayerId()
            );

            return new NightResultResponse(
                    game.getGameId(),
                    result.round(),
                    eliminated,
                    silenced == null
                            ? null
                            : toPlayerResponse(silenced)
            );
        }
    }

    public InvestigationResponse getInvestigation(
            String code,
            String sessionToken
    ) {

        Room room = findRoom(code);

        synchronized (room) {

            ensureRoomExists(code, room);

            Player player =
                    authenticate(room, sessionToken);

            GameState game =
                    requireGame(room);

            Role role = game.getPlayerRole(
                    player.getId()
            );

            if (role != Role.DETECTIVE) {

                throw new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "Only the detective can access this result"
                );
            }

            InvestigationResult result =
                    game.getInvestigationResult(
                            player.getId()
                    );

            if (result == null) {

                throw new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Investigation result is not available"
                );
            }

            Player target = findPlayer(
                    room,
                    result.targetId()
            );

            if (target == null) {

                throw new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Target player was not found"
                );
            }

            return new InvestigationResponse(
                    game.getGameId(),
                    result.round(),
                    target.getId(),
                    target.getNickname(),
                    result.mafia()
            );
        }
    }

    private NightActionResponse buildNightResponse(
            Room room,
            Player player
    ) {

        GameState game = requireGame(room);

        if (game.getPhase() != GamePhase.NIGHT ||
                game.getNightState() == null) {

            return waitingResponse(
                    game,
                    player
            );
        }

        NightState night =
                game.getNightState();

        if (!player.isAlive() ||
                night.isExpired()) {

            return waitingResponse(
                    game,
                    player
            );
        }

        Role role = game.getPlayerRole(
                player.getId()
        );

        NightActionType actionType =
                getAvailableAction(
                        role,
                        night.getStage()
                );

        if (actionType == null) {

            return waitingResponse(
                    game,
                    player
            );
        }

        List<NightPlayerResponse> targets =
                room.getPlayers()
                        .stream()
                        .filter(Player::isAlive)
                        .filter(target ->
                                isValidTarget(
                                        game,
                                        night,
                                        player,
                                        target,
                                        actionType
                                )
                        )
                        .map(this::toPlayerResponse)
                        .toList();

        UUID selectedTargetId = null;

        Map<UUID, Integer> mafiaVoteCounts =
                new HashMap<>();

        int mafiaVotingRound = 0;

        if (actionType == NightActionType.MAFIA_KILL) {

            mafiaVotingRound =
                    night.getMafiaVotingRound();

            selectedTargetId =
                    night.getMafiaVotes()
                            .get(player.getId());

            night.getMafiaVotes()
                    .values()
                    .forEach(targetId ->
                            mafiaVoteCounts.merge(
                                    targetId,
                                    1,
                                    Integer::sum
                            )
                    );
        }

        return new NightActionResponse(

                game.getRound(),

                true,

                !targets.isEmpty(),

                actionType,

                night.getDeadline(),

                Instant.now(),

                mafiaVotingRound,

                targets,

                selectedTargetId,

                mafiaVoteCounts
        );
    }

    private NightActionResponse waitingResponse(
            GameState game,
            Player player
    ) {

        return new NightActionResponse(

                game.getRound(),

                player.isAlive(),

                false,

                null,

                null,

                Instant.now(),

                0,

                List.of(),

                null,

                Map.of()
        );
    }

    private NightActionType getAvailableAction(
            Role role,
            NightStage stage
    ) {

        if (role == null) {
            return null;
        }

        return switch (stage) {

            case MAFIA ->
                    role.isMafia()
                            ? NightActionType.MAFIA_KILL
                            : null;

            case SILENCER ->
                    role == Role.SILENCER
                            ? NightActionType.SILENCE
                            : null;

            case DOCTOR ->
                    role == Role.DOCTOR
                            ? NightActionType.HEAL
                            : null;

            case DETECTIVE ->
                    role == Role.DETECTIVE
                            ? NightActionType.INVESTIGATE
                            : null;

            case BODYGUARD ->
                    role == Role.BODYGUARD
                            ? NightActionType.PROTECT
                            : null;

            case COMPLETED -> null;
        };
    }

    private boolean isValidTarget(
            GameState game,
            NightState night,
            Player actor,
            Player target,
            NightActionType actionType
    ) {

        Role targetRole = game.getPlayerRole(
                target.getId()
        );

        if (targetRole == null) {
            return false;
        }

        return switch (actionType) {

            case MAFIA_KILL ->

                    !targetRole.isMafia() &&

                    (
                        night.getMafiaCandidates()
                                .isEmpty() ||

                        night.getMafiaCandidates()
                                .contains(target.getId())
                    );

            case SILENCE ->
                    !targetRole.isMafia();

            case HEAL ->
                    true;

            case INVESTIGATE, PROTECT ->
                    !actor.getId()
                            .equals(target.getId());
        };
    }

    private NightPlayerResponse toPlayerResponse(
            Player player
    ) {

        return new NightPlayerResponse(
                player.getId(),
                player.getNickname()
        );
    }

    private Player findPlayer(
            Room room,
            UUID playerId
    ) {

        if (playerId == null) {
            return null;
        }

        return room.getPlayers()
                .stream()
                .filter(player ->
                        player.getId()
                                .equals(playerId)
                )
                .findFirst()
                .orElse(null);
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
                    "Room not found"
            );
        }
    }

    private Player authenticate(
            Room room,
            String sessionToken
    ) {

        if (sessionToken == null ||
                sessionToken.isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Session token is required"
            );
        }

        return room.findPlayerByToken(sessionToken)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.UNAUTHORIZED,
                                "Invalid session token"
                        )
                );
    }

    private GameState requireGame(Room room) {

        GameState game = room.getGameState();

        if (game == null) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Game has not started"
            );
        }

        return game;
    }
}