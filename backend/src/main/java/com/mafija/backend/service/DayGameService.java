package com.mafija.backend.service;

import com.mafija.backend.dto.*;
import com.mafija.backend.model.*;

import com.mafija.backend.repository.RoomRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class DayGameService {

    private final RoomRepository roomRepository;

    private final DayPhaseService dayPhaseService;

    public DayGameService(
            RoomRepository roomRepository,
            DayPhaseService dayPhaseService
    ) {

        this.roomRepository = roomRepository;

        this.dayPhaseService = dayPhaseService;
    }

    public DayActionResponse getDayState(
            String code,
            String sessionToken
    ) {

        Room room = findRoom(code);

        synchronized (room) {

            ensureRoomExists(code, room);

            Player player =
                    authenticate(room, sessionToken);

            return buildDayResponse(
                    room,
                    player
            );
        }
    }

    public DayActionResponse confirmDayResults(
            String code,
            String sessionToken,
            ConfirmDayRequest request
    ) {

        Room room = findRoom(code);

        synchronized (room) {

            ensureRoomExists(code, room);

            Player player =
                    authenticate(room, sessionToken);

            GameSessionGuard.requireCurrentGame(room, request.gameId());

            dayPhaseService.confirmDayResults(
                    room,
                    player,
                    request.round()
            );

            return buildDayResponse(
                    room,
                    player
            );
        }
    }

    public DayActionResponse setDiscussionSkipVote(
            String code,
            String sessionToken,
            DiscussionSkipRequest request
    ) {

        Room room = findRoom(code);

        synchronized (room) {

            ensureRoomExists(code, room);

            Player player =
                    authenticate(room, sessionToken);

            if (request == null ||
                    request.gameId() == null ||
                    request.round() == null ||
                    request.round() < 1 ||
                    request.skip() == null) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Invalid discussion skip request"
                );
            }

            dayPhaseService.setDiscussionSkipVote(
                    room,
                    player,
                    request.gameId(),
                    request.round(),
                    request.skip()
            );

            return buildDayResponse(
                    room,
                    player
            );
        }
    }

    public DayActionResponse submitVote(
            String code,
            String sessionToken,
            DayVoteRequest request
    ) {

        Room room = findRoom(code);

        synchronized (room) {

            ensureRoomExists(code, room);

            Player player =
                    authenticate(room, sessionToken);

            GameSessionGuard.requireCurrentGame(room, request.gameId());

            DayVote vote;

            try {

                vote = new DayVote(
                        request.targetId(),
                        request.skip()
                );

            } catch (IllegalArgumentException exception) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        exception.getMessage()
                );
            }

            dayPhaseService.submitVote(
                    room,
                    player,
                    request.round(),
                    vote
            );

            return buildDayResponse(
                    room,
                    player
            );
        }
    }

    public VoteResultResponse getVoteResult(
            String code,
            String sessionToken
    ) {

        Room room = findRoom(code);

        synchronized (room) {

            ensureRoomExists(code, room);

            authenticate(room, sessionToken);

            GameState game = requireGame(room);

            if (game.getPhase() != GamePhase.VOTE_RESULTS &&
                    game.getPhase() != GamePhase.GAME_OVER) {

                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Voting results are not available"
                );
            }

            DayState day = game.getDayState();

            if (day == null ||
                    day.getVoteResult() == null) {

                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Voting results are not available"
                );
            }

            VoteResult result =
                    day.getVoteResult();

            Player eliminatedPlayer = findPlayer(
                    room,
                    result.eliminatedPlayerId()
            );

            List<VoteResultResponse.CandidateResult>
                    candidates = result.voteCounts()
                    .entrySet()
                    .stream()
                    .map(entry -> {

                        Player player = findPlayer(
                                room,
                                entry.getKey()
                        );

                        return new VoteResultResponse
                                .CandidateResult(
                                        entry.getKey(),
                                        player == null
                                                ? "Unknown"
                                                : player.getNickname(),
                                        entry.getValue()
                                );
                    })
                    .sorted(
                            Comparator
                                    .comparingInt(
                                            VoteResultResponse
                                                    .CandidateResult::votes
                                    )
                                    .reversed()
                                    .thenComparing(
                                            VoteResultResponse
                                                    .CandidateResult::nickname
                                    )
                    )
                    .toList();

            return new VoteResultResponse(
                    game.getGameId(),
                    result.round(),
                    result.outcome(),

                    eliminatedPlayer == null
                            ? null
                            : EliminatedPlayerResponse.from(eliminatedPlayer, game, result.round(), GamePhase.VOTING),

                    candidates,
                    result.skipVotes(),
                    result.totalVoters(),
                    result.submittedVotes()
            );
        }
    }

    public GameResultResponse getGameResult(
            String code,
            String sessionToken
    ) {

        Room room = findRoom(code);

        synchronized (room) {

            ensureRoomExists(code, room);

            authenticate(room, sessionToken);

            GameState game = requireGame(room);

            if (game.getPhase() != GamePhase.GAME_OVER ||
                    game.getGameResult() == null) {

                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Game has not finished"
                );
            }

            GameResult result =
                    game.getGameResult();

            List<NightPlayerResponse> winners =
                    room.getPlayers()
                            .stream()
                            .filter(player ->
                                    result.winnerPlayerIds()
                                            .contains(
                                                player.getId()
                                            )
                            )
                            .map(this::toPlayerResponse)
                            .toList();

            return new GameResultResponse(
                    game.getGameId(),
                    result.winner(),
                    result.round(),
                    winners,
                    room.getPlayers().stream().map(player -> {
                        var finalRole = game.getPlayerRole(player.getId());
                        return new GameResultResponse.PlayerRoles(player.getId(), player.getNickname(),
                                game.getInitialRole(player.getId()), finalRole, finalRole.getTeam(),
                                FinalPlayerStatus.from(player, game));
                    }).toList()
            );
        }
    }

    private DayActionResponse buildDayResponse(
            Room room,
            Player player
    ) {

        GameState game = requireGame(room);

        DayState day = game.getDayState();

        GamePhase phase = game.getPhase();

        List<Player> alivePlayers =
                room.getPlayers()
                        .stream()
                        .filter(Player::isAlive)
                        .toList();

        Set<UUID> alivePlayerIds =
                alivePlayers.stream()
                        .map(Player::getId)
                        .collect(Collectors.toSet());

        boolean silenced =
                player.isAlive() &&

                game.getNightResult() != null &&

                (
                    phase == GamePhase.DAY_RESULTS ||
                    phase == GamePhase.DISCUSSION
                ) &&

                player.getId().equals(
                        game.getNightResult()
                                .silencedPlayerId()
                );

        boolean confirmed =
                day != null &&

                day.isPlayerConfirmed(
                        player.getId()
                );

        int confirmedPlayerCount =
                day == null
                        ? 0
                        : (int) alivePlayers
                                .stream()
                                .filter(alivePlayer ->
                                        day.isPlayerConfirmed(
                                                alivePlayer.getId()
                                        )
                                )
                                .count();

        boolean canConfirm =
                phase == GamePhase.DAY_RESULTS &&

                day != null &&

                player.isAlive() &&

                !day.isExpired() &&

                !confirmed;

        boolean discussionActive =
                phase == GamePhase.DISCUSSION &&
                        day != null && !game.isDiscussionSkipDisabled();

        int discussionSkipVoteCount =
                discussionActive
                        ? day.getDiscussionSkipVoteCount(
                                alivePlayerIds
                        )
                        : 0;

        int requiredDiscussionSkipVotes =
                discussionActive
                        ? day.getRequiredDiscussionSkipVotes(
                                alivePlayerIds
                        )
                        : 0;

        boolean votedToSkipDiscussion =
                discussionActive &&
                        player.isAlive() &&
                        day.hasPlayerVotedToSkipDiscussion(
                                player.getId()
                        );

        boolean canVoteToSkipDiscussion =
                discussionActive &&
                        player.isAlive() &&
                        !day.isExpired();

        Map<UUID, DayVote> votes =
                day == null
                        ? Map.of()
                        : day.getVotes();

        DayVote ownVote =
                votes.get(player.getId());

        boolean voted =
                ownVote != null;

        boolean canVote =
                phase == GamePhase.VOTING &&

                day != null &&

                player.isAlive() &&

                !voted &&

                !day.isExpired();

        List<NightPlayerResponse> targets =
                canVote

                        ? alivePlayers
                                .stream()
                                .filter(target ->
                                        !target.getId()
                                                .equals(
                                                    player.getId()
                                                )
                                )
                                .map(this::toPlayerResponse)
                                .toList()

                        : List.of();

        int votedPlayerCount =
                (int) alivePlayers
                        .stream()
                        .filter(alivePlayer ->
                                votes.containsKey(
                                        alivePlayer.getId()
                                )
                        )
                        .count();

        int eligibleVoterCount =
                alivePlayers.size();

        // Preserve original turnout after elimination.
        if (day != null &&
                day.getVoteResult() != null) {

            votedPlayerCount =
                    day.getVoteResult()
                            .submittedVotes();

            eligibleVoterCount =
                    day.getVoteResult()
                            .totalVoters();
        }

        Instant deadline =
                day == null ||
                phase == GamePhase.GAME_OVER

                        ? null

                        : day.getDeadline();

        ParallelNightState night = game.getParallelNightState();
        boolean currentMorning = phase == GamePhase.DAY_RESULTS && night != null && night.isCompleted()
                && night.getRound() == game.getRound();
        Boolean nightAbilityBlocked = currentMorning && night.hadBlockedSelection(player.getId())
                ? Boolean.TRUE : null;

        return new DayActionResponse(

                game.getRound(),

                phase,

                player.isAlive(),

                silenced,

                deadline,

                game.getServerTime(),

                confirmedPlayerCount,

                alivePlayers.size(),

                confirmed,

                canConfirm,

                votedPlayerCount,

                eligibleVoterCount,

                voted,

                canVote,

                targets,

                ownVote == null
                        ? null
                        : ownVote.targetId(),

                ownVote != null &&
                        ownVote.skip(),

                game.getGameId(),

                discussionSkipVoteCount,

                requiredDiscussionSkipVotes,

                votedToSkipDiscussion,

                canVoteToSkipDiscussion,

                nightAbilityBlocked,

                currentMorning && game.spentSerialKillerShieldThisRound(player.getId()) ? Boolean.TRUE : null,

                currentMorning && game.executionerTransformedThisRound(player.getId()) ? Boolean.TRUE : null,

                phase == GamePhase.DISCUSSION && game.getCustomRules() != null ? !game.isDiscussionSkipDisabled() : null,
                phase == GamePhase.VOTING && game.getCustomRules() != null ? !game.isEliminationSkipDisabled() : null
        );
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