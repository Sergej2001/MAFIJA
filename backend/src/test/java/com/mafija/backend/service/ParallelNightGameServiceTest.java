package com.mafija.backend.service;

import com.mafija.backend.dto.*;
import com.mafija.backend.model.*;
import com.mafija.backend.repository.RoomRepository;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ParallelNightGameServiceTest {

    private ParallelNightGameService service;

    private RoomRepository repository;

    private Room room;

    private GameState game;

    private ParallelNightState night;

    private Player mafia;

    private Player silencer;

    private Player doctor;

    private Player detective;

    private Player civilian;

    private Player civilian2;

    private List<Player> players;

    private static final UUID GAME_ID = UUID.randomUUID();

    private static final String CODE = "123456";

    @BeforeEach
    void setUp() {

        repository = mock(RoomRepository.class);

        room = mock(Room.class);

        game = mock(GameState.class);

        night = new ParallelNightState(

                1,

                Clock.fixed(
                        Instant.now(),
                        ZoneOffset.UTC
                )
        );

        ParallelNightRulesService rulesService =
                new ParallelNightRulesService();

        ParallelNightActionService actionService =
                new ParallelNightActionService(
                        rulesService
                );

        service = new ParallelNightGameService(

                repository,

                rulesService,

                actionService
        );

        mafia = new Player("Mafia", true);

        silencer = new Player("Silencer", false);

        doctor = new Player("Doctor", false);

        detective = new Player("Detective", false);

        civilian = new Player("Civilian", false);

        civilian2 = new Player("Civilian2", false);

        players = List.of(

                mafia,

                silencer,

                doctor,

                detective,

                civilian,

                civilian2
        );

        when(repository.findByCode(CODE))
                .thenReturn(Optional.of(room));

        when(room.getPlayers())
                .thenReturn(players);

        when(game.getGameId()).thenReturn(GAME_ID);

        when(room.getGameState())
                .thenReturn(game);

        when(game.getPhase())
                .thenReturn(GamePhase.NIGHT);

        when(game.getRound())
                .thenReturn(1);

        when(game.getParallelNightState())
                .thenReturn(night);

        when(game.getPlayerRole(mafia.getId()))
                .thenReturn(Role.MAFIOSO);

        when(game.getPlayerRole(silencer.getId()))
                .thenReturn(Role.SILENCER);

        when(game.getPlayerRole(doctor.getId()))
                .thenReturn(Role.DOCTOR);

        when(game.getPlayerRole(detective.getId()))
                .thenReturn(Role.DETECTIVE);

        when(game.getPlayerRole(civilian.getId()))
                .thenReturn(Role.CIVILIAN);

        when(game.getPlayerRole(civilian2.getId()))
                .thenReturn(Role.CIVILIAN);

        for (Player player : players) {

            when(
                    room.findPlayerByToken(
                            player.getSessionToken()
                    )
            ).thenReturn(
                    Optional.of(player)
            );
        }
    }

    private ParallelNightResponse getState(
            Player player
    ) {

        return service.getNightAction(

                CODE,

                player.getSessionToken()
        );
    }

    private ParallelNightResponse submit(

            Player actor,

            ParallelNightActionType actionType,

            Player target

    ) {

        return service.submitNightAction(

                CODE,

                actor.getSessionToken(),

                new ParallelNightActionRequest(

                        GAME_ID,

                        actionType,

                        target.getId(),

                        1,

                        night.getMafiaVotingRound()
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
    void shouldReturnSameDeadlineForAllPlayers() {

        for (Player player : players) {

            ParallelNightResponse response =
                    getState(player);

            assertEquals(

                    night.getDeadline(),

                    response.deadline()
            );

            assertEquals(1, response.round());

            assertTrue(response.alive());

            assertTrue(response.canAct());
        }
    }

    @Test
    void shouldReturnDoctorAction() {

        ParallelNightResponse response =
                getState(doctor);

        assertEquals(
                1,
                response.actions().size()
        );

        assertEquals(

                ParallelNightActionType.HEAL,

                response.actions()
                        .getFirst()
                        .actionType()
        );
    }

    @Test
    void shouldReturnTwoActionsForSilencer() {

        ParallelNightResponse response =
                getState(silencer);

        assertEquals(
                2,
                response.actions().size()
        );

        assertEquals(

                List.of(

                        ParallelNightActionType.MAFIA_KILL,

                        ParallelNightActionType.SILENCE
                ),

                response.actions()
                        .stream()
                        .map(
                                ParallelNightResponse
                                        .ActionResponse::actionType
                        )
                        .toList()
        );
    }

    @Test
    void shouldExposeAllLivingSilenceTargetsWithoutExpandingMafiaKillTargets() {
        doctor.setAlive(false);

        ParallelNightResponse response = getState(silencer);
        var killTargets = response.actions().getFirst().availableTargets();
        var silenceTargets = response.actions().getLast().availableTargets();

        assertEquals(
                room.getPlayers().stream().filter(Player::isAlive).map(Player::getId).toList(),
                silenceTargets.stream().map(NightPlayerResponse::id).toList()
        );
        assertFalse(killTargets.stream().anyMatch(target ->
                target.id().equals(mafia.getId()) || target.id().equals(silencer.getId())
        ));
    }

    @Test
    void shouldReturnSuspicionActionForCivilian() {

        ParallelNightResponse response =
                getState(civilian);

        assertEquals(
                1,
                response.actions().size()
        );

        assertEquals(

                ParallelNightActionType.SUSPICION,

                response.actions()
                        .getFirst()
                        .actionType()
        );
    }

    @Test
    void shouldReturnNoActionsForEliminatedPlayer() {

        doctor.setAlive(false);

        ParallelNightResponse response =
                getState(doctor);

        assertFalse(response.alive());

        assertFalse(response.canAct());

        assertTrue(
                response.actions().isEmpty()
        );

        assertEquals(

                night.getDeadline(),

                response.deadline()
        );
    }

    @Test
    void shouldReturnOnlyOwnSelectedTarget() {

        submit(

                civilian,

                ParallelNightActionType.SUSPICION,

                mafia
        );

        ParallelNightResponse ownState =
                getState(civilian);

        ParallelNightResponse otherState =
                getState(civilian2);

        assertEquals(

                mafia.getId(),

                ownState.actions()
                        .getFirst()
                        .selectedTargetId()
        );

        assertNull(

                otherState.actions()
                        .getFirst()
                        .selectedTargetId()
        );
    }

    @Test
    void shouldAcceptBothSilencerActions() {

        submit(

                silencer,

                ParallelNightActionType.MAFIA_KILL,

                civilian
        );

        ParallelNightResponse response = submit(

                silencer,

                ParallelNightActionType.SILENCE,

                detective
        );

        assertEquals(

                civilian.getId(),

                response.actions()
                        .get(0)
                        .selectedTargetId()
        );

        assertEquals(

                detective.getId(),

                response.actions()
                        .get(1)
                        .selectedTargetId()
        );
    }

    @Test
    void shouldAllowChangingSelectedTarget() {

        submit(

                doctor,

                ParallelNightActionType.HEAL,

                civilian
        );

        ParallelNightResponse response = submit(

                doctor,

                ParallelNightActionType.HEAL,

                civilian2
        );

        assertEquals(

                civilian2.getId(),

                response.actions()
                        .getFirst()
                        .selectedTargetId()
        );

        assertEquals(

                night.getDeadline(),

                response.deadline()
        );
    }

    @Test
    void shouldRejectMissingSessionToken() {

        assertStatus(

                401,

                () -> service.getNightAction(
                        CODE,
                        null
                )
        );
    }

    @Test
    void shouldRejectInvalidSessionToken() {

        assertStatus(

                401,

                () -> service.getNightAction(
                        CODE,
                        "invalid-token"
                )
        );
    }

    @Test
    void shouldRejectUnknownRoom() {

        when(repository.findByCode("999999"))
                .thenReturn(Optional.empty());

        assertStatus(

                404,

                () -> service.getNightAction(

                        "999999",

                        doctor.getSessionToken()
                )
        );
    }

    @Test
    void shouldRejectActionsOutsideNightPhase() {

        when(game.getPhase())
                .thenReturn(GamePhase.DISCUSSION);

        assertStatus(

                409,

                () -> getState(doctor)
        );

        assertStatus(

                409,

                () -> submit(

                        doctor,

                        ParallelNightActionType.HEAL,

                        civilian
                )
        );
    }
}