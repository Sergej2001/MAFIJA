package com.mafija.backend.service;

import com.mafija.backend.model.DayState;
import com.mafija.backend.model.DayVote;
import com.mafija.backend.model.GamePhase;
import com.mafija.backend.model.GameResult;
import com.mafija.backend.model.GameState;
import com.mafija.backend.model.LifeEvent;
import com.mafija.backend.model.Player;
import com.mafija.backend.model.Room;
import com.mafija.backend.model.VoteResult;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class DayPhaseService {

    private final DayVotingService dayVotingService;

    private final WinConditionService winConditionService;

    public DayPhaseService(
            DayVotingService dayVotingService,
            WinConditionService winConditionService
    ) {

        this.dayVotingService = dayVotingService;

        this.winConditionService =
                winConditionService;
    }

    public void confirmDayResults(
            Room room,
            Player actor,
            int round
    ) {

        synchronized (room) {

            GameState game = requireGame(room);

            requireRound(game, round);

            requirePhase(
                    game,
                    GamePhase.DAY_RESULTS
            );

            requireAlivePlayer(room, actor);

            DayState day = game.getDayState();

            if (!day.isExpired()) {
                day.confirmResults(actor.getId());
            }

            processDayResults(room, day);
        }
    }

    public void setDiscussionSkipVote(
            Room room,
            Player actor,
            UUID gameId,
            int round,
            boolean skip
    ) {
        synchronized (room) {
            GameState game = requireGame(room);

            if (gameId == null || !gameId.equals(game.getGameId())) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Invalid game ID"
                );
            }

            requireRound(game, round);
            requirePhase(game, GamePhase.DISCUSSION);
            requireAlivePlayer(room, actor);
            if (game.isDiscussionSkipDisabled()) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Discussion skip is disabled");
            }

            DayState day = game.getDayState();

            try {
                day.setDiscussionSkipVote(actor.getId(), skip);
            } catch (IllegalStateException exception) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        exception.getMessage()
                );
            }

            Set<UUID> alivePlayers = getAlivePlayerIds(room);

            if (day.hasDiscussionSkipMajority(alivePlayers)) {
                if (!finishOnDeparture(room)) game.startVotingAfterDiscussionSkip(alivePlayers);
            }
        }
    }

    public void submitVote(
            Room room,
            Player actor,
            int round,
            DayVote vote
    ) {

        synchronized (room) {

            GameState game = requireGame(room);

            requireRound(game, round);

            requirePhase(
                    game,
                    GamePhase.VOTING
            );

            requireAlivePlayer(room, actor);

            DayState day = game.getDayState();

            if (day.isExpired()) {

                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Voting time has expired"
                );
            }

            if (vote == null) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Vote is required"
                );
            }

            if (vote.skip() && game.isEliminationSkipDisabled()) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Elimination skip is disabled");
            }

            if (!vote.skip()) {

                validateTarget(
                        room,
                        actor,
                        vote.targetId()
                );
            }

            try {

                day.submitVote(
                        actor.getId(),
                        vote
                );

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

            if (day.haveAllPlayersVoted(
                    getAlivePlayerIds(room)
            )) {

                resolveVoting(room);
            }
        }
    }

    public boolean processDay(Room room) {

        synchronized (room) {

            GameState game = room.getGameState();

            if (game == null ||
                    game.getDayState() == null) {

                return false;
            }

            DayState day = game.getDayState();

            return switch (game.getPhase()) {

                case DAY_RESULTS -> processDayResults(room, day);

                case DISCUSSION -> {

                    if (day.isExpired()) {

                        if (!finishOnDeparture(room)) game.startVoting();

                        yield true;
                    }

                    yield false;
                }

                case VOTING -> {

                    if (day.isExpired() ||
                            day.haveAllPlayersVoted(
                                    getAlivePlayerIds(room)
                            )) {

                        resolveVoting(room);

                        yield true;
                    }

                    yield false;
                }

                case VOTE_RESULTS -> {

                    if (day.isExpired()) {

                        finishVoteResults(room);

                        yield true;
                    }

                    yield false;
                }

                default -> false;
            };
        }
    }

    boolean finishOnDeparture(Room room) {
        if (!room.finalizeDepartures()) return false;
        GameState game = requireGame(room);
        var winner = winConditionService.checkWinner(game, room.getPlayers(), null);
        winner.ifPresent(game::finishAtDepartureBoundary);
        return winner.isPresent();
    }

    private boolean processDayResults(Room room, DayState day) {
        if (!day.isExpired() && !day.areAllPlayersConfirmed(getAlivePlayerIds(room))) {
            return false;
        }

        finishDayResults(room);
        return true;
    }

    private void finishDayResults(Room room) {

        room.finalizeDepartures();
        GameState game = requireGame(room);

        Optional<GameResult> winner =
                winConditionService.checkWinner(
                        game,
                        room.getPlayers(),
                        null
                );

        if (winner.isPresent()) {

            game.finishGame(
                    winner.get()
            );

            return;
        }

        game.startDiscussion(
                (game.getSettings() == null ? room.getSettings() : game.getSettings()).discussionTime()
        );
    }

    private void resolveVoting(Room room) {

        GameState game = requireGame(room);

        DayState day = game.getDayState();

        List<Player> players = room.getPlayers();

        VoteResult result =
                dayVotingService.calculateResult(
                        day,
                        game,
                        players
                );

        UUID eliminatedPlayerId =
                result.eliminatedPlayerId();

        if (eliminatedPlayerId != null) {

            Player eliminatedPlayer = players
                    .stream()
                    .filter(player ->

                            player.getId().equals(
                                    eliminatedPlayerId
                            )
                    )
                    .findFirst()
                    .orElseThrow(() ->

                            new IllegalStateException(
                                    "Eliminated player was not found"
                            )
                    );

            game.recordDeath(eliminatedPlayer, Set.of(LifeEvent.DeathCause.DAY_ELIMINATION));
            eliminatedPlayer.setAlive(false);
            RoleTransitions.afterEliminations(game, players, Set.of(eliminatedPlayerId), false);
        }

        room.finalizeDepartures();
        game.completeVoting(result);
    }

    private void finishVoteResults(Room room) {

        room.finalizeDepartures();
        GameState game = requireGame(room);

        VoteResult result = game
                .getDayState()
                .getVoteResult();

        Optional<GameResult> winner =
                winConditionService.checkWinner(
                        game,
                        room.getPlayers(),
                        result.eliminatedPlayerId()
                );

        if (winner.isPresent()) {

            game.finishGame(
                    winner.get()
            );

            return;
        }

        game.startNextNight();
    }

    private Set<UUID> getAlivePlayerIds(
            Room room
    ) {

        return room.getPlayers()
                .stream()
                .filter(Player::isAlive)
                .map(Player::getId)
                .collect(Collectors.toSet());
    }

    private void requireAlivePlayer(
            Room room,
            Player actor
    ) {

        boolean eligible =
                actor != null &&

                room.getPlayers()
                        .stream()
                        .anyMatch(player ->

                                player.getId().equals(
                                        actor.getId()
                                ) && player.isAlive()
                        );

        if (!eligible) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Eliminated or unknown player"
            );
        }
    }

    private void validateTarget(
            Room room,
            Player actor,
            UUID targetId
    ) {

        if (actor.getId().equals(targetId)) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Players cannot vote for themselves"
            );
        }

        boolean validTarget =
                room.getPlayers()
                        .stream()
                        .anyMatch(player ->

                                player.getId().equals(
                                        targetId
                                ) && player.isAlive()
                        );

        if (!validTarget) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid voting target"
            );
        }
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

    private void requireRound(
            GameState game,
            int round
    ) {

        if (game.getRound() != round) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Invalid game round"
            );
        }
    }

    private void requirePhase(
            GameState game,
            GamePhase phase
    ) {

        if (game.getPhase() != phase) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Action is not available in current phase"
            );
        }
    }
}