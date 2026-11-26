package com.mafija.backend.service;

import com.mafija.backend.model.*;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class NightResolutionServiceTest {

    private final NightResolutionService service =
            new NightResolutionService();

    private final Player mafia =
            new Player("Marko", true);

    private final Player silencer =
            new Player("Nikola", false);

    private final Player doctor =
            new Player("Ana", false);

    private final Player detective =
            new Player("Stefan", false);

    private final Player bodyguard =
            new Player("Milica", false);

    private final Player civilian =
            new Player("Petar", false);

    private final List<Player> players = List.of(
            mafia,
            silencer,
            doctor,
            detective,
            bodyguard,
            civilian
    );

    private Room room;

    private GameState game;

    private NightState night;

    @BeforeEach
    void setUp() {

        game = new GameState(
                players,
                List.of(
                        Role.MAFIOSO,
                        Role.SILENCER,
                        Role.DOCTOR,
                        Role.DETECTIVE,
                        Role.BODYGUARD,
                        Role.CIVILIAN
                )
        );

        for (Player player : players) {

            game.markPlayerReady(
                    player.getId()
            );
        }

        night = game.getNightState();

        room = mock(Room.class);

        when(room.getGameState())
                .thenReturn(game);

        when(room.getPlayers())
                .thenReturn(players);
    }

    private void attack(Player target) {

        night.submitMafiaVote(
                mafia.getId(),
                target.getId()
        );

        night.submitMafiaVote(
                silencer.getId(),
                target.getId()
        );

        night.resolveMafiaVoting(
                Set.of(
                        mafia.getId(),
                        silencer.getId()
                )
        );
    }

    private void finishNight() {

        while (night.getStage()
                != NightStage.COMPLETED) {

            if (night.getStage()
                    == NightStage.MAFIA) {

                night.resolveMafiaVoting(
                        Set.of(
                                mafia.getId(),
                                silencer.getId()
                        )
                );

            } else {

                night.advanceStage();
            }
        }
    }

    @Test
    void shouldEliminateUnprotectedTarget() {

        attack(civilian);

        finishNight();

        NightResult result =
                service.resolveNight(room);

        assertFalse(civilian.isAlive());

        assertEquals(
                List.of(civilian.getId()),
                result.eliminatedPlayerIds()
        );
    }

    @Test
    void shouldSaveTargetProtectedByDoctor() {

        attack(civilian);

        night.advanceStage();

        night.submitHeal(
                civilian.getId()
        );

        finishNight();

        NightResult result =
                service.resolveNight(room);

        assertTrue(civilian.isAlive());

        assertTrue(
                result.eliminatedPlayerIds()
                        .isEmpty()
        );
    }

    @Test
    void shouldAllowDoctorToSaveHimself() {

        attack(doctor);

        night.advanceStage();

        night.submitHeal(
                doctor.getId()
        );

        finishNight();

        service.resolveNight(room);

        assertTrue(doctor.isAlive());
    }

    @Test
    void shouldSacrificeBodyguard() {

        attack(civilian);

        night.advanceStage();
        night.advanceStage();
        night.advanceStage();

        night.submitProtection(
                civilian.getId()
        );

        NightResult result =
                service.resolveNight(room);

        assertTrue(civilian.isAlive());

        assertFalse(bodyguard.isAlive());

        assertEquals(
                List.of(bodyguard.getId()),
                result.eliminatedPlayerIds()
        );
    }

    @Test
    void shouldPrioritizeDoctorOverBodyguard() {

        attack(civilian);

        night.advanceStage();

        night.submitHeal(
                civilian.getId()
        );

        night.advanceStage();

        night.submitProtection(
                civilian.getId()
        );

        NightResult result =
                service.resolveNight(room);

        assertTrue(civilian.isAlive());

        assertTrue(bodyguard.isAlive());

        assertTrue(
                result.eliminatedPlayerIds()
                        .isEmpty()
        );
    }

    @Test
    void shouldKeepEveryoneAliveWithoutAttack() {

        finishNight();

        NightResult result =
                service.resolveNight(room);

        assertTrue(
                players.stream()
                        .allMatch(Player::isAlive)
        );

        assertTrue(
                result.eliminatedPlayerIds()
                        .isEmpty()
        );
    }

    @Test
    void shouldSilenceLivingPlayer() {

        attack(civilian);

        night.submitSilence(
                doctor.getId()
        );

        finishNight();

        NightResult result =
                service.resolveNight(room);

        assertEquals(
                doctor.getId(),
                result.silencedPlayerId()
        );
    }

    @Test
    void shouldNotSilenceEliminatedPlayer() {

        attack(civilian);

        night.submitSilence(
                civilian.getId()
        );

        finishNight();

        NightResult result =
                service.resolveNight(room);

        assertFalse(civilian.isAlive());

        assertNull(result.silencedPlayerId());
    }

    @Test
    void shouldReturnPositiveMafiaInvestigation() {

        attack(civilian);

        night.advanceStage();
        night.advanceStage();

        night.submitInvestigation(
                silencer.getId()
        );

        finishNight();

        service.resolveNight(room);

        InvestigationResult result =
                game.getInvestigationResult(
                        detective.getId()
                );

        assertNotNull(result);

        assertTrue(result.mafia());

        assertEquals(
                silencer.getId(),
                result.targetId()
        );
    }

    @Test
    void shouldReturnNegativeMafiaInvestigation() {

        attack(civilian);

        night.advanceStage();
        night.advanceStage();

        night.submitInvestigation(
                doctor.getId()
        );

        finishNight();

        service.resolveNight(room);

        InvestigationResult result =
                game.getInvestigationResult(
                        detective.getId()
                );

        assertNotNull(result);

        assertFalse(result.mafia());
    }

    @Test
    void shouldHideInvestigationFromOtherPlayers() {

        attack(civilian);

        night.advanceStage();
        night.advanceStage();

        night.submitInvestigation(
                mafia.getId()
        );

        finishNight();

        service.resolveNight(room);

        assertNotNull(
                game.getInvestigationResult(
                        detective.getId()
                )
        );

        for (Player player : players) {

            if (!player.getId().equals(
                    detective.getId()
            )) {

                assertNull(
                        game.getInvestigationResult(
                                player.getId()
                        )
                );
            }
        }
    }

    @Test
    void shouldRemoveSilencerAbilityIfPartnerIsDead() {

        mafia.setAlive(false);

        finishNight();

        service.resolveNight(room);

        assertEquals(
                Role.MAFIOSO,
                game.getPlayerRole(
                        silencer.getId()
                )
        );
    }

    @Test
    void shouldTransitionToDayResults() {

        finishNight();

        service.resolveNight(room);

        assertEquals(
                GamePhase.DAY_RESULTS,
                game.getPhase()
        );

        assertNotNull(game.getNightResult());
    }

    @Test
    void shouldRejectResolutionBeforeNightIsCompleted() {

        assertThrows(
                IllegalStateException.class,
                () -> service.resolveNight(room)
        );
    }

    @Test
    void shouldRejectResolvingSameNightTwice() {

        finishNight();

        service.resolveNight(room);

        assertThrows(
                IllegalStateException.class,
                () -> service.resolveNight(room)
        );
    }
}