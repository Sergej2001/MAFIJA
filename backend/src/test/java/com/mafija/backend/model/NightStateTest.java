package com.mafija.backend.model;

import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class NightStateTest {

    private final UUID mafia1 = UUID.randomUUID();

    private final UUID mafia2 = UUID.randomUUID();

    private final UUID mafia3 = UUID.randomUUID();

    private final UUID ana = UUID.randomUUID();

    private final UUID stefan = UUID.randomUUID();

    private final UUID milica = UUID.randomUUID();

    @Test
    void shouldStartWithMafiaStage() {

        NightState night = new NightState(1);

        assertEquals(1, night.getRound());

        assertEquals(
                NightStage.MAFIA,
                night.getStage()
        );

        assertEquals(
                1,
                night.getMafiaVotingRound()
        );
    }

    @Test
    void shouldHaveThirtySecondDeadline() {

        Instant before = Instant.now();

        NightState night = new NightState(1);

        Instant after = Instant.now();

        assertFalse(
                night.getDeadline().isBefore(
                        before.plusSeconds(30)
                )
        );

        assertFalse(
                night.getDeadline().isAfter(
                        after.plusSeconds(30)
                )
        );
    }

    @Test
    void shouldSelectTargetWithMostVotes() {

        NightState night = new NightState(1);

        night.submitMafiaVote(mafia1, ana);
        night.submitMafiaVote(mafia2, ana);
        night.submitMafiaVote(mafia3, stefan);

        boolean resolved = night.resolveMafiaVoting(
                Set.of(mafia1, mafia2, mafia3)
        );

        assertTrue(resolved);

        assertEquals(
                ana,
                night.getMafiaTarget()
        );

        assertEquals(
                NightStage.SILENCER,
                night.getStage()
        );
    }

    @Test
    void shouldStartAnotherVotingRoundOnTie() {

        NightState night = new NightState(1);

        night.submitMafiaVote(mafia1, ana);
        night.submitMafiaVote(mafia2, stefan);

        boolean resolved = night.resolveMafiaVoting(
                Set.of(mafia1, mafia2)
        );

        assertFalse(resolved);

        assertEquals(
                NightStage.MAFIA,
                night.getStage()
        );

        assertEquals(
                2,
                night.getMafiaVotingRound()
        );

        assertTrue(
                night.getMafiaVotes().isEmpty()
        );

        assertEquals(
                Set.of(ana, stefan),
                night.getMafiaCandidates()
        );

        assertNull(night.getMafiaTarget());
    }

    @Test
    void shouldResolveSecondVotingRound() {

        NightState night = new NightState(1);

        night.submitMafiaVote(mafia1, ana);
        night.submitMafiaVote(mafia2, stefan);

        night.resolveMafiaVoting(
                Set.of(mafia1, mafia2)
        );

        night.submitMafiaVote(mafia1, stefan);
        night.submitMafiaVote(mafia2, stefan);

        assertTrue(
                night.resolveMafiaVoting(
                        Set.of(mafia1, mafia2)
                )
        );

        assertEquals(
                stefan,
                night.getMafiaTarget()
        );
    }

    @Test
    void shouldRejectTargetOutsideRunoffCandidates() {

        NightState night = new NightState(1);

        night.submitMafiaVote(mafia1, ana);
        night.submitMafiaVote(mafia2, stefan);

        night.resolveMafiaVoting(
                Set.of(mafia1, mafia2)
        );

        assertThrows(
                IllegalArgumentException.class,
                () -> night.submitMafiaVote(
                        mafia1,
                        milica
                )
        );
    }

    @Test
    void shouldAllowChangingMafiaVote() {

        NightState night = new NightState(1);

        night.submitMafiaVote(mafia1, ana);

        night.submitMafiaVote(mafia1, stefan);

        assertEquals(
                1,
                night.getMafiaVotes().size()
        );

        assertEquals(
                stefan,
                night.getMafiaVotes().get(mafia1)
        );
    }

    @Test
    void shouldIgnoreIneligibleVoter() {

        NightState night = new NightState(1);

        night.submitMafiaVote(mafia1, ana);

        night.submitMafiaVote(mafia2, stefan);

        night.resolveMafiaVoting(
                Set.of(mafia1)
        );

        assertEquals(
                ana,
                night.getMafiaTarget()
        );
    }

    @Test
    void shouldSkipMafiaKillWithoutVotes() {

        NightState night = new NightState(1);

        assertTrue(
                night.resolveMafiaVoting(
                        Set.of(mafia1, mafia2)
                )
        );

        assertNull(night.getMafiaTarget());

        assertEquals(
                NightStage.SILENCER,
                night.getStage()
        );
    }

    @Test
    void shouldStoreSilencedPlayer() {

        NightState night = new NightState(1);

        night.advanceStage();

        night.submitSilence(ana);

        assertEquals(
                ana,
                night.getSilencedPlayer()
        );

        assertEquals(
                NightStage.DOCTOR,
                night.getStage()
        );
    }

    @Test
    void shouldStoreHealedPlayer() {

        NightState night = new NightState(1);

        night.advanceStage();
        night.advanceStage();

        night.submitHeal(ana);

        assertEquals(
                ana,
                night.getHealedPlayer()
        );

        assertEquals(
                NightStage.DETECTIVE,
                night.getStage()
        );
    }

    @Test
    void shouldStoreInvestigatedPlayer() {

        NightState night = new NightState(1);

        night.advanceStage();
        night.advanceStage();
        night.advanceStage();

        night.submitInvestigation(stefan);

        assertEquals(
                stefan,
                night.getInvestigatedPlayer()
        );

        assertEquals(
                NightStage.BODYGUARD,
                night.getStage()
        );
    }

    @Test
    void shouldStoreProtectedPlayer() {

        NightState night = new NightState(1);

        night.advanceStage();
        night.advanceStage();
        night.advanceStage();
        night.advanceStage();

        night.submitProtection(milica);

        assertEquals(
                milica,
                night.getProtectedPlayer()
        );

        assertEquals(
                NightStage.COMPLETED,
                night.getStage()
        );
    }

    @Test
    void shouldRejectActionInWrongStage() {

        NightState night = new NightState(1);

        assertThrows(
                IllegalStateException.class,
                () -> night.submitHeal(ana)
        );
    }

    @Test
    void shouldAllowRepeatingHealInNextNight() {

        NightState firstNight = new NightState(1);

        NightState secondNight = new NightState(2);

        firstNight.advanceStage();
        firstNight.advanceStage();

        secondNight.advanceStage();
        secondNight.advanceStage();

        firstNight.submitHeal(ana);

        secondNight.submitHeal(ana);

        assertEquals(
                ana,
                firstNight.getHealedPlayer()
        );

        assertEquals(
                ana,
                secondNight.getHealedPlayer()
        );
    }

    @Test
    void shouldAllowRepeatingSilenceInNextNight() {

        NightState firstNight = new NightState(1);

        NightState secondNight = new NightState(2);

        firstNight.advanceStage();

        secondNight.advanceStage();

        firstNight.submitSilence(ana);

        secondNight.submitSilence(ana);

        assertEquals(
                ana,
                firstNight.getSilencedPlayer()
        );

        assertEquals(
                ana,
                secondNight.getSilencedPlayer()
        );
    }

    @Test
    void shouldRejectInvalidRoundNumber() {

        assertThrows(
                IllegalArgumentException.class,
                () -> new NightState(0)
        );
    }
}