package com.mafija.backend.model;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class GameStateTest {

    private final Player marko = new Player("Marko", true);
    private final Player nikola = new Player("Nikola", false);
    private final Player ana = new Player("Ana", false);
    private final Player stefan = new Player("Stefan", false);
    private final Player milica = new Player("Milica", false);
    private final Player petar = new Player("Petar", false);

    private final List<Player> players = List.of(
            marko,
            nikola,
            ana,
            stefan,
            milica,
            petar
    );

    private final List<Role> roles = List.of(
            Role.MAFIOSO,
            Role.SILENCER,
            Role.CIVILIAN,
            Role.CIVILIAN,
            Role.DOCTOR,
            Role.DETECTIVE
    );

    private GameState createGame() {
        return new GameState(players, roles);
    }

    @Test
    void shouldStartInRoleRevealPhase() {

        GameState game = createGame();

        assertEquals(
                GamePhase.ROLE_REVEAL,
                game.getPhase()
        );

        assertEquals(1, game.getRound());
        assertEquals(0, game.getReadyPlayerCount());
        assertEquals(6, game.getPlayerCount());
    }

    @Test
    void shouldAssignCorrectRoles() {

        GameState game = createGame();

        assertEquals(
                Role.MAFIOSO,
                game.getPlayerRole(marko.getId())
        );

        assertEquals(
                Role.SILENCER,
                game.getPlayerRole(nikola.getId())
        );

        assertEquals(
                Role.DOCTOR,
                game.getPlayerRole(milica.getId())
        );

        assertEquals(
                Role.DETECTIVE,
                game.getPlayerRole(petar.getId())
        );
    }

    @Test
    void shouldAssignSilencerPartner() {

        GameState game = createGame();

        assertEquals(
                marko.getId(),
                game.getSilencerPartnerId()
        );
    }

    @Test
    void shouldReturnAllMafiaMembers() {

        GameState game = createGame();

        var mafiaIds = game.getMafiaPlayerIds();

        assertEquals(2, mafiaIds.size());

        assertTrue(mafiaIds.contains(marko.getId()));
        assertTrue(mafiaIds.contains(nikola.getId()));

        assertFalse(mafiaIds.contains(ana.getId()));
    }

    @Test
    void shouldMarkPlayerAsReady() {

        GameState game = createGame();

        game.markPlayerReady(marko.getId());

        assertTrue(game.isPlayerReady(marko.getId()));

        assertFalse(game.isPlayerReady(nikola.getId()));

        assertEquals(1, game.getReadyPlayerCount());
    }

    @Test
    void shouldNotCountSamePlayerTwice() {

        GameState game = createGame();

        game.markPlayerReady(marko.getId());
        game.markPlayerReady(marko.getId());

        assertEquals(1, game.getReadyPlayerCount());
    }

    @Test
    void shouldRemainInRoleRevealUntilEveryoneIsReady() {

        GameState game = createGame();

        for (int i = 0; i < players.size() - 1; i++) {
            game.markPlayerReady(
                    players.get(i).getId()
            );
        }

        assertEquals(5, game.getReadyPlayerCount());

        assertEquals(
                GamePhase.ROLE_REVEAL,
                game.getPhase()
        );
    }

    @Test
    void shouldStartNightWhenEveryoneIsReady() {

        GameState game = createGame();

        for (Player player : players) {
            game.markPlayerReady(player.getId());
        }

        assertEquals(6, game.getReadyPlayerCount());

        assertEquals(
                GamePhase.NIGHT,
                game.getPhase()
        );
    }

    @Test
    void shouldRejectUnknownPlayer() {

        GameState game = createGame();

        assertThrows(
                IllegalArgumentException.class,
                () -> game.markPlayerReady(
                        UUID.randomUUID()
                )
        );
    }

    @Test
    void shouldRejectInvalidRoleCount() {

        assertThrows(
                IllegalArgumentException.class,
                () -> new GameState(
                        players,
                        List.of(Role.MAFIOSO)
                )
        );
    }

    @Test
    void shouldNotAssignPartnerWithoutSilencer() {

        GameState game = new GameState(
                players,
                List.of(
                        Role.MAFIOSO,
                        Role.MAFIOSO,
                        Role.CIVILIAN,
                        Role.CIVILIAN,
                        Role.DOCTOR,
                        Role.DETECTIVE
                )
        );

        assertNull(game.getSilencerPartnerId());
    }

    @Test
    void shouldRejectSilencerWithoutMafiaPartner() {

        assertThrows(
                IllegalStateException.class,
                () -> new GameState(
                        players,
                        List.of(
                                Role.SILENCER,
                                Role.CIVILIAN,
                                Role.CIVILIAN,
                                Role.CIVILIAN,
                                Role.DOCTOR,
                                Role.DETECTIVE
                        )
                )
        );
    }
}