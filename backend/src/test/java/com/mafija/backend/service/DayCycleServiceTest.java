package com.mafija.backend.service;

import com.mafija.backend.model.*;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class DayCycleServiceTest {

    private DayVotingService dayVotingService;

    private WinConditionService winConditionService;

    private DayPhaseService dayPhaseService;

    private Room room;

    private GameState game;

    private DayState day;

    private Player mafia;

    private Player civilian;

    private Player doctor;

    private Player detective;

    private List<Player> players;

    @BeforeEach
    void setUp() {

        dayVotingService =
                mock(DayVotingService.class);

        winConditionService =
                mock(WinConditionService.class);

        dayPhaseService =
                new DayPhaseService(
                        dayVotingService,
                        winConditionService
                );

        room = mock(Room.class);

        game = mock(GameState.class);

        day = mock(DayState.class);

        mafia = new Player("Mafia", true);

        civilian = new Player("Civilian", false);

        doctor = new Player("Doctor", false);

        detective = new Player("Detective", false);

        players = List.of(
                mafia,
                civilian,
                doctor,
                detective
        );

        when(room.getGameState())
                .thenReturn(game);

        when(room.getPlayers())
                .thenReturn(players);

        when(room.getSettings())
                .thenReturn(
                        new RoomSettings(
                                6,
                                120,
                                GameMode.EXTENDED
                        )
                );

        when(game.getRound())
                .thenReturn(1);

        when(game.getDayState())
                .thenReturn(day);

        when(day.getRound())
                .thenReturn(1);

        when(game.getPlayerRole(mafia.getId()))
                .thenReturn(Role.MAFIOSO);

        when(game.getPlayerRole(civilian.getId()))
                .thenReturn(Role.CIVILIAN);

        when(game.getPlayerRole(doctor.getId()))
                .thenReturn(Role.DOCTOR);

        when(game.getPlayerRole(detective.getId()))
                .thenReturn(Role.DETECTIVE);

        when(
                winConditionService.checkWinner(
                        any(GameState.class),
                        anyList(),
                        nullable(UUID.class)
                )
        ).thenReturn(Optional.empty());
    }

    private Set<UUID> getAlivePlayerIds() {

        return players.stream()
                .filter(Player::isAlive)
                .map(Player::getId)
                .collect(
                        java.util.stream.Collectors.toSet()
                );
    }

    private VoteResult eliminatedResult(
            Player eliminated
    ) {

        return new VoteResult(
                1,
                VoteOutcome.ELIMINATED,
                eliminated.getId(),
                Map.of(eliminated.getId(), 3),
                1,
                4,
                4
        );
    }

    private void configureVotes(
            VoteResult result
    ) {

        when(game.getPhase())
                .thenReturn(GamePhase.VOTING);

        when(day.getPhase())
                .thenReturn(GamePhase.VOTING);

        when(day.getRound())
                .thenReturn(1);

        when(day.isExpired())
                .thenReturn(true);

        when(
                dayVotingService.calculateResult(
                        day,
                        game,
                        players
                )
        ).thenReturn(result);
    }

    @Test
    void shouldNotStartVotingBeforeDiscussionExpires() {

        when(game.getPhase())
                .thenReturn(GamePhase.DISCUSSION);

        when(day.isExpired())
                .thenReturn(false);

        assertFalse(
                dayPhaseService.processDay(room)
        );

        verify(game, never())
                .startVoting();
    }

    @Test
    void shouldStartVotingAfterDiscussionExpires() {

        when(game.getPhase())
                .thenReturn(GamePhase.DISCUSSION);

        when(day.isExpired())
                .thenReturn(true);

        assertTrue(
                dayPhaseService.processDay(room)
        );

        verify(game)
                .startVoting();
    }

    @Test
    void shouldWaitWhenVotingIsNotFinished() {

        when(game.getPhase())
                .thenReturn(GamePhase.VOTING);

        when(day.isExpired())
                .thenReturn(false);

        when(
                day.haveAllPlayersVoted(
                        getAlivePlayerIds()
                )
        ).thenReturn(false);

        assertFalse(
                dayPhaseService.processDay(room)
        );

        verifyNoInteractions(
                dayVotingService
        );
    }

    @Test
    void shouldResolveVotingWhenAllAlivePlayersVote() {

        VoteResult result =
                eliminatedResult(mafia);

        configureVotes(result);

        when(day.isExpired())
                .thenReturn(false);

        when(
                day.haveAllPlayersVoted(
                        getAlivePlayerIds()
                )
        ).thenReturn(true);

        assertTrue(
                dayPhaseService.processDay(room)
        );

        verify(game)
                .completeVoting(result);

        assertFalse(mafia.isAlive());
    }

    @Test
    void shouldEliminatePlayerWhenVotingExpires() {

        VoteResult result =
                eliminatedResult(mafia);

        configureVotes(result);

        assertTrue(
                dayPhaseService.processDay(room)
        );

        assertFalse(mafia.isAlive());

        assertTrue(civilian.isAlive());

        assertTrue(doctor.isAlive());

        assertTrue(detective.isAlive());

        verify(game)
                .completeVoting(result);
    }

    @Test
    void shouldUpdateSilencerRoleAfterElimination() {

        VoteResult result =
                eliminatedResult(mafia);

        configureVotes(result);

        assertTrue(
                dayPhaseService.processDay(room)
        );

        verify(game)
                .updateSilencerRole(players);
    }

    @Test
    void shouldNotEliminateAnyoneWhenVotingEndsInTie() {

        VoteResult result =
                new VoteResult(
                        1,
                        VoteOutcome.TIE,
                        null,
                        Map.of(
                                mafia.getId(), 2,
                                civilian.getId(), 2
                        ),
                        0,
                        4,
                        4
                );

        configureVotes(result);

        assertTrue(
                dayPhaseService.processDay(room)
        );

        assertTrue(
                players.stream()
                        .allMatch(Player::isAlive)
        );

        verify(game)
                .completeVoting(result);
    }

    @Test
    void shouldRejectVoteFromEliminatedPlayer() {

        civilian.setAlive(false);

        when(game.getPhase())
                .thenReturn(GamePhase.VOTING);

        when(day.getPhase())
                .thenReturn(GamePhase.VOTING);

        when(day.isExpired())
                .thenReturn(false);

        DayVote vote =
                DayVote.forPlayer(
                        mafia.getId()
                );

        org.springframework.web.server.ResponseStatusException
                exception = assertThrows(

                org.springframework.web.server.ResponseStatusException.class,

                () -> dayPhaseService.submitVote(
                        room,
                        civilian,
                        1,
                        vote
                )
        );

        assertEquals(
                403,
                exception.getStatusCode().value()
        );

        verify(day, never())
                .submitVote(
                        any(UUID.class),
                        any(DayVote.class)
                );
    }

    @Test
    void shouldWaitUntilVoteResultsExpire() {

        when(game.getPhase())
                .thenReturn(GamePhase.VOTE_RESULTS);

        when(day.isExpired())
                .thenReturn(false);

        assertFalse(
                dayPhaseService.processDay(room)
        );

        verify(game, never())
                .startNextNight();

        verify(game, never())
                .finishGame(
                        any(GameResult.class)
                );
    }

    @Test
    void shouldStartNextNightWhenThereIsNoWinner() {

        VoteResult result =
                eliminatedResult(civilian);

        civilian.setAlive(false);

        when(game.getPhase())
                .thenReturn(GamePhase.VOTE_RESULTS);

        when(day.isExpired())
                .thenReturn(true);

        when(day.getVoteResult())
                .thenReturn(result);

        when(
                winConditionService.checkWinner(
                        game,
                        players,
                        civilian.getId()
                )
        ).thenReturn(Optional.empty());

        assertTrue(
                dayPhaseService.processDay(room)
        );

        verify(game)
                .startNextNight();

        verify(game, never())
                .finishGame(
                        any(GameResult.class)
                );
    }

    @Test
    void shouldFinishGameWhenJesterWins() {

        VoteResult result =
                eliminatedResult(civilian);

        civilian.setAlive(false);

        when(game.getPlayerRole(civilian.getId()))
                .thenReturn(Role.JESTER);

        GameResult gameResult =
                new GameResult(
                        Winner.JESTER,
                        1,
                        List.of(civilian.getId())
                );

        when(game.getPhase())
                .thenReturn(GamePhase.VOTE_RESULTS);

        when(day.isExpired())
                .thenReturn(true);

        when(day.getVoteResult())
                .thenReturn(result);

        when(
                winConditionService.checkWinner(
                        game,
                        players,
                        civilian.getId()
                )
        ).thenReturn(
                Optional.of(gameResult)
        );

        assertTrue(
                dayPhaseService.processDay(room)
        );

        verify(game)
                .finishGame(gameResult);

        verify(game, never())
                .startNextNight();
    }
}