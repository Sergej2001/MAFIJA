package com.mafija.backend.model;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class RoomRematchTest {

    private Room room;

    private Player host;

    private Player player2;

    private Player player3;

    private Player player4;

    private List<Role> roles;

    @BeforeEach
    void setUp() {

        host = new Player("Host", true);

        player2 = new Player("Nikola", false);

        player3 = new Player("Ana", false);

        player4 = new Player("Stefan", false);

        room = new Room(

                "123456",

                new RoomSettings(
                        6,
                        60,
                        GameMode.CLASSIC
                ),

                host
        );

        room.addPlayer(player2);

        room.addPlayer(player3);

        room.addPlayer(player4);

        roles = List.of(

                Role.MAFIOSO,

                Role.DOCTOR,

                Role.DETECTIVE,

                Role.CIVILIAN
        );
    }

    private void finishGame() {

        room.startGame(roles);

        GameState game = room.getGameState();

        for (Player player : room.getPlayers()) {

            game.markPlayerReady(
                    player.getId()
            );
        }

        NightState night = game.getNightState();

        while (night.getStage()
                != NightStage.COMPLETED) {

            night.advanceStage();
        }

        game.completeNight(

                new NightResult(
                        1,
                        List.of(),
                        null
                ),

                null
        );

        game.finishGame(

                new GameResult(

                        Winner.TOWN,

                        1,

                        List.of(
                                player2.getId(),
                                player3.getId(),
                                player4.getId()
                        )
                )
        );
    }

    @Test
    void shouldMarkFinishedGame() {

        finishGame();

        assertTrue(
                room.markGameFinished()
        );

        assertEquals(

                RoomStatus.FINISHED,

                room.getStatus()
        );
    }

    @Test
    void shouldNotMarkActiveGameAsFinished() {

        room.startGame(roles);

        assertFalse(
                room.markGameFinished()
        );

        assertEquals(

                RoomStatus.IN_PROGRESS,

                room.getStatus()
        );
    }

    @Test
    void shouldResetFinishedGame() {

        finishGame();

        room.markGameFinished();

        room.resetGame();

        assertEquals(

                RoomStatus.WAITING,

                room.getStatus()
        );

        assertNull(room.getGameState());

        assertEquals(
                4,
                room.getPlayers().size()
        );
    }

    @Test
    void shouldRejectResetBeforeGameStarts() {

        assertThrows(

                IllegalStateException.class,

                room::resetGame
        );
    }

    @Test
    void shouldRejectResetDuringActiveGame() {

        room.startGame(roles);

        assertThrows(

                IllegalStateException.class,

                room::resetGame
        );
    }

    @Test
    void shouldReviveEliminatedPlayers() {

        finishGame();

        host.setAlive(false);

        player2.setAlive(false);

        room.resetGame();

        assertTrue(

                room.getPlayers()
                        .stream()
                        .allMatch(Player::isAlive)
        );
    }

    @Test
    void shouldPreserveRoomCodeAndId() {

        UUID originalRoomId = room.getId();

        String originalCode = room.getCode();

        finishGame();

        room.resetGame();

        assertEquals(
                originalRoomId,
                room.getId()
        );

        assertEquals(
                originalCode,
                room.getCode()
        );
    }

    @Test
    void shouldPreservePlayerIdsAndTokens() {

        UUID originalHostId = host.getId();

        String originalHostToken =
                host.getSessionToken();

        finishGame();

        room.resetGame();

        assertEquals(

                originalHostId,

                room.getPlayers()
                        .getFirst()
                        .getId()
        );

        assertEquals(

                originalHostToken,

                room.getPlayers()
                        .getFirst()
                        .getSessionToken()
        );

        assertTrue(

                room.findPlayerByToken(
                        originalHostToken
                ).isPresent()
        );
    }

    @Test
    void shouldPreserveHost() {

        finishGame();

        room.resetGame();

        assertTrue(host.isHost());

        assertFalse(player2.isHost());
    }

    @Test
    void shouldAllowSecondGameInSameRoom() {

        finishGame();

        room.resetGame();

        room.startGame(roles);

        assertEquals(

                RoomStatus.IN_PROGRESS,

                room.getStatus()
        );

        assertEquals(

                GamePhase.ROLE_REVEAL,

                room.getGameState().getPhase()
        );

        assertEquals(

                1,

                room.getGameState().getRound()
        );
    }

    @Test
    void shouldGenerateDifferentGameIds() {

        finishGame();

        UUID firstGameId =
                room.getGameState().getGameId();

        room.resetGame();

        room.startGame(roles);

        UUID secondGameId =
                room.getGameState().getGameId();

        assertNotEquals(

                firstGameId,

                secondGameId
        );
    }

    @Test
    void shouldResetReadyPlayers() {

        finishGame();

        room.resetGame();

        room.startGame(roles);

        assertEquals(

                0,

                room.getGameState()
                        .getReadyPlayerCount()
        );
    }

    @Test
    void shouldClearPreviousGameResults() {

        finishGame();

        assertNotNull(

                room.getGameState().getGameResult()
        );

        room.resetGame();

        room.startGame(roles);

        assertNull(

                room.getGameState().getGameResult()
        );

        assertNull(

                room.getGameState().getNightResult()
        );

        assertNull(

                room.getGameState().getDayState()
        );
    }

    @Test
    void shouldAllowNewPlayerBetweenGames() {

        finishGame();

        room.resetGame();

        Player newPlayer =
                new Player("Milica", false);

        room.addPlayer(newPlayer);

        assertEquals(

                5,

                room.getPlayers().size()
        );
    }

    @Test
    void shouldAllowPlayerToLeaveBetweenGames() {

        finishGame();

        room.resetGame();

        room.removePlayer(
                player4.getId()
        );

        assertEquals(

                3,

                room.getPlayers().size()
        );
    }

    @Test
    void shouldTransferHostBetweenGames() {

        finishGame();

        room.resetGame();

        room.removePlayer(
                host.getId()
        );

        assertTrue(player2.isHost());
    }

    @Test
    void shouldUpdateSettingsBetweenGames() {

        finishGame();

        room.resetGame();

        RoomSettings updated =
                new RoomSettings(
                        8,
                        120,
                        GameMode.EXTENDED
                );

        room.updateSettings(updated);

        assertEquals(

                updated,

                room.getSettings()
        );
    }

    @Test
    void shouldRejectSettingsChangeDuringGame() {

        room.startGame(roles);

        assertThrows(

                IllegalStateException.class,

                () -> room.updateSettings(

                        new RoomSettings(
                                8,
                                120,
                                GameMode.EXTENDED
                        )
                )
        );
    }

    @Test
    void shouldRejectInvalidDiscussionTime() {

        assertThrows(

                IllegalArgumentException.class,

                () -> room.updateSettings(

                        new RoomSettings(
                                6,
                                15,
                                GameMode.CLASSIC
                        )
                )
        );
    }

    @Test
    void shouldRejectCapacityLowerThanPlayerCount() {

        room.addPlayer(
                new Player("Milica", false)
        );

        assertThrows(

                IllegalArgumentException.class,

                () -> room.updateSettings(

                        new RoomSettings(
                                4,
                                60,
                                GameMode.CLASSIC
                        )
                )
        );
    }
}