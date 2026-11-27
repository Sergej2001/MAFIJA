package com.mafija.backend.service;

import com.mafija.backend.model.*;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class WinConditionServiceTest {

    private final WinConditionService service =
            new WinConditionService();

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
    }

    @Test
    void shouldContinueGameWithoutWinner() {

        var result = service.checkWinner(

                game,

                players,

                null
        );

        assertTrue(result.isEmpty());
    }

    @Test
    void shouldDeclareTownWinnerWithoutMafia() {

        mafia.setAlive(false);

        silencer.setAlive(false);

        var result = service.checkWinner(

                game,

                players,

                null
        );

        assertTrue(result.isPresent());

        assertEquals(

                Winner.TOWN,

                result.get().winner()
        );
    }

    @Test
    void shouldDeclareMafiaWinnerAtParityCountingSilencer() {

        civilian.setAlive(false);

        jester.setAlive(false);

        var result = service.checkWinner(

                game,

                players,

                null
        );

        assertTrue(result.isPresent());

        assertEquals(

                Winner.MAFIA,

                result.get().winner()
        );
    }

    @Test
    void shouldDeclareMafiaWinnerWithMajority() {

        civilian.setAlive(false);

        jester.setAlive(false);

        doctor.setAlive(false);

        var result = service.checkWinner(

                game,

                players,

                null
        );

        assertEquals(

                Winner.MAFIA,

                result.orElseThrow().winner()
        );
    }

    @Test
    void shouldDeclareJesterWinnerWhenVotedOut() {

        jester.setAlive(false);

        var result = service.checkWinner(

                game,

                players,

                jester.getId()
        );

        assertEquals(

                Winner.JESTER,

                result.orElseThrow().winner()
        );

        assertEquals(

                List.of(jester.getId()),

                result.get().winnerPlayerIds()
        );
    }

    @Test
    void shouldNotDeclareJesterWinnerWhenKilledAtNight() {

        jester.setAlive(false);

        var result = service.checkWinner(

                game,

                players,

                null
        );

        assertTrue(result.isEmpty());
    }

    @Test
    void shouldPrioritizeJesterVictory() {

        civilian.setAlive(false);

        jester.setAlive(false);

        var result = service.checkWinner(

                game,

                players,

                jester.getId()
        );

        assertEquals(

                Winner.JESTER,

                result.orElseThrow().winner()
        );
    }

    @Test
    void shouldCountJesterAsNonMafia() {

        doctor.setAlive(false);

        detective.setAlive(false);

        var result = service.checkWinner(

                game,

                players,

                null
        );

        assertEquals(

                Winner.MAFIA,

                result.orElseThrow().winner()
        );
    }

    @Test
    void shouldIncludeEliminatedMafiaTeamMembers() {

        mafia.setAlive(false);

        doctor.setAlive(false);

        detective.setAlive(false);

        civilian.setAlive(false);

        var result = service.checkWinner(

                game,

                players,

                null
        );

        GameResult gameResult =
                result.orElseThrow();

        assertEquals(

                Winner.MAFIA,

                gameResult.winner()
        );

        assertTrue(

                gameResult.winnerPlayerIds()
                        .contains(mafia.getId())
        );
    }

    @Test
    void shouldExcludeJesterFromTownVictory() {

        mafia.setAlive(false);

        silencer.setAlive(false);

        var result = service.checkWinner(

                game,

                players,

                null
        );

        GameResult gameResult =
                result.orElseThrow();

        assertEquals(

                Winner.TOWN,

                gameResult.winner()
        );

        assertFalse(

                gameResult.winnerPlayerIds()
                        .contains(jester.getId())
        );
    }

    @Test
    void shouldReturnDrawWithoutAlivePlayers() {

        players.forEach(

                player -> player.setAlive(false)
        );

        var result = service.checkWinner(

                game,

                players,

                null
        );

        assertEquals(

                Winner.DRAW,

                result.orElseThrow().winner()
        );
    }
}