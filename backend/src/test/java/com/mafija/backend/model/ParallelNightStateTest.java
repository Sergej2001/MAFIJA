package com.mafija.backend.model;

import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class ParallelNightStateTest {

    private final UUID mafia =
            UUID.randomUUID();

    private final UUID silencer =
            UUID.randomUUID();

    private final UUID doctor =
            UUID.randomUUID();

    private final UUID detective =
            UUID.randomUUID();

    private final UUID bodyguard =
            UUID.randomUUID();

    private final UUID civilian =
            UUID.randomUUID();

    private final UUID target1 =
            UUID.randomUUID();

    private final UUID target2 =
            UUID.randomUUID();

    private final UUID target3 =
            UUID.randomUUID();

    private final MutableClock clock =
            new MutableClock();

    private final ParallelNightState night =
            new ParallelNightState(
                    1,
                    clock
            );

    private final Set<UUID> eligibleMafia =
            Set.of(
                    mafia,
                    silencer
            );

    private final Set<UUID> eligibleTargets =
            Set.of(
                    target1,
                    target2,
                    target3
            );

    private void submit(

            UUID actor,

            ParallelNightActionType type,

            UUID target

    ) {

        night.submitAction(

                actor,

                type,

                target,

                night.getRound(),

                night.getMafiaVotingRound()
        );
    }

    private boolean resolveDeadline() {

        return night.resolveDeadline(
                eligibleMafia,
                eligibleTargets
        );
    }

    private void createTie() {

        submit(
                mafia,
                ParallelNightActionType.MAFIA_KILL,
                target1
        );

        submit(
                silencer,
                ParallelNightActionType.MAFIA_KILL,
                target2
        );

        clock.advanceSeconds(30);

        assertTrue(resolveDeadline());
    }

    @Test
    void shouldStartActiveNight() {

        assertEquals(
                ParallelNightStatus.ACTIVE,
                night.getStatus()
        );

        assertEquals(
                1,
                night.getRound()
        );

        assertEquals(
                1,
                night.getMafiaVotingRound()
        );

        assertFalse(
                night.isCompleted()
        );
    }

    @Test
    void shouldUseThirtySecondDeadline() {

        assertEquals(

                clock.instant().plusSeconds(30),

                night.getDeadline()
        );
    }

    @Test
    void shouldDetectDeadlineExpiration() {

        clock.advanceSeconds(29);

        assertFalse(
                night.isExpired()
        );

        clock.advanceSeconds(1);

        assertTrue(
                night.isExpired()
        );
    }

    @Test
    void shouldAcceptAllActionsSimultaneously() {

        submit(
                mafia,
                ParallelNightActionType.MAFIA_KILL,
                target1
        );

        submit(
                silencer,
                ParallelNightActionType.SILENCE,
                target2
        );

        submit(
                doctor,
                ParallelNightActionType.HEAL,
                target1
        );

        submit(
                detective,
                ParallelNightActionType.INVESTIGATE,
                target2
        );

        submit(
                bodyguard,
                ParallelNightActionType.PROTECT,
                target3
        );

        submit(
                civilian,
                ParallelNightActionType.SUSPICION,
                target3
        );

        assertEquals(
                target1,
                night.getSelectedTarget(
                        mafia,
                        ParallelNightActionType.MAFIA_KILL
                )
        );

        assertEquals(
                target2,
                night.getSelectedTarget(
                        silencer,
                        ParallelNightActionType.SILENCE
                )
        );

        assertEquals(
                target1,
                night.getSelectedTarget(
                        doctor,
                        ParallelNightActionType.HEAL
                )
        );

        assertEquals(
                target2,
                night.getSelectedTarget(
                        detective,
                        ParallelNightActionType.INVESTIGATE
                )
        );

        assertEquals(
                target3,
                night.getSelectedTarget(
                        bodyguard,
                        ParallelNightActionType.PROTECT
                )
        );

        assertEquals(
                target3,
                night.getSelectedTarget(
                        civilian,
                        ParallelNightActionType.SUSPICION
                )
        );
    }

    @Test
    void shouldAllowSilencerToSubmitTwoActions() {

        submit(
                silencer,
                ParallelNightActionType.MAFIA_KILL,
                target1
        );

        submit(
                silencer,
                ParallelNightActionType.SILENCE,
                target2
        );

        Map<ParallelNightActionType, UUID>
                actions = night.getPlayerActions(
                        silencer
                );

        assertEquals(2, actions.size());

        assertEquals(
                target1,
                actions.get(
                        ParallelNightActionType.MAFIA_KILL
                )
        );

        assertEquals(
                target2,
                actions.get(
                        ParallelNightActionType.SILENCE
                )
        );
    }

    @Test
    void shouldAllowChangingActionBeforeDeadline() {

        submit(
                doctor,
                ParallelNightActionType.HEAL,
                target1
        );

        submit(
                doctor,
                ParallelNightActionType.HEAL,
                target2
        );

        assertEquals(

                target2,

                night.getSelectedTarget(
                        doctor,
                        ParallelNightActionType.HEAL
                )
        );

        assertEquals(
                1,
                night.getPlayerActions(
                        doctor
                ).size()
        );
    }

    @Test
    void shouldNotCompleteNightBeforeDeadline() {

        submit(
                mafia,
                ParallelNightActionType.MAFIA_KILL,
                target1
        );

        submit(
                silencer,
                ParallelNightActionType.MAFIA_KILL,
                target1
        );

        assertFalse(resolveDeadline());

        assertFalse(night.isCompleted());

        clock.advanceSeconds(29);

        assertFalse(resolveDeadline());

        assertFalse(night.isCompleted());
    }

    @Test
    void shouldRejectActionAfterDeadline() {

        clock.advanceSeconds(30);

        assertThrows(

                IllegalStateException.class,

                () -> submit(
                        doctor,
                        ParallelNightActionType.HEAL,
                        target1
                )
        );
    }

    @Test
    void shouldRejectWrongGameRound() {

        assertThrows(

                IllegalStateException.class,

                () -> night.submitAction(

                        mafia,

                        ParallelNightActionType.MAFIA_KILL,

                        target1,

                        2,

                        1
                )
        );
    }

    @Test
    void shouldRejectWrongVotingRound() {

        assertThrows(

                IllegalStateException.class,

                () -> night.submitAction(

                        mafia,

                        ParallelNightActionType.MAFIA_KILL,

                        target1,

                        1,

                        2
                )
        );
    }

    @Test
    void shouldCompleteNightWithUniqueMafiaTarget() {

        submit(
                mafia,
                ParallelNightActionType.MAFIA_KILL,
                target1
        );

        submit(
                silencer,
                ParallelNightActionType.MAFIA_KILL,
                target1
        );

        clock.advanceSeconds(30);

        assertTrue(resolveDeadline());

        assertTrue(night.isCompleted());

        assertEquals(
                target1,
                night.getMafiaTarget()
        );
    }

    @Test
    void shouldSelectTargetWithMostVotesWhenMafiaDisagrees() {
        UUID thirdMafia = UUID.randomUUID();
        submit(mafia, ParallelNightActionType.MAFIA_KILL, target1);
        submit(silencer, ParallelNightActionType.MAFIA_KILL, target1);
        submit(thirdMafia, ParallelNightActionType.MAFIA_KILL, target2);

        clock.advanceSeconds(30);
        assertTrue(night.resolveDeadline(Set.of(mafia, silencer, thirdMafia), eligibleTargets));
        assertTrue(night.isCompleted());
        assertEquals(target1, night.getMafiaTarget());
    }

    @Test
    void shouldRejectInvalidRoundNumber() {
        assertThrows(IllegalArgumentException.class, () -> new ParallelNightState(0, clock));
    }

    @Test
    void shouldCompleteWithoutKillWhenNobodyVotes() {

        submit(
                civilian,
                ParallelNightActionType.SUSPICION,
                target1
        );

        clock.advanceSeconds(30);

        assertTrue(resolveDeadline());

        assertTrue(night.isCompleted());

        assertNull(
                night.getMafiaTarget()
        );
    }

    @Test
    void shouldStartRunoffWhenMafiaVotesAreTied() {

        createTie();

        assertFalse(
                night.isCompleted()
        );

        assertTrue(
                night.isMafiaRunoff()
        );

        assertEquals(
                2,
                night.getMafiaVotingRound()
        );

        assertEquals(
                Set.of(target1, target2),
                night.getMafiaCandidates()
        );
    }

    @Test
    void shouldExtendDeadlineByThirtySeconds() {

        createTie();

        assertEquals(

                clock.instant().plusSeconds(30),

                night.getDeadline()
        );

        assertFalse(
                night.isExpired()
        );
    }

    @Test
    void shouldClearOnlyMafiaKillVotesDuringRunoff() {

        submit(
                silencer,
                ParallelNightActionType.SILENCE,
                target3
        );

        submit(
                doctor,
                ParallelNightActionType.HEAL,
                target1
        );

        createTie();

        assertNull(
                night.getSelectedTarget(
                        mafia,
                        ParallelNightActionType.MAFIA_KILL
                )
        );

        assertNull(
                night.getSelectedTarget(
                        silencer,
                        ParallelNightActionType.MAFIA_KILL
                )
        );

        assertEquals(
                target3,
                night.getSelectedTarget(
                        silencer,
                        ParallelNightActionType.SILENCE
                )
        );

        assertEquals(
                target1,
                night.getSelectedTarget(
                        doctor,
                        ParallelNightActionType.HEAL
                )
        );
    }

    @Test
    void shouldAllowDoctorToChangeTargetDuringRunoff() {

        submit(
                doctor,
                ParallelNightActionType.HEAL,
                target1
        );

        createTie();

        submit(
                doctor,
                ParallelNightActionType.HEAL,
                target2
        );

        assertEquals(
                target2,
                night.getSelectedTarget(
                        doctor,
                        ParallelNightActionType.HEAL
                )
        );
    }

    @Test
    void shouldRejectUnavailableRunoffTarget() {

        createTie();

        assertThrows(

                IllegalArgumentException.class,

                () -> submit(
                        mafia,
                        ParallelNightActionType.MAFIA_KILL,
                        target3
                )
        );
    }

    @Test
    void shouldCompleteNightAfterSuccessfulRunoff() {

        createTie();

        submit(
                mafia,
                ParallelNightActionType.MAFIA_KILL,
                target2
        );

        submit(
                silencer,
                ParallelNightActionType.MAFIA_KILL,
                target2
        );

        clock.advanceSeconds(30);

        assertTrue(resolveDeadline());

        assertTrue(night.isCompleted());

        assertEquals(
                target2,
                night.getMafiaTarget()
        );
    }

    @Test
    void shouldAllowRepeatedRunoff() {

        createTie();

        submit(
                mafia,
                ParallelNightActionType.MAFIA_KILL,
                target1
        );

        submit(
                silencer,
                ParallelNightActionType.MAFIA_KILL,
                target2
        );

        clock.advanceSeconds(30);

        assertTrue(resolveDeadline());

        assertFalse(
                night.isCompleted()
        );

        assertEquals(
                3,
                night.getMafiaVotingRound()
        );
    }

    @Test
    void shouldIgnoreVotesFromIneligibleMafia() {

        submit(
                mafia,
                ParallelNightActionType.MAFIA_KILL,
                target1
        );

        submit(
                silencer,
                ParallelNightActionType.MAFIA_KILL,
                target2
        );

        clock.advanceSeconds(30);

        assertTrue(

                night.resolveDeadline(
                        Set.of(mafia),
                        eligibleTargets
                )
        );

        assertEquals(
                target1,
                night.getMafiaTarget()
        );
    }

    @Test
    void shouldIgnoreVotesForIneligibleTargets() {

        submit(
                mafia,
                ParallelNightActionType.MAFIA_KILL,
                target1
        );

        clock.advanceSeconds(30);

        assertTrue(

                night.resolveDeadline(

                        eligibleMafia,

                        Set.of(
                                target2,
                                target3
                        )
                )
        );

        assertTrue(night.isCompleted());

        assertNull(
                night.getMafiaTarget()
        );
    }

    @Test
    void shouldNotAllowActionsAfterNightCompletion() {

        clock.advanceSeconds(30);

        resolveDeadline();

        assertThrows(

                IllegalStateException.class,

                () -> submit(
                        doctor,
                        ParallelNightActionType.HEAL,
                        target1
                )
        );
    }

    @Test
    void shouldNotResolveCompletedNightTwice() {

        clock.advanceSeconds(30);

        assertTrue(resolveDeadline());

        assertFalse(resolveDeadline());
    }

    @Test
    void shouldRejectActionFromPreviousRunoff() {

        createTie();

        assertThrows(

                IllegalStateException.class,

                () -> night.submitAction(

                        mafia,

                        ParallelNightActionType.MAFIA_KILL,

                        target1,

                        1,

                        1
                )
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