package com.mafija.backend.service;

import com.mafija.backend.model.*;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class DayPhaseServiceTest {

    private final DayPhaseService service =
            new DayPhaseService(
                    new DayVotingService(),
                    new WinConditionService()
            );

    private final Player mafia =
            new Player("Marko", true);

    private final Player silencer =
            new Player("Nikola", false);

    private final Player doctor =
            new Player("Ana", false);

    private final Player detective =
            new Player("Stefan", false);

    private final Player civilian =
            new Player("Milica", false);

    private final Player jester =
            new Player("Petar", false);

    private final List<Player> players =
            List.of(
                    mafia,
                    silencer,
                    doctor,
                    detective,
                    civilian,
                    jester
            );

    private Room room;

    private GameState game;

    @BeforeEach
    void setUp() {

        game = new GameState(
                players,
                List.of(
                        Role.MAFIOSO,
                        Role.SILENCER,
                        Role.DOCTOR,
                        Role.DETECTIVE,
                        Role.CIVILIAN,
                        Role.JESTER
                )
        );

        for (Player player : players) {

            game.markPlayerReady(
                    player.getId()
            );
        }

        room = mock(Room.class);

        when(room.getGameState())
                .thenReturn(game);

        when(room.getPlayers())
                .thenReturn(players);

        finishNight();
    }

    private void finishNight() {

        NightState night =
                game.getNightState();

        while (night.getStage()
                != NightStage.COMPLETED) {

            night.advanceStage();
        }

        new NightResolutionService()
                .resolveNight(room);
    }

    private void configureDiscussion() {

        when(room.getSettings())
                .thenReturn(
                        new RoomSettings(
                                6,
                                120,
                                GameMode.EXTENDED
                        )
                );
    }

    private void confirmAllAlivePlayers() {

        for (Player player : players) {

            if (player.isAlive()) {

                service.confirmDayResults(
                        room,
                        player,
                        game.getRound()
                );
            }
        }
    }

    @Test
    void shouldCreateDayStateAfterNight() {

        assertNotNull(
                game.getDayState()
        );

        assertEquals(
                GamePhase.DAY_RESULTS,
                game.getPhase()
        );

        assertEquals(
                1,
                game.getDayState().getRound()
        );
    }

    @Test
    void shouldWaitForAllConfirmations() {

        service.confirmDayResults(
                room,
                mafia,
                1
        );

        assertEquals(
                GamePhase.DAY_RESULTS,
                game.getPhase()
        );

        assertEquals(
                1,
                game.getDayState()
                        .getConfirmedPlayerCount()
        );
    }

    @Test
    void shouldStartDiscussionAfterAllConfirmations() {

        configureDiscussion();

        confirmAllAlivePlayers();

        assertEquals(
                GamePhase.DISCUSSION,
                game.getPhase()
        );

        assertNotNull(
                game.getDayState().getDeadline()
        );
    }

    @Test
    void shouldNotRequireEliminatedPlayerConfirmation() {

        configureDiscussion();

        civilian.setAlive(false);

        confirmAllAlivePlayers();

        assertEquals(
                GamePhase.DISCUSSION,
                game.getPhase()
        );

        assertEquals(
                5,
                game.getDayState()
                        .getConfirmedPlayerCount()
        );
    }

    @Test
    void shouldRejectConfirmationFromEliminatedPlayer() {

        civilian.setAlive(false);

        var exception = assertThrows(
                ResponseStatusException.class,

                () -> service.confirmDayResults(
                        room,
                        civilian,
                        1
                )
        );

        assertEquals(
                HttpStatus.FORBIDDEN,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldIgnoreDuplicateConfirmation() {

        service.confirmDayResults(
                room,
                mafia,
                1
        );

        service.confirmDayResults(
                room,
                mafia,
                1
        );

        assertEquals(
                1,
                game.getDayState()
                        .getConfirmedPlayerCount()
        );
    }

    @Test
    void shouldRejectConfirmationFromWrongRound() {

        var exception = assertThrows(
                ResponseStatusException.class,

                () -> service.confirmDayResults(
                        room,
                        mafia,
                        2
                )
        );

        assertEquals(
                HttpStatus.CONFLICT,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldNotStartVotingBeforeDiscussionEnds() {

        configureDiscussion();

        confirmAllAlivePlayers();

        assertFalse(
                service.processDay(room)
        );

        assertEquals(
                GamePhase.DISCUSSION,
                game.getPhase()
        );
    }

    @Test
    void shouldRejectVoteDuringDiscussion() {

        configureDiscussion();

        confirmAllAlivePlayers();

        var exception = assertThrows(
                ResponseStatusException.class,

                () -> service.submitVote(
                        room,
                        doctor,
                        1,
                        DayVote.forPlayer(
                                mafia.getId()
                        )
                )
        );

        assertEquals(
                HttpStatus.CONFLICT,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldDeclareMafiaWinnerAfterMorningConfirmation() {

        civilian.setAlive(false);

        jester.setAlive(false);

        confirmAllAlivePlayers();

        assertEquals(
                GamePhase.GAME_OVER,
                game.getPhase()
        );

        assertNotNull(
                game.getGameResult()
        );

        assertEquals(
                Winner.MAFIA,
                game.getGameResult().winner()
        );
    }

    @Test
    void shouldDeclareTownWinnerAfterMorningConfirmation() {

        mafia.setAlive(false);

        silencer.setAlive(false);

        confirmAllAlivePlayers();

        assertEquals(
                GamePhase.GAME_OVER,
                game.getPhase()
        );

        assertEquals(
                Winner.TOWN,
                game.getGameResult().winner()
        );
    }

    @Test
    void shouldRejectActionsAfterGameOver() {

        mafia.setAlive(false);

        silencer.setAlive(false);

        confirmAllAlivePlayers();

        var exception = assertThrows(
                ResponseStatusException.class,

                () -> service.confirmDayResults(
                        room,
                        doctor,
                        1
                )
        );

        assertEquals(
                HttpStatus.CONFLICT,
                exception.getStatusCode()
        );
    }
}