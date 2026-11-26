package com.mafija.backend.service;

import com.mafija.backend.dto.ResetGameRequest;
import com.mafija.backend.dto.RoomResponse;
import com.mafija.backend.dto.UpdateRoomSettingsRequest;

import com.mafija.backend.model.*;
import com.mafija.backend.repository.RoomRepository;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class GameRematchServiceTest {

    private static final String CODE = "123456";

    private RoomRepository repository;

    private GameRematchService service;

    private Room room;

    private Player host;

    private Player player2;

    private Player player3;

    private Player player4;

    private List<Role> roles;

    @BeforeEach
    void setUp() {

        repository =
                mock(RoomRepository.class);

        service =
                new GameRematchService(repository);

        host = new Player("Host", true);

        player2 = new Player("Nikola", false);

        player3 = new Player("Ana", false);

        player4 = new Player("Stefan", false);

        room = new Room(

                CODE,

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

        when(repository.findByCode(CODE))
                .thenReturn(Optional.of(room));
    }

    private UUID finishGame() {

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

        room.markGameFinished();

        return game.getGameId();
    }

    private RoomResponse reset(UUID gameId) {

        return service.resetGame(

                CODE,

                host.getSessionToken(),

                new ResetGameRequest(gameId)
        );
    }

    private RoomResponse updateSettings(

            int maxPlayers,

            int discussionTime,

            GameMode gameMode

    ) {

        return service.updateSettings(

                CODE,

                host.getSessionToken(),

                new UpdateRoomSettingsRequest(

                        maxPlayers,

                        discussionTime,

                        gameMode
                )
        );
    }

    private void assertStatus(

            int expected,

            Runnable action

    ) {

        ResponseStatusException exception =
                assertThrows(

                        ResponseStatusException.class,

                        action::run
                );

        assertEquals(

                expected,

                exception.getStatusCode().value()
        );
    }

    @Test
    void shouldAllowHostToResetFinishedGame() {

        UUID gameId = finishGame();

        RoomResponse response = reset(gameId);

        assertEquals(

                RoomStatus.WAITING,

                response.status()
        );

        assertNull(room.getGameState());
    }

    @Test
    void shouldRejectResetFromNonHost() {

        UUID gameId = finishGame();

        assertStatus(403, () ->

                service.resetGame(

                        CODE,

                        player2.getSessionToken(),

                        new ResetGameRequest(gameId)
                )
        );

        assertEquals(

                RoomStatus.FINISHED,

                room.getStatus()
        );
    }

    @Test
    void shouldRejectResetWithInvalidToken() {

        UUID gameId = finishGame();

        assertStatus(401, () ->

                service.resetGame(

                        CODE,

                        "invalid-token",

                        new ResetGameRequest(gameId)
                )
        );
    }

    @Test
    void shouldRejectResetWithMissingToken() {

        UUID gameId = finishGame();

        assertStatus(401, () ->

                service.resetGame(

                        CODE,

                        null,

                        new ResetGameRequest(gameId)
                )
        );
    }

    @Test
    void shouldRejectResetForUnknownRoom() {

        assertStatus(404, () ->

                service.resetGame(

                        "999999",

                        host.getSessionToken(),

                        new ResetGameRequest(
                                UUID.randomUUID()
                        )
                )
        );
    }

    @Test
    void shouldRejectResetBeforeGameStarts() {

        assertStatus(409, () ->

                reset(UUID.randomUUID())
        );
    }

    @Test
    void shouldRejectResetDuringActiveGame() {

        room.startGame(roles);

        assertStatus(409, () ->

                reset(
                        room.getGameState()
                                .getGameId()
                )
        );
    }

    @Test
    void shouldRejectWrongGameId() {

        finishGame();

        assertStatus(409, () ->

                reset(UUID.randomUUID())
        );

        assertEquals(

                RoomStatus.FINISHED,

                room.getStatus()
        );
    }

    @Test
    void shouldRejectMissingGameId() {

        finishGame();

        assertStatus(400, () -> reset(null));
    }

    @Test
    void shouldRejectRepeatedReset() {

        UUID gameId = finishGame();

        reset(gameId);

        assertStatus(409, () -> reset(gameId));
    }

    @Test
    void shouldRejectResetFromPreviousGame() {

        UUID firstGameId = finishGame();

        reset(firstGameId);

        UUID secondGameId = finishGame();

        assertNotEquals(

                firstGameId,

                secondGameId
        );

        assertStatus(409, () ->

                reset(firstGameId)
        );

        assertEquals(

                RoomStatus.FINISHED,

                room.getStatus()
        );

        assertEquals(

                secondGameId,

                room.getGameState().getGameId()
        );
    }

    @Test
    void shouldPreservePlayersAndSessions() {

        UUID gameId = finishGame();

        List<Player> originalPlayers =
                room.getPlayers();

        String originalToken =
                host.getSessionToken();

        reset(gameId);

        assertEquals(

                originalPlayers,

                room.getPlayers()
        );

        assertEquals(

                originalToken,

                host.getSessionToken()
        );

        assertEquals(

                CODE,

                room.getCode()
        );
    }

    @Test
    void shouldReviveAllPlayersAfterReset() {

        UUID gameId = finishGame();

        host.setAlive(false);

        player2.setAlive(false);

        reset(gameId);

        assertTrue(

                room.getPlayers()
                        .stream()
                        .allMatch(Player::isAlive)
        );
    }

    @Test
    void shouldAllowHostToChangeSettings() {

        RoomResponse response = updateSettings(

                8,

                120,

                GameMode.EXTENDED
        );

        assertEquals(

                8,

                response.settings().maxPlayers()
        );

        assertEquals(

                120,

                response.settings().discussionTime()
        );

        assertEquals(

                GameMode.EXTENDED,

                response.settings().gameMode()
        );
    }

    @Test
    void shouldRejectSettingsChangeFromNonHost() {

        assertStatus(403, () ->

                service.updateSettings(

                        CODE,

                        player2.getSessionToken(),

                        new UpdateRoomSettingsRequest(

                                8,

                                120,

                                GameMode.EXTENDED
                        )
                )
        );
    }

    @Test
    void shouldRejectSettingsChangeDuringGame() {

        room.startGame(roles);

        assertStatus(409, () ->

                updateSettings(

                        8,

                        120,

                        GameMode.EXTENDED
                )
        );
    }

    @Test
    void shouldRejectInvalidDiscussionTime() {

        assertStatus(400, () ->

                updateSettings(

                        6,

                        15,

                        GameMode.CLASSIC
                )
        );
    }

    @Test
    void shouldRejectInvalidMaximumPlayers() {

        assertStatus(400, () ->

                updateSettings(

                        21,

                        60,

                        GameMode.CLASSIC
                )
        );
    }

    @Test
    void shouldRejectCapacityBelowCurrentPlayers() {

        room.addPlayer(

                new Player("Milica", false)
        );

        assertStatus(400, () ->

                updateSettings(

                        4,

                        60,

                        GameMode.CLASSIC
                )
        );
    }

    @Test
    void shouldRejectMissingSettings() {

        assertStatus(400, () ->

                service.updateSettings(

                        CODE,

                        host.getSessionToken(),

                        new UpdateRoomSettingsRequest(

                                null,

                                60,

                                GameMode.CLASSIC
                        )
                )
        );
    }

    @Test
    void shouldAllowSettingsChangeAfterReset() {

        UUID gameId = finishGame();

        reset(gameId);

        updateSettings(

                10,

                180,

                GameMode.EXTENDED
        );

        assertEquals(

                10,

                room.getSettings().maxPlayers()
        );

        assertEquals(

                180,

                room.getSettings().discussionTime()
        );
    }

    @Test
    void shouldAllowNewGameAfterReset() {

        UUID firstGameId = finishGame();

        reset(firstGameId);

        room.startGame(roles);

        GameState secondGame =
                room.getGameState();

        assertNotEquals(

                firstGameId,

                secondGame.getGameId()
        );

        assertEquals(

                GamePhase.ROLE_REVEAL,

                secondGame.getPhase()
        );

        assertEquals(

                1,

                secondGame.getRound()
        );

        assertEquals(

                0,

                secondGame.getReadyPlayerCount()
        );
    }
}