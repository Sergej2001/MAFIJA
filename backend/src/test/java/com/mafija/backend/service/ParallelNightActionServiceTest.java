package com.mafija.backend.service;

import com.mafija.backend.model.*;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ParallelNightActionServiceTest {

    private ParallelNightActionService service;

    private Room room;

    private GameState game;

    private ParallelNightState night;

    private MutableClock clock;

    private Player mafia;

    private Player silencer;

    private Player doctor;

    private Player detective;

    private Player civilian;

    private Player civilian2;

    private List<Player> players;

    @BeforeEach
    void setUp() {

        service = new ParallelNightActionService(
                new ParallelNightRulesService()
        );

        clock = new MutableClock();

        night = new ParallelNightState(
                1,
                clock
        );

        room = mock(Room.class);

        game = mock(GameState.class);

        mafia = new Player(
                "Mafia",
                true
        );

        silencer = new Player(
                "Silencer",
                false
        );

        doctor = new Player(
                "Doctor",
                false
        );

        detective = new Player(
                "Detective",
                false
        );

        civilian = new Player(
                "Civilian",
                false
        );

        civilian2 = new Player(
                "Civilian2",
                false
        );

        players = List.of(

                mafia,

                silencer,

                doctor,

                detective,

                civilian,

                civilian2
        );

        when(room.getGameState())
                .thenReturn(game);

        when(room.getPlayers())
                .thenReturn(players);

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
    }

    private void submit(

            Player actor,

            ParallelNightActionType actionType,

            Player target

    ) {

        service.submitAction(

                room,

                actor,

                actionType,

                target.getId(),

                1,

                night.getMafiaVotingRound()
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
    void shouldAcceptMafiaAction() {

        submit(

                mafia,

                ParallelNightActionType.MAFIA_KILL,

                civilian
        );

        assertEquals(

                civilian.getId(),

                night.getSelectedTarget(

                        mafia.getId(),

                        ParallelNightActionType.MAFIA_KILL
                )
        );
    }

    @Test
    void shouldAcceptDoctorBeforeMafia() {

        submit(

                doctor,

                ParallelNightActionType.HEAL,

                civilian
        );

        assertEquals(

                civilian.getId(),

                night.getSelectedTarget(

                        doctor.getId(),

                        ParallelNightActionType.HEAL
                )
        );
    }

    @Test
    void shouldAllowSilencerTwoActions() {

        submit(

                silencer,

                ParallelNightActionType.MAFIA_KILL,

                civilian
        );

        submit(

                silencer,

                ParallelNightActionType.SILENCE,

                detective
        );

        assertEquals(

                2,

                night.getPlayerActions(
                        silencer.getId()
                ).size()
        );
    }

    @Test
    void shouldAllowCivilianSuspicion() {

        submit(

                civilian,

                ParallelNightActionType.SUSPICION,

                mafia
        );

        assertEquals(

                mafia.getId(),

                night.getSelectedTarget(

                        civilian.getId(),

                        ParallelNightActionType.SUSPICION
                )
        );
    }

    @Test
    void shouldAllowChangingAction() {

        submit(

                doctor,

                ParallelNightActionType.HEAL,

                civilian
        );

        submit(

                doctor,

                ParallelNightActionType.HEAL,

                civilian2
        );

        assertEquals(

                civilian2.getId(),

                night.getSelectedTarget(

                        doctor.getId(),

                        ParallelNightActionType.HEAL
                )
        );
    }

    @Test
    void shouldRejectActionBeforeGameStarts() {

        when(room.getGameState())
                .thenReturn(null);

        assertStatus(409, () -> submit(

                mafia,

                ParallelNightActionType.MAFIA_KILL,

                civilian
        ));
    }

    @Test
    void shouldRejectActionOutsideNight() {

        when(game.getPhase())
                .thenReturn(GamePhase.DISCUSSION);

        assertStatus(409, () -> submit(

                mafia,

                ParallelNightActionType.MAFIA_KILL,

                civilian
        ));
    }

    @Test
    void shouldRejectActionFromWrongRound() {

        assertStatus(409, () ->

                service.submitAction(

                        room,

                        mafia,

                        ParallelNightActionType.MAFIA_KILL,

                        civilian.getId(),

                        2,

                        1
                )
        );
    }

    @Test
    void shouldRejectWrongMafiaVotingRound() {

        assertStatus(409, () ->

                service.submitAction(

                        room,

                        mafia,

                        ParallelNightActionType.MAFIA_KILL,

                        civilian.getId(),

                        1,

                        2
                )
        );
    }

    @Test
    void shouldRejectActionAfterDeadline() {

        clock.advanceSeconds(30);

        assertStatus(409, () -> submit(

                doctor,

                ParallelNightActionType.HEAL,

                civilian
        ));
    }

    @Test
    void shouldRejectEliminatedPlayer() {

        doctor.setAlive(false);

        assertStatus(403, () -> submit(

                doctor,

                ParallelNightActionType.HEAL,

                civilian
        ));
    }

    @Test
    void shouldRejectPlayerOutsideRoom() {

        Player stranger = new Player(
                "Stranger",
                false
        );

        assertStatus(403, () -> submit(

                stranger,

                ParallelNightActionType.HEAL,

                civilian
        ));
    }

    @Test
    void shouldRejectUnauthorizedRoleAction() {

        assertStatus(403, () -> submit(

                civilian,

                ParallelNightActionType.MAFIA_KILL,

                doctor
        ));

        assertTrue(

                night.getPlayerActions(
                        civilian.getId()
                ).isEmpty()
        );
    }

    @Test
    void shouldRejectMafiaTeammateAsTarget() {

        assertStatus(400, () -> submit(

                mafia,

                ParallelNightActionType.MAFIA_KILL,

                silencer
        ));
    }

    @Test
    void shouldRejectEliminatedTarget() {

        civilian.setAlive(false);

        assertStatus(400, () -> submit(

                mafia,

                ParallelNightActionType.MAFIA_KILL,

                civilian
        ));
    }

    @Test
    void shouldRejectUnknownTarget() {

        assertStatus(400, () ->

                service.submitAction(

                        room,

                        doctor,

                        ParallelNightActionType.HEAL,

                        UUID.randomUUID(),

                        1,

                        1
                )
        );
    }

    @Test
    void shouldRejectNullActionType() {

        assertStatus(400, () ->

                service.submitAction(

                        room,

                        doctor,

                        null,

                        civilian.getId(),

                        1,

                        1
                )
        );
    }

    @Test
    void shouldRejectNullTarget() {

        assertStatus(400, () ->

                service.submitAction(

                        room,

                        doctor,

                        ParallelNightActionType.HEAL,

                        null,

                        1,

                        1
                )
        );
    }

    @Test
    void shouldNotResolveNightBeforeDeadline() {

        submit(

                mafia,

                ParallelNightActionType.MAFIA_KILL,

                civilian
        );

        submit(

                silencer,

                ParallelNightActionType.MAFIA_KILL,

                civilian
        );

        assertFalse(
                service.processDeadline(room)
        );

        assertFalse(night.isCompleted());
    }

    @Test
    void shouldResolveNightAfterDeadline() {

        submit(

                mafia,

                ParallelNightActionType.MAFIA_KILL,

                civilian
        );

        submit(

                silencer,

                ParallelNightActionType.MAFIA_KILL,

                civilian
        );

        clock.advanceSeconds(30);

        assertTrue(
                service.processDeadline(room)
        );

        assertTrue(night.isCompleted());

        assertEquals(

                civilian.getId(),

                night.getMafiaTarget()
        );
    }

    @Test
    void shouldStartRunoffWhenMafiaVotesAreTied() {

        submit(

                mafia,

                ParallelNightActionType.MAFIA_KILL,

                civilian
        );

        submit(

                silencer,

                ParallelNightActionType.MAFIA_KILL,

                civilian2
        );

        clock.advanceSeconds(30);

        assertTrue(
                service.processDeadline(room)
        );

        assertFalse(night.isCompleted());

        assertEquals(

                2,

                night.getMafiaVotingRound()
        );
    }

    @Test
    void shouldIgnoreEliminatedMafiaVotes() {

        submit(

                mafia,

                ParallelNightActionType.MAFIA_KILL,

                civilian
        );

        submit(

                silencer,

                ParallelNightActionType.MAFIA_KILL,

                civilian2
        );

        silencer.setAlive(false);

        clock.advanceSeconds(30);

        assertTrue(
                service.processDeadline(room)
        );

        assertTrue(night.isCompleted());

        assertEquals(

                civilian.getId(),

                night.getMafiaTarget()
        );
    }

    @Test
    void shouldResolveNightWithoutMafiaVotes() {

        submit(

                civilian,

                ParallelNightActionType.SUSPICION,

                mafia
        );

        clock.advanceSeconds(30);

        assertTrue(
                service.processDeadline(room)
        );

        assertTrue(night.isCompleted());

        assertNull(night.getMafiaTarget());
    }

    @Test
    void shouldNotProcessDeadlineOutsideNight() {

        clock.advanceSeconds(30);

        when(game.getPhase())
                .thenReturn(GamePhase.DISCUSSION);

        assertFalse(
                service.processDeadline(room)
        );

        assertFalse(night.isCompleted());
    }

    @Test
    void shouldNotResolveCompletedNightTwice() {

        clock.advanceSeconds(30);

        assertTrue(
                service.processDeadline(room)
        );

        assertFalse(
                service.processDeadline(room)
        );
    }

    @Test
    void shouldAllowOtherActionsDuringMafiaRunoff() {

        submit(

                mafia,

                ParallelNightActionType.MAFIA_KILL,

                civilian
        );

        submit(

                silencer,

                ParallelNightActionType.MAFIA_KILL,

                civilian2
        );

        submit(

                doctor,

                ParallelNightActionType.HEAL,

                civilian
        );

        clock.advanceSeconds(30);

        service.processDeadline(room);

        submit(

                doctor,

                ParallelNightActionType.HEAL,

                civilian2
        );

        assertEquals(

                civilian2.getId(),

                night.getSelectedTarget(

                        doctor.getId(),

                        ParallelNightActionType.HEAL
                )
        );
    }

    @Test
    void shouldCreateParallelNightWhenAllPlayersAreReady() {

        GameState realGame = new GameState(

                players,

                List.of(
                        Role.MAFIOSO,
                        Role.SILENCER,
                        Role.DOCTOR,
                        Role.DETECTIVE,
                        Role.CIVILIAN,
                        Role.CIVILIAN
                )
        );

        assertNull(
                realGame.getParallelNightState()
        );

        for (Player player : players) {

            realGame.markPlayerReady(
                    player.getId()
            );
        }

        assertEquals(

                GamePhase.NIGHT,

                realGame.getPhase()
        );

        assertNotNull(
                realGame.getParallelNightState()
        );

        assertEquals(

                1,

                realGame.getParallelNightState()
                        .getRound()
        );
    }

    private static class MutableClock
            extends Clock {

        private Instant current =
                Instant.parse(
                        "2026-01-01T12:00:00Z"
                );

        public void advanceSeconds(
                long seconds
        ) {

            current = current.plusSeconds(
                    seconds
            );
        }

        @Override
        public Instant instant() {

            return current;
        }

        @Override
        public ZoneId getZone() {

            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(
                ZoneId zone
        ) {

            return Clock.fixed(
                    current,
                    zone
            );
        }
    }
}