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

class DayStateTest {

    private final UUID player1 =
            UUID.randomUUID();

    private final UUID player2 =
            UUID.randomUUID();

    private final UUID player3 =
            UUID.randomUUID();

    private final MutableClock clock =
            new MutableClock();

    private final DayState day =
            new DayState(1, clock);

    private void startVoting() {

        day.startDiscussion(120);

        clock.advanceSeconds(120);

        day.startVoting();
    }

    @Test
    void shouldStartWithDayResults() {

        assertEquals(
                GamePhase.DAY_RESULTS,
                day.getPhase()
        );

        assertEquals(1, day.getRound());

        assertEquals(clock.instant().plusSeconds(15), day.getDeadline());

        assertFalse(day.isExpired());
    }

    @Test
    void shouldStorePlayerConfirmation() {

        day.confirmResults(player1);

        assertTrue(
                day.isPlayerConfirmed(player1)
        );

        assertEquals(
                1,
                day.getConfirmedPlayerCount()
        );
    }

    @Test
    void shouldIgnoreDuplicateConfirmation() {

        day.confirmResults(player1);

        day.confirmResults(player1);

        assertEquals(
                1,
                day.getConfirmedPlayerCount()
        );
    }

    @Test
    void shouldRequireAllConfirmations() {

        day.confirmResults(player1);

        assertFalse(

                day.areAllPlayersConfirmed(
                        Set.of(player1, player2)
                )
        );

        day.confirmResults(player2);

        assertTrue(

                day.areAllPlayersConfirmed(
                        Set.of(player1, player2)
                )
        );
    }

    @Test
    void shouldUseConfiguredDiscussionDuration() {

        day.startDiscussion(120);

        assertEquals(
                GamePhase.DISCUSSION,
                day.getPhase()
        );

        assertEquals(

                clock.instant().plusSeconds(120),

                day.getDeadline()
        );
    }

    @Test
    void shouldDetectDiscussionTimeout() {

        day.startDiscussion(120);

        clock.advanceSeconds(119);

        assertFalse(day.isExpired());

        clock.advanceSeconds(1);

        assertTrue(day.isExpired());
    }

    @Test
    void shouldStartThirtySecondVoting() {

        startVoting();

        assertEquals(
                GamePhase.VOTING,
                day.getPhase()
        );

        assertEquals(

                clock.instant().plusSeconds(30),

                day.getDeadline()
        );
    }

    @Test
    void shouldStoreVote() {

        startVoting();

        day.submitVote(

                player1,

                DayVote.forPlayer(player2)
        );

        assertTrue(
                day.hasPlayerVoted(player1)
        );

        assertEquals(

                player2,

                day.getVotes()
                        .get(player1)
                        .targetId()
        );
    }

    @Test
    void shouldAllowSkipVote() {

        startVoting();

        day.submitVote(

                player1,

                DayVote.skipVote()
        );

        assertTrue(

                day.getVotes()
                        .get(player1)
                        .skip()
        );
    }

    @Test
    void shouldRejectSelfVote() {

        startVoting();

        assertThrows(

                IllegalArgumentException.class,

                () -> day.submitVote(

                        player1,

                        DayVote.forPlayer(player1)
                )
        );
    }

    @Test
    void shouldRejectDuplicateVote() {

        startVoting();

        day.submitVote(

                player1,

                DayVote.forPlayer(player2)
        );

        assertThrows(

                IllegalStateException.class,

                () -> day.submitVote(

                        player1,

                        DayVote.forPlayer(player3)
                )
        );
    }

    @Test
    void shouldRejectVoteAfterTimeout() {

        startVoting();

        clock.advanceSeconds(30);

        assertThrows(

                IllegalStateException.class,

                () -> day.submitVote(

                        player1,

                        DayVote.forPlayer(player2)
                )
        );
    }

    @Test
    void shouldDetectWhenEveryoneHasVoted() {

        startVoting();

        day.submitVote(

                player1,

                DayVote.forPlayer(player2)
        );

        assertFalse(

                day.haveAllPlayersVoted(
                        Set.of(player1, player2)
                )
        );

        day.submitVote(

                player2,

                DayVote.skipVote()
        );

        assertTrue(

                day.haveAllPlayersVoted(
                        Set.of(player1, player2)
                )
        );
    }

    @Test
    void shouldTransitionToVoteResults() {

        startVoting();

        VoteResult result = new VoteResult(

                1,

                VoteOutcome.ELIMINATED,

                player2,

                Map.of(player2, 1),

                0,

                3,

                1
        );

        day.completeVoting(result);

        assertEquals(

                GamePhase.VOTE_RESULTS,

                day.getPhase()
        );

        assertEquals(
                result,
                day.getVoteResult()
        );

        assertEquals(

                clock.instant().plusSeconds(10),

                day.getDeadline()
        );
    }

    private static class MutableClock extends Clock {

        private Instant current =
                Instant.parse(
                        "2026-01-01T12:00:00Z"
                );

        public void advanceSeconds(long seconds) {

            current = current.plusSeconds(seconds);
        }

        @Override
        public ZoneId getZone() {

            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {

            return Clock.fixed(current, zone);
        }

        @Override
        public Instant instant() {

            return current;
        }
    }
}   