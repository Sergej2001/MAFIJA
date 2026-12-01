package com.mafija.backend.service;

import com.mafija.backend.dto.GameResponse;
import com.mafija.backend.dto.PrivateRoleResponse;
import com.mafija.backend.dto.RoomResponse;
import com.mafija.backend.dto.SessionSnapshotResponse;

import com.mafija.backend.model.GameMode;
import com.mafija.backend.model.GamePhase;
import com.mafija.backend.model.GameState;
import com.mafija.backend.model.Player;
import com.mafija.backend.model.Role;
import com.mafija.backend.model.Room;
import com.mafija.backend.model.RoomStatus;

import com.mafija.backend.repository.RoomRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@Service
public class GameService {

    private final GameScheduler gameScheduler;
    private final RoomRepository roomRepository;

    private final RoleAssignmentService
            roleAssignmentService;

   public GameService(
        RoomRepository roomRepository,
        RoleAssignmentService roleAssignmentService,
        GameScheduler gameScheduler
) {

    this.roomRepository = roomRepository;

    this.roleAssignmentService =
            roleAssignmentService;

    this.gameScheduler = gameScheduler;
}

    public RoomResponse startGame(
            String code,
            String sessionToken
    ) {

        Room room = findRoom(code);

        synchronized (room) {

            ensureRoomExists(code, room);

            Player player =
                    authenticate(room, sessionToken);

            if (!player.isHost()) {
                throw new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "Only the host can start the game"
                );
            }

            if (room.getStatus() != RoomStatus.WAITING) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Game has already started"
                );
            }

            int playerCount = room.getPlayers().size();

            if (playerCount < 4) {
                if (room.getSettings().gameMode() == GameMode.CUSTOM) {
                    throw new CustomConfigurationException(CustomConfigurationException.Code.CUSTOM_TOO_FEW_PLAYERS,
                            "playerCount", playerCount, "At least four players are required");
                }
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "At least four players are required"
                );
            }

            var assignment = roleAssignmentService.assignmentFor(room);
            room.startGame(assignment.roles(), assignment.fixedExecutionerTarget());
            gameScheduler.registerRoom(room);

            return RoomResponse.from(room);
        }
    }

    public GameResponse getGame(
            String code,
            String sessionToken
    ) {

        Room room = findRoom(code);

        synchronized (room) {

            ensureRoomExists(code, room);

            authenticate(room, sessionToken);

            GameState gameState =
                    requireGameState(room);

            return GameResponse.from(gameState);
        }
    }

    public PrivateRoleResponse getMyRole(
            String code,
            String sessionToken
    ) {

        Room room = findRoom(code);

        synchronized (room) {

            ensureRoomExists(code, room);

            Player player =
                    authenticate(room, sessionToken);

            GameState gameState =
                    requireGameState(room);

            return buildPrivateRole(gameState, player);
        }
    }

    public SessionSnapshotResponse getSessionSnapshot(String code, String sessionToken) {
        Room room = findRoom(code);
        synchronized (room) {
            ensureRoomExists(code, room);
            Player player = authenticate(room, sessionToken);
            GameState game = room.getGameState();

            return new SessionSnapshotResponse(
                    player.getId(),
                    RoomResponse.from(room),
                    game == null ? null : GameResponse.from(game),
                    room.cinema().controllerActive(),
                    game == null ? null : buildPrivateRole(game, player)
            );
        }
    }

    private PrivateRoleResponse buildPrivateRole(GameState gameState, Player player) {
        Role role = gameState.getPlayerRole(
                player.getId()
        );

        List<UUID> mafiaTeammates =
                role.isMafia()
                        ? gameState.getMafiaPlayerIds()
                                .stream()
                                .filter(id ->
                                        !id.equals(
                                            player.getId()
                                        )
                                )
                                .toList()
                        : List.of();

        UUID partnerId =
                role == Role.SILENCER
                        ? gameState.getSilencerPartnerId()
                        : null;

        UUID id = player.getId();
        boolean revived = gameState.hasRevivedNotice(id);
        boolean revivedSomeone = gameState.hasPriestNotice(id);
        boolean transformed = gameState.hasMimicNotice(id);
        boolean silencerTransformed = gameState.hasSilencerTransformationNotice(id);

        List<Role> reportRoles = new java.util.ArrayList<>();
        if (role == Role.DETECTIVE || !gameState.getDetectiveReports(id).isEmpty()) reportRoles.add(Role.DETECTIVE);
        if (role == Role.INFORMANT || !gameState.getInformantReports(id).isEmpty()) reportRoles.add(Role.INFORMANT);
        if (role == Role.JOURNALIST || !gameState.getJournalistReports(id).isEmpty()) reportRoles.add(Role.JOURNALIST);

        return new PrivateRoleResponse(
                gameState.getGameId(),
                role,
                role.getTeam(),
                gameState.isPlayerReady(
                        player.getId()
                ),
                mafiaTeammates,
                partnerId,
                role == Role.SERIAL_KILLER ? gameState.hasSerialKillerShield(player.getId()) : null,
                gameState.getExecutionerTarget(id),
                gameState.getMimicTarget(id),
                role == Role.PRIEST ? gameState.hasRevival(id) : null,
                revived || revivedSomeone || transformed || silencerTransformed
                        ? new PrivateRoleResponse.LifecycleNotice(gameState.getRound(), gameState.getPhase(),
                                revived, revivedSomeone, transformed, silencerTransformed)
                        : null,
                reportRoles
        );
    }

    public GameResponse confirmRole(
        String code,
        String sessionToken,
        UUID gameId
) {

    Room room = findRoom(code);

    synchronized (room) {

        ensureRoomExists(code, room);

        Player player =
                authenticate(room, sessionToken);

        GameSessionGuard.requireCurrentGame(room, gameId);

        GameState gameState = requireGameState(room);

        if (gameState.getPhase()
                == GamePhase.ROLE_REVEAL) {

            gameState.markPlayerReady(player.getId(), () -> gameScheduler.finishOnDeparture(room));

        }

        return GameResponse.from(gameState);
    }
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

    private GameState requireGameState(Room room) {

        GameState gameState = room.getGameState();

        if (gameState == null) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Game has not started"
            );
        }

        return gameState;
    }
}