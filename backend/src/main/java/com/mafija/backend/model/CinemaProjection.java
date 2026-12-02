package com.mafija.backend.model;

import com.mafija.backend.dto.CinemaSnapshot;
import com.mafija.backend.dto.EliminatedPlayerResponse;
import com.mafija.backend.dto.FinalPlayerStatus;

import java.util.Objects;
import java.util.UUID;

import static com.mafija.backend.dto.CinemaSnapshot.*;

/** TV allowlist and counters. Called exclusively under the room monitor. */
final class CinemaProjection {
    private record AudioEvent(UUID gameId, Phase phase, int round) {}

    private PublicState previous;
    private AudioEvent previousEvent;
    private long publicRevision;
    private long audioSequence;

    CinemaSnapshot capture(Room room, UUID generation) {
        var game = room.getGameState();
        var settings = room.getSettings();
        var phase = game == null ? Phase.WAITING : Phase.from(game.getPhase());
        var round = game == null ? 0 : game.getRound();
        var gameId = game == null ? null : game.getGameId();
        var players = room.getPlayers();
        var roster = players.stream().map(player -> {
            boolean departed = game != null && game.departureStatus(player.getId()) == GameState.DepartureStatus.DEPARTED;
            return new Member(player.getNickname(), player.isHost(), player.isAlive(), departed);
        }).toList();
        var deadline = switch (phase) {
            case ROLE_REVEAL -> game.getRoleRevealDeadline();
            case DAY_RESULTS, DISCUSSION, VOTING, VOTE_RESULTS -> game.getDayState().getDeadline();
            case NIGHT -> game.getParallelNightState().getInitialDeadline();
            case WAITING, GAME_OVER -> null;
        };
        Morning morning = null;
        Ballot ballot = null;
        if (phase == Phase.DAY_RESULTS && game.getNightResult() != null) {
            var night = game.getNightResult();
            morning = new Morning(players.stream()
                    .filter(player -> night.eliminatedPlayerIds().contains(player.getId()))
                    .map(player -> elimination(player, game, night.round(), GamePhase.NIGHT)).toList(),
                    players.stream().filter(player -> night.revivedPlayerIds().contains(player.getId()))
                            .map(Player::getNickname).toList());
        }
        if (phase == Phase.VOTE_RESULTS && game.getDayState().getVoteResult() != null) {
            var vote = game.getDayState().getVoteResult();
            var eliminated = players.stream().filter(player -> player.getId().equals(vote.eliminatedPlayerId()))
                    .findFirst().map(player -> elimination(player, game, vote.round(), GamePhase.VOTING)).orElse(null);
            var totals = players.stream().filter(player -> vote.voteCounts().containsKey(player.getId()))
                    .map(player -> new VoteTotal(player.getNickname(), vote.voteCounts().get(player.getId())))
                    .toList();
            ballot = new Ballot(vote.outcome(), eliminated, totals, vote.skipVotes());
        }
        var winner = phase == Phase.GAME_OVER && game.getGameResult() != null ? game.getGameResult().winner() : null;
        var current = new PublicState(room.getCode(), settings.gameMode(), settings.maxPlayers(), gameId,
                phase, round, deadline, roster, morning, ballot, winner, winner == null ? null :
                players.stream().map(player -> {
                    var role = game.getPlayerRole(player.getId());
                    return new FinalDossier(player.getNickname(), role, role.getTeam(), FinalPlayerStatus.from(player, game));
                }).toList());
        if (!Objects.equals(previous, current)) {
            previous = current;
            publicRevision++;
        }
        var event = new AudioEvent(gameId, phase, round);
        if (!Objects.equals(previousEvent, event)) {
            previousEvent = event;
            audioSequence++;
        }
        return new CinemaSnapshot(1, generation, publicRevision, audioSequence, room.audioTime(), current);
    }

    private static Elimination elimination(Player player, GameState game, int round, GamePhase phase) {
        var existing = EliminatedPlayerResponse.from(player, game, round, phase);
        return new Elimination(existing.nickname(), existing.role());
    }
}
