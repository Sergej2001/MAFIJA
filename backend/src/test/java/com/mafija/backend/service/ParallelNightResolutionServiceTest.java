package com.mafija.backend.service;

import com.mafija.backend.model.*;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ParallelNightResolutionServiceTest {

    private ParallelNightResolutionService service;

    private Room room;

    private GameState game;

    private ParallelNightState night;

    private Player mafia;

    private Player silencer;

    private Player doctor;

    private Player detective;

    private Player bodyguard;

    private Player civilian;

    private Player civilian2;

    private List<Player> players;

    @BeforeEach
    void setUp() {

        service =
                new ParallelNightResolutionService();

        room = mock(Room.class);

        game = mock(GameState.class);

        night = mock(ParallelNightState.class);

        mafia = new Player("Mafia", true);

        silencer = new Player("Silencer", false);

        doctor = new Player("Doctor", false);

        detective = new Player("Detective", false);

        bodyguard = new Player("Bodyguard", false);

        civilian = new Player("Civilian", false);

        civilian2 = new Player("Civilian2", false);

        players = List.of(

                mafia,

                silencer,

                doctor,

                detective,

                bodyguard,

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

        when(night.getRound())
                .thenReturn(1);

        when(night.isCompleted())
                .thenReturn(true);

        when(game.getPlayerRole(mafia.getId()))
                .thenReturn(Role.MAFIOSO);

        when(game.getPlayerRole(silencer.getId()))
                .thenReturn(Role.SILENCER);

        when(game.getPlayerRole(doctor.getId()))
                .thenReturn(Role.DOCTOR);

        when(game.getPlayerRole(detective.getId()))
                .thenReturn(Role.DETECTIVE);

        when(game.getPlayerRole(bodyguard.getId()))
                .thenReturn(Role.BODYGUARD);

        when(game.getPlayerRole(civilian.getId()))
                .thenReturn(Role.CIVILIAN);

        when(game.getPlayerRole(civilian2.getId()))
                .thenReturn(Role.CIVILIAN);

        when(night.getActionsByType(
                any(ParallelNightActionType.class)
        )).thenReturn(Map.of());
    }

    private void attack(Player target) {

        when(night.getMafiaTarget())
                .thenReturn(target.getId());
    }

    private void action(

            ParallelNightActionType type,

            Player actor,

            Player target

    ) {

        when(night.getActionsByType(type))
                .thenReturn(
                        Map.of(
                                actor.getId(),
                                target.getId()
                        )
                );
    }

    private NightResult captureResult() {

        ArgumentCaptor<NightResult> captor =
                ArgumentCaptor.forClass(
                        NightResult.class
                );

        verify(game).completeParallelNight(

                captor.capture(),

                nullable(InvestigationResult.class),
                eq(List.of()),
                eq(List.of())
        );

        return captor.getValue();
    }

    private InvestigationResult captureInvestigation() {

        ArgumentCaptor<InvestigationResult> captor =
                ArgumentCaptor.forClass(
                        InvestigationResult.class
                );

        verify(game).completeParallelNight(

                any(NightResult.class),

                captor.capture(),
                eq(List.of()),
                eq(List.of())
        );

        return captor.getValue();
    }

    @Test
    void shouldNotResolveBeforeGameStarts() {

        when(room.getGameState())
                .thenReturn(null);

        assertFalse(
                service.resolveNight(room)
        );
    }

    @Test
    void shouldNotResolveOutsideNight() {

        when(game.getPhase())
                .thenReturn(GamePhase.DISCUSSION);

        assertFalse(
                service.resolveNight(room)
        );

        verify(game, never())
                .completeParallelNight(
                        any(),
                        any(),
                        eq(List.of()),
                        eq(List.of())
                );
    }

    @Test
    void shouldNotResolveActiveNight() {

        when(night.isCompleted())
                .thenReturn(false);

        assertFalse(
                service.resolveNight(room)
        );

        assertTrue(
                players.stream()
                        .allMatch(Player::isAlive)
        );
    }

    @Test
    void shouldNotResolveNightFromWrongRound() {

        when(night.getRound())
                .thenReturn(2);

        assertFalse(
                service.resolveNight(room)
        );
    }

    @Test
    void shouldEliminateMafiaTarget() {

        attack(civilian);

        assertTrue(
                service.resolveNight(room)
        );

        assertFalse(civilian.isAlive());

        NightResult result = captureResult();

        assertEquals(
                List.of(civilian.getId()),
                result.eliminatedPlayerIds()
        );

        assertEquals(1, result.round());
    }

    @Test
    void shouldSaveVictimWhenDoctorHealsTarget() {

        attack(civilian);

        action(

                ParallelNightActionType.HEAL,

                doctor,

                civilian
        );

        assertTrue(
                service.resolveNight(room)
        );

        assertTrue(civilian.isAlive());

        assertTrue(
                captureResult()
                        .eliminatedPlayerIds()
                        .isEmpty()
        );
    }

    @Test
    void shouldEliminateVictimWhenDoctorHealsSomeoneElse() {

        attack(civilian);

        action(

                ParallelNightActionType.HEAL,

                doctor,

                civilian2
        );

        assertTrue(
                service.resolveNight(room)
        );

        assertFalse(civilian.isAlive());

        assertTrue(civilian2.isAlive());
    }

    @Test
    void shouldSacrificeBodyguardToSaveVictim() {

        attack(civilian);

        action(

                ParallelNightActionType.PROTECT,

                bodyguard,

                civilian
        );

        assertTrue(
                service.resolveNight(room)
        );

        assertTrue(civilian.isAlive());

        assertFalse(bodyguard.isAlive());

        assertEquals(

                List.of(bodyguard.getId()),

                captureResult()
                        .eliminatedPlayerIds()
        );
    }

    @Test
    void shouldGiveDoctorPriorityOverBodyguard() {

        attack(civilian);

        action(

                ParallelNightActionType.HEAL,

                doctor,

                civilian
        );

        action(

                ParallelNightActionType.PROTECT,

                bodyguard,

                civilian
        );

        assertTrue(
                service.resolveNight(room)
        );

        assertTrue(civilian.isAlive());

        assertTrue(bodyguard.isAlive());

        assertTrue(
                captureResult()
                        .eliminatedPlayerIds()
                        .isEmpty()
        );
    }

    @Test
    void shouldResolveNightWithoutMafiaTarget() {

        assertTrue(
                service.resolveNight(room)
        );

        assertTrue(
                captureResult()
                        .eliminatedPlayerIds()
                        .isEmpty()
        );

        assertTrue(
                players.stream()
                        .allMatch(Player::isAlive)
        );
    }

    @Test
    void shouldAllowDoctorToHealHimself() {

        attack(doctor);

        action(

                ParallelNightActionType.HEAL,

                doctor,

                doctor
        );

        assertTrue(
                service.resolveNight(room)
        );

        assertTrue(doctor.isAlive());
    }

    @Test
    void shouldReturnPositiveInvestigationForMafia() {

        action(

                ParallelNightActionType.INVESTIGATE,

                detective,

                mafia
        );

        assertTrue(
                service.resolveNight(room)
        );

        InvestigationResult result =
                captureInvestigation();

        assertNotNull(result);

        assertEquals(
                detective.getId(),
                result.detectiveId()
        );

        assertEquals(
                mafia.getId(),
                result.targetId()
        );

        assertTrue(result.mafia());

        assertEquals(1, result.round());
    }

    @Test
    void shouldReturnNegativeInvestigationForCivilian() {

        action(

                ParallelNightActionType.INVESTIGATE,

                detective,

                civilian
        );

        assertTrue(
                service.resolveNight(room)
        );

        InvestigationResult result =
                captureInvestigation();

        assertNotNull(result);

        assertFalse(result.mafia());
    }

    @Test
    void shouldReturnNegativeInvestigationForSilencer() {
        action(ParallelNightActionType.INVESTIGATE, detective, silencer);

        assertTrue(service.resolveNight(room));

        InvestigationResult result = captureInvestigation();
        assertEquals(silencer.getId(), result.targetId());
        assertFalse(result.mafia());
    }

    @Test
    void shouldReturnPositiveInvestigationAfterSilencerBecomesMafioso() {
        GameState roles = new GameState(
                List.of(mafia, silencer, detective, civilian),
                List.of(Role.MAFIOSO, Role.SILENCER, Role.DETECTIVE, Role.CIVILIAN)
        );
        mafia.setAlive(false);
        assertTrue(roles.updateSilencerRole(List.of(mafia, silencer, detective, civilian)));
        when(game.getPlayerRole(silencer.getId()))
                .thenReturn(roles.getPlayerRole(silencer.getId()));
        action(ParallelNightActionType.INVESTIGATE, detective, silencer);

        assertTrue(service.resolveNight(room));

        InvestigationResult result = captureInvestigation();
        assertEquals(silencer.getId(), result.targetId());
        assertTrue(result.mafia());
    }

    @Test
    void shouldResolveInvestigationEvenIfDetectiveDies() {
        attack(detective);
        action(ParallelNightActionType.INVESTIGATE, detective, mafia);

        assertTrue(service.resolveNight(room));

        assertFalse(detective.isAlive());
        assertTrue(captureInvestigation().mafia());
    }

    @Test
    void shouldSilenceSelf() {
        assertSilenceResolved(silencer);
    }

    @Test
    void shouldSilenceMafiaPartner() {
        assertSilenceResolved(mafia);
    }

    @Test
    void shouldSilenceOtherLivingPlayer() {
        assertSilenceResolved(civilian);
    }

    private void assertSilenceResolved(Player target) {
        action(ParallelNightActionType.SILENCE, silencer, target);

        assertTrue(service.resolveNight(room));

        assertEquals(target.getId(), captureResult().silencedPlayerId());
    }

    @Test
    void shouldIgnoreSilenceTargetEliminatedBeforeResolution() {
        civilian.setAlive(false);
        action(ParallelNightActionType.SILENCE, silencer, civilian);

        assertTrue(service.resolveNight(room));

        assertNull(captureResult().silencedPlayerId());
    }

    @Test
    void shouldNotSilenceEliminatedPlayer() {

        attack(civilian);

        action(

                ParallelNightActionType.SILENCE,

                silencer,

                civilian
        );

        assertTrue(
                service.resolveNight(room)
        );

        assertFalse(civilian.isAlive());

        assertNull(
                captureResult()
                        .silencedPlayerId()
        );
    }

    @Test
    void shouldIgnoreActionsFromPreviouslyEliminatedPlayer() {

        doctor.setAlive(false);

        attack(civilian);

        action(

                ParallelNightActionType.HEAL,

                doctor,

                civilian
        );

        assertTrue(
                service.resolveNight(room)
        );

        assertFalse(civilian.isAlive());
    }

    @Test
    void shouldIgnoreCivilianSuspicion() {

        action(

                ParallelNightActionType.SUSPICION,

                civilian,

                mafia
        );

        assertTrue(
                service.resolveNight(room)
        );

        NightResult result = captureResult();

        assertTrue(
                result.eliminatedPlayerIds()
                        .isEmpty()
        );

        assertNull(
                result.silencedPlayerId()
        );

        assertTrue(mafia.isAlive());
    }

    @Test
    void shouldUpdateSilencerRole() {

        attack(civilian);

        assertTrue(
                service.resolveNight(room)
        );

        verify(game)
                .updateSilencerRole(players);
    }

    @Test
    void shouldRejectMafiaTargetingMafiaDuringResolution() {

        attack(silencer);

        assertTrue(
                service.resolveNight(room)
        );

        assertTrue(silencer.isAlive());

        assertTrue(
                captureResult()
                        .eliminatedPlayerIds()
                        .isEmpty()
        );
    }

    @Test
    void shouldNotResolveNightTwice() {

        doAnswer(invocation -> {

            when(game.getPhase())
                    .thenReturn(GamePhase.DAY_RESULTS);

            return null;

        }).when(game).completeParallelNight(

                any(NightResult.class),

                nullable(InvestigationResult.class),
                eq(List.of()),
                eq(List.of())
        );

        assertTrue(
                service.resolveNight(room)
        );

        assertFalse(
                service.resolveNight(room)
        );

        verify(game, times(1))
                .completeParallelNight(

                        any(NightResult.class),

                        nullable(InvestigationResult.class),
                        eq(List.of()),
                        eq(List.of())
                );
    }
}