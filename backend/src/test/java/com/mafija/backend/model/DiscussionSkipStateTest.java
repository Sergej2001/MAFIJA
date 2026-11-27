package com.mafija.backend.model;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class DiscussionSkipStateTest {

    private DayState day;

    private MutableClock clock;

    private UUID player;

    @BeforeEach
    void setUp() {

        clock = new MutableClock(
                Instant.parse("2026-01-01T12:00:00Z")
        );

        day = new DayState(1, clock);

        player = UUID.randomUUID();

        day.startDiscussion(120);
    }

    private Set<UUID> createPlayers(int count) {

        Set<UUID> players = new HashSet<>();

        for (int i = 0; i < count; i++) {

            players.add(UUID.randomUUID());
        }

        return players;
    }

    @Test
    void shouldRequireThreeVotesForFourPlayers() {

        assertEquals(
                3,
                day.getRequiredDiscussionSkipVotes(
                        createPlayers(4)
                )
        );
    }

    @Test
    void shouldRequireThreeVotesForFivePlayers() {

        assertEquals(
                3,
                day.getRequiredDiscussionSkipVotes(
                        createPlayers(5)
                )
        );
    }

    @Test
    void shouldRequireFourVotesForSixPlayers() {

        assertEquals(
                4,
                day.getRequiredDiscussionSkipVotes(
                        createPlayers(6)
                )
        );
    }

    @Test
    void shouldRequireFourVotesForSevenPlayers() {

        assertEquals(
                4,
                day.getRequiredDiscussionSkipVotes(
                        createPlayers(7)
                )
        );
    }

    @Test
    void shouldCalculateMajorityForAllPlayerCounts() {

        for (int count = 1; count <= 20; count++) {

            assertEquals(
                    count / 2 + 1,
                    day.getRequiredDiscussionSkipVotes(
                            createPlayers(count)
                    )
            );
        }
    }

    @Test
    void shouldStartWithoutSkipVotes() {

        assertEquals(
                0,
                day.getDiscussionSkipVoteCount(
                        Set.of(player)
                )
        );

        assertFalse(
                day.hasPlayerVotedToSkipDiscussion(
                        player
                )
        );
    }

    @Test
    void shouldRegisterSkipVote() {

        day.setDiscussionSkipVote(player, true);

        assertTrue(
                day.hasPlayerVotedToSkipDiscussion(
                        player
                )
        );

        assertEquals(
                1,
                day.getDiscussionSkipVoteCount(
                        Set.of(player)
                )
        );
    }

    @Test
    void shouldIgnoreDuplicateSkipVotes() {

        day.setDiscussionSkipVote(player, true);

        day.setDiscussionSkipVote(player, true);

        day.setDiscussionSkipVote(player, true);

        assertEquals(
                1,
                day.getDiscussionSkipVoteCount(
                        Set.of(player)
                )
        );
    }

    @Test
    void shouldAllowPlayerToWithdrawVote() {

        day.setDiscussionSkipVote(player, true);

        day.setDiscussionSkipVote(player, false);

        assertFalse(
                day.hasPlayerVotedToSkipDiscussion(
                        player
                )
        );

        assertEquals(
                0,
                day.getDiscussionSkipVoteCount(
                        Set.of(player)
                )
        );
    }

    @Test
    void shouldAllowRepeatedWithdrawal() {

        day.setDiscussionSkipVote(player, false);

        day.setDiscussionSkipVote(player, false);

        assertEquals(
                0,
                day.getDiscussionSkipVoteCount(
                        Set.of(player)
                )
        );
    }

    @Test
    void shouldAllowPlayerToVoteAgainAfterWithdrawal() {

        day.setDiscussionSkipVote(player, true);

        day.setDiscussionSkipVote(player, false);

        day.setDiscussionSkipVote(player, true);

        assertTrue(
                day.hasPlayerVotedToSkipDiscussion(
                        player
                )
        );

        assertEquals(
                1,
                day.getDiscussionSkipVoteCount(
                        Set.of(player)
                )
        );
    }

    @Test
    void shouldNotReachMajorityWithExactlyFiftyPercent() {

        Set<UUID> players = createPlayers(6);

        players.stream()
                .limit(3)
                .forEach(id ->
                        day.setDiscussionSkipVote(
                                id,
                                true
                        )
                );

        assertFalse(
                day.hasDiscussionSkipMajority(
                        players
                )
        );
    }

    @Test
    void shouldReachMajorityWithFourOfSixPlayers() {

        Set<UUID> players = createPlayers(6);

        players.stream()
                .limit(4)
                .forEach(id ->
                        day.setDiscussionSkipVote(
                                id,
                                true
                        )
                );

        assertTrue(
                day.hasDiscussionSkipMajority(
                        players
                )
        );
    }

    @Test
    void shouldReachMajorityWithFourOfSevenPlayers() {

        Set<UUID> players = createPlayers(7);

        players.stream()
                .limit(4)
                .forEach(id ->
                        day.setDiscussionSkipVote(
                                id,
                                true
                        )
                );

        assertTrue(
                day.hasDiscussionSkipMajority(
                        players
                )
        );
    }

    @Test
    void shouldCountOnlyEligiblePlayers() {

        UUID eliminatedPlayer = UUID.randomUUID();

        day.setDiscussionSkipVote(player, true);

        day.setDiscussionSkipVote(
                eliminatedPlayer,
                true
        );

        assertEquals(
                1,
                day.getDiscussionSkipVoteCount(
                        Set.of(player)
                )
        );
    }

    @Test
    void shouldNotReachMajorityWithoutEligiblePlayers() {

        assertFalse(
                day.hasDiscussionSkipMajority(
                        Set.of()
                )
        );
    }

    @Test
    void shouldRejectSkipVoteBeforeDiscussion() {

        DayState newDay = new DayState(1, clock);

        assertThrows(
                IllegalStateException.class,
                () -> newDay.setDiscussionSkipVote(
                        player,
                        true
                )
        );
    }

    @Test
    void shouldRejectSkipVoteAfterDiscussionExpires() {

        clock.advanceSeconds(120);

        assertThrows(
                IllegalStateException.class,
                () -> day.setDiscussionSkipVote(
                        player,
                        true
                )
        );
    }

    @Test
    void shouldRejectWithdrawalAfterDiscussionExpires() {

        day.setDiscussionSkipVote(player, true);

        clock.advanceSeconds(120);

        assertThrows(
                IllegalStateException.class,
                () -> day.setDiscussionSkipVote(
                        player,
                        false
                )
        );
    }

    @Test
    void shouldRejectSkipVoteDuringVotingPhase() {

        day.startVoting();

        assertThrows(
                IllegalStateException.class,
                () -> day.setDiscussionSkipVote(
                        player,
                        true
                )
        );
    }

    @Test
    void shouldClearSkipVotesWhenVotingStarts() {

        day.setDiscussionSkipVote(player, true);

        day.startVoting();

        assertEquals(
                0,
                day.getDiscussionSkipVoteCount(
                        Set.of(player)
                )
        );

        assertFalse(
                day.hasPlayerVotedToSkipDiscussion(
                        player
                )
        );
    }

    @Test
    void shouldStartVotingWithFullThirtySecondDeadline() {

        clock.advanceSeconds(15);

        day.startVoting();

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
    void shouldNotMixDiscussionVotesWithEliminationVotes() {

        day.setDiscussionSkipVote(player, true);

        assertEquals(0, day.getVoteCount());

        assertFalse(day.hasPlayerVoted(player));
    }

    @Test
    void shouldResetSkipVotesInNewRound() {

        day.setDiscussionSkipVote(player, true);

        DayState nextDay = new DayState(2, clock);

        nextDay.startDiscussion(120);

        assertEquals(
                0,
                nextDay.getDiscussionSkipVoteCount(
                        Set.of(player)
                )
        );
    }

    private static class MutableClock extends Clock {

        private Instant currentTime;

        MutableClock(Instant currentTime) {

            this.currentTime = currentTime;
        }

        void advanceSeconds(long seconds) {

            currentTime =
                    currentTime.plusSeconds(seconds);
        }

        @Override
        public ZoneId getZone() {

            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {

            return Clock.fixed(currentTime, zone);
        }

        @Override
        public Instant instant() {

            return currentTime;
        }
    }
}