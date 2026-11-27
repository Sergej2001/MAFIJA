package com.mafija.backend.service;

import com.mafija.backend.model.*;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ParallelNightRulesServiceTest {

    private ParallelNightRulesService service;

    private GameState game;

    private ParallelNightState night;

    private Player mafia;

    private Player silencer;

    private Player doctor;

    private Player detective;

    private Player bodyguard;

    private Player civilian;

    private Player mayor;

    private Player jester;

    private List<Player> players;

    @BeforeEach
    void setUp() {

        service =
                new ParallelNightRulesService();

        game = mock(GameState.class);

        night = mock(ParallelNightState.class);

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

        bodyguard = new Player(
                "Bodyguard",
                false
        );

        civilian = new Player(
                "Civilian",
                false
        );

        mayor = new Player(
                "Mayor",
                false
        );

        jester = new Player(
                "Jester",
                false
        );

        players = List.of(

                mafia,

                silencer,

                doctor,

                detective,

                bodyguard,

                civilian,

                mayor,

                jester
        );

        when(game.getPhase())
                .thenReturn(GamePhase.NIGHT);

        when(game.getRound())
                .thenReturn(1);

        when(night.getRound())
                .thenReturn(1);

        when(night.isCompleted())
                .thenReturn(false);

        when(night.isExpired())
                .thenReturn(false);

        when(night.isMafiaRunoff())
                .thenReturn(false);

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

        when(game.getPlayerRole(mayor.getId()))
                .thenReturn(Role.MAYOR);

        when(game.getPlayerRole(jester.getId()))
                .thenReturn(Role.JESTER);
    }

    private List<ParallelNightActionType>
    actions(Player actor) {

        return service.getAvailableActions(
                game,
                actor
        );
    }

    private List<Player> targets(

            Player actor,

            ParallelNightActionType actionType

    ) {

        return service.getAvailableTargets(

                game,

                night,

                actor,

                actionType,

                players
        );
    }

    private boolean allowed(

            Player actor,

            ParallelNightActionType actionType,

            Player target

    ) {

        return service.isActionAllowed(

                game,

                night,

                actor,

                actionType,

                target.getId(),

                players
        );
    }

    @Test
    void shouldAllowMafiaKillAction() {

        assertEquals(

                List.of(
                        ParallelNightActionType.MAFIA_KILL
                ),

                actions(mafia)
        );
    }

    @Test
    void shouldAllowSilencerTwoActions() {

        assertEquals(

                List.of(
                        ParallelNightActionType.MAFIA_KILL,
                        ParallelNightActionType.SILENCE
                ),

                actions(silencer)
        );
    }

    @Test
    void shouldAllowDoctorHealAction() {

        assertEquals(

                List.of(
                        ParallelNightActionType.HEAL
                ),

                actions(doctor)
        );
    }

    @Test
    void shouldAllowDetectiveInvestigation() {

        assertEquals(

                List.of(
                        ParallelNightActionType.INVESTIGATE
                ),

                actions(detective)
        );
    }

    @Test
    void shouldAllowBodyguardProtection() {

        assertEquals(

                List.of(
                        ParallelNightActionType.PROTECT
                ),

                actions(bodyguard)
        );
    }

    @Test
    void shouldAllowSuspicionForCivilian() {

        assertEquals(

                List.of(
                        ParallelNightActionType.SUSPICION
                ),

                actions(civilian)
        );
    }

    @Test
    void shouldAllowSuspicionForMayor() {

        assertEquals(

                List.of(
                        ParallelNightActionType.SUSPICION
                ),

                actions(mayor)
        );
    }

    @Test
    void shouldAllowSuspicionForJester() {

        assertEquals(

                List.of(
                        ParallelNightActionType.SUSPICION
                ),

                actions(jester)
        );
    }

    @Test
    void shouldRejectMafiaTargetingTeammate() {

        assertFalse(

                allowed(
                        mafia,
                        ParallelNightActionType.MAFIA_KILL,
                        silencer
                )
        );

        assertFalse(

                allowed(
                        mafia,
                        ParallelNightActionType.MAFIA_KILL,
                        mafia
                )
        );

        assertTrue(

                allowed(
                        mafia,
                        ParallelNightActionType.MAFIA_KILL,
                        civilian
                )
        );
    }

    @Test
    void shouldAllowSilencingSelfMafiaTeammateAndOtherLivingPlayer() {
        assertTrue(allowed(silencer, ParallelNightActionType.SILENCE, silencer));
        assertTrue(allowed(silencer, ParallelNightActionType.SILENCE, mafia));
        assertTrue(allowed(silencer, ParallelNightActionType.SILENCE, detective));
    }

    @Test
    void shouldRejectSilencingEliminatedPlayer() {
        civilian.setAlive(false);

        assertFalse(allowed(silencer, ParallelNightActionType.SILENCE, civilian));
    }

    @Test
    void shouldAllowDetectiveToInvestigateSilencer() {
        assertTrue(allowed(detective, ParallelNightActionType.INVESTIGATE, silencer));
    }

    @Test
    void shouldAllowDoctorToHealAnyLivingPlayer() {

        assertTrue(

                allowed(
                        doctor,
                        ParallelNightActionType.HEAL,
                        doctor
                )
        );

        assertTrue(

                allowed(
                        doctor,
                        ParallelNightActionType.HEAL,
                        civilian
                )
        );

        assertTrue(

                allowed(
                        doctor,
                        ParallelNightActionType.HEAL,
                        mafia
                )
        );

        assertEquals(

                players.size(),

                targets(
                        doctor,
                        ParallelNightActionType.HEAL
                ).size()
        );
    }

    @Test
    void shouldRejectDetectiveInvestigatingHimself() {

        assertFalse(

                allowed(
                        detective,
                        ParallelNightActionType.INVESTIGATE,
                        detective
                )
        );

        assertTrue(

                allowed(
                        detective,
                        ParallelNightActionType.INVESTIGATE,
                        mafia
                )
        );

        assertTrue(

                allowed(
                        detective,
                        ParallelNightActionType.INVESTIGATE,
                        civilian
                )
        );
    }

    @Test
    void shouldRejectBodyguardProtectingHimself() {

        assertFalse(

                allowed(
                        bodyguard,
                        ParallelNightActionType.PROTECT,
                        bodyguard
                )
        );

        assertTrue(

                allowed(
                        bodyguard,
                        ParallelNightActionType.PROTECT,
                        doctor
                )
        );
    }

    @Test
    void shouldRejectSuspicionOfSelf() {

        assertFalse(

                allowed(
                        civilian,
                        ParallelNightActionType.SUSPICION,
                        civilian
                )
        );

        assertTrue(

                allowed(
                        civilian,
                        ParallelNightActionType.SUSPICION,
                        mafia
                )
        );
    }

    @Test
    void shouldRejectActionFromEliminatedPlayer() {

        doctor.setAlive(false);

        assertTrue(
                actions(doctor).isEmpty()
        );

        assertTrue(

                targets(
                        doctor,
                        ParallelNightActionType.HEAL
                ).isEmpty()
        );
    }

    @Test
    void shouldRejectEliminatedTarget() {

        civilian.setAlive(false);

        assertFalse(

                allowed(
                        mafia,
                        ParallelNightActionType.MAFIA_KILL,
                        civilian
                )
        );

        assertFalse(

                allowed(
                        doctor,
                        ParallelNightActionType.HEAL,
                        civilian
                )
        );

        assertFalse(

                allowed(
                        detective,
                        ParallelNightActionType.INVESTIGATE,
                        civilian
                )
        );
    }

    @Test
    void shouldRejectActionNotAssignedToRole() {

        assertFalse(

                allowed(
                        civilian,
                        ParallelNightActionType.MAFIA_KILL,
                        mafia
                )
        );

        assertFalse(

                allowed(
                        mafia,
                        ParallelNightActionType.HEAL,
                        civilian
                )
        );

        assertFalse(

                allowed(
                        doctor,
                        ParallelNightActionType.INVESTIGATE,
                        mafia
                )
        );
    }

    @Test
    void shouldRejectActionsOutsideNightPhase() {

        when(game.getPhase())
                .thenReturn(GamePhase.DISCUSSION);

        assertTrue(
                actions(mafia).isEmpty()
        );

        assertTrue(

                targets(
                        mafia,
                        ParallelNightActionType.MAFIA_KILL
                ).isEmpty()
        );
    }

    @Test
    void shouldRejectActionsAfterDeadline() {

        when(night.isExpired())
                .thenReturn(true);

        assertTrue(

                targets(
                        doctor,
                        ParallelNightActionType.HEAL
                ).isEmpty()
        );

        assertFalse(

                allowed(
                        doctor,
                        ParallelNightActionType.HEAL,
                        civilian
                )
        );
    }

    @Test
    void shouldRestrictMafiaTargetsDuringRunoff() {

        when(night.isMafiaRunoff())
                .thenReturn(true);

        when(night.getMafiaCandidates())
                .thenReturn(
                        Set.of(
                                civilian.getId(),
                                doctor.getId()
                        )
                );

        assertEquals(

                Set.of(civilian, doctor),

                Set.copyOf(
                        targets(
                                mafia,
                                ParallelNightActionType.MAFIA_KILL
                        )
                )
        );

        assertFalse(

                allowed(
                        mafia,
                        ParallelNightActionType.MAFIA_KILL,
                        detective
                )
        );

        assertTrue(

                allowed(
                        silencer,
                        ParallelNightActionType.MAFIA_KILL,
                        doctor
                )
        );
    }

    @Test
    void shouldNotRestrictOtherActionsDuringRunoff() {

        when(night.isMafiaRunoff())
                .thenReturn(true);

        when(night.getMafiaCandidates())
                .thenReturn(
                        Set.of(
                                civilian.getId(),
                                doctor.getId()
                        )
                );

        assertTrue(

                allowed(
                        doctor,
                        ParallelNightActionType.HEAL,
                        detective
                )
        );

        assertTrue(

                allowed(
                        silencer,
                        ParallelNightActionType.SILENCE,
                        bodyguard
                )
        );

        assertTrue(

                allowed(
                        detective,
                        ParallelNightActionType.INVESTIGATE,
                        mafia
                )
        );
    }

    @Test
    void shouldAllowOnlyMafiaKillAfterSilencerConversion() {

        when(game.getPlayerRole(silencer.getId()))
                .thenReturn(Role.MAFIOSO);

        assertEquals(

                List.of(
                        ParallelNightActionType.MAFIA_KILL
                ),

                actions(silencer)
        );

        assertFalse(

                allowed(
                        silencer,
                        ParallelNightActionType.SILENCE,
                        civilian
                )
        );
    }

    @Test
    void shouldRejectUnknownTarget() {

        assertFalse(

                service.isActionAllowed(

                        game,

                        night,

                        mafia,

                        ParallelNightActionType.MAFIA_KILL,

                        UUID.randomUUID(),

                        players
                )
        );
    }

    @Test
    void shouldRejectActionsWhenNightIsCompleted() {

        when(night.isCompleted())
                .thenReturn(true);

        assertTrue(

                targets(
                        mafia,
                        ParallelNightActionType.MAFIA_KILL
                ).isEmpty()
        );
    }

    @Test
    void shouldRejectActorOutsideRoom() {

        Player stranger =
                new Player("Stranger", false);

        when(game.getPlayerRole(stranger.getId()))
                .thenReturn(Role.DOCTOR);

        assertTrue(

                targets(
                        stranger,
                        ParallelNightActionType.HEAL
                ).isEmpty()
        );
    }

    @Test
    void shouldRejectNightFromWrongRound() {

        when(night.getRound())
                .thenReturn(2);

        assertTrue(

                targets(
                        doctor,
                        ParallelNightActionType.HEAL
                ).isEmpty()
        );
    }
}