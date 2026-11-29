package com.mafija.backend.service;

import com.mafija.backend.dto.InformantReportsResponse;
import com.mafija.backend.dto.InvestigationResponse;
import com.mafija.backend.dto.DetectiveReportsResponse;
import com.mafija.backend.dto.JournalistReportsResponse;
import com.mafija.backend.dto.NightPlayerResponse;
import com.mafija.backend.dto.NightResultResponse;
import com.mafija.backend.dto.EliminatedPlayerResponse;
import com.mafija.backend.model.GameState;
import com.mafija.backend.model.GamePhase;
import com.mafija.backend.model.InvestigationResult;
import com.mafija.backend.model.NightResult;
import com.mafija.backend.model.Player;
import com.mafija.backend.model.Role;
import com.mafija.backend.model.Room;

import com.mafija.backend.repository.RoomRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@Service
public class NightGameService {

    private final RoomRepository roomRepository;

    public NightGameService(RoomRepository roomRepository) {
        this.roomRepository = roomRepository;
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

            List<EliminatedPlayerResponse> eliminated =
                    room.getPlayers()
                            .stream()
                            .filter(player ->
                                    result.eliminatedPlayerIds()
                                            .contains(
                                                player.getId()
                                            )
                            )
                            .map(player -> EliminatedPlayerResponse.from(player, game, result.round(), GamePhase.NIGHT))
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
                            : toPlayerResponse(silenced),
                    room.getPlayers().stream().filter(player -> result.revivedPlayerIds().contains(player.getId()))
                            .map(this::toPlayerResponse).toList()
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

    public DetectiveReportsResponse getDetectiveReports(String code, String sessionToken) {
        Room room = findRoom(code);
        synchronized (room) {
            ensureRoomExists(code, room);
            Player owner = authenticate(room, sessionToken);
            GameState game = requireGame(room);
            var reports = game.getDetectiveReports(owner.getId());
            if (reports.isEmpty() && game.getPlayerRole(owner.getId()) != Role.DETECTIVE) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "No access to detective reports");
            }
            return new DetectiveReportsResponse(game.getGameId(), reports.stream()
                    .map(report -> new DetectiveReportsResponse.Report(report.round(), report.targetId(),
                            findPlayer(room, report.targetId()).getNickname(), report.mafia()))
                    .toList());
        }
    }

    public InformantReportsResponse getInformantReports(String code, String sessionToken) {
        Room room = findRoom(code);

        synchronized (room) {
            ensureRoomExists(code, room);
            Player owner = authenticate(room, sessionToken);
            GameState game = requireGame(room);
            var reports = game.getInformantReports(owner.getId());

            if (reports.isEmpty() && game.getPlayerRole(owner.getId()) != Role.INFORMANT) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "No access to informant reports");
            }

            return new InformantReportsResponse(game.getGameId(), reports.stream()
                    .map(report -> new InformantReportsResponse.Report(
                            report.round(), report.targetId(), report.targetNickname(), report.role()))
                    .toList());
        }
    }

    public JournalistReportsResponse getJournalistReports(String code, String sessionToken) {
        Room room = findRoom(code);

        synchronized (room) {
            ensureRoomExists(code, room);
            Player owner = authenticate(room, sessionToken);
            GameState game = requireGame(room);
            var reports = game.getJournalistReports(owner.getId());

            if (reports.isEmpty() && game.getPlayerRole(owner.getId()) != Role.JOURNALIST) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "No access to journalist reports");
            }

            return new JournalistReportsResponse(game.getGameId(), reports.stream()
                    .map(report -> new JournalistReportsResponse.Report(report.round(),
                            new NightPlayerResponse(report.first().id(), report.first().nickname()),
                            new NightPlayerResponse(report.second().id(), report.second().nickname()),
                            report.sameTeam()))
                    .toList());
        }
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