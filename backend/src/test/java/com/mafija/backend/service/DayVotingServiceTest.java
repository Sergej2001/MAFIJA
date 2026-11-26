package com.mafija.backend.service;

import com.mafija.backend.model.*;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class DayVotingServiceTest {

    private final DayVotingService service =
            new DayVotingService();

    private final Player mafia =
            new Player("Marko", true);

    private final Player mayor =
            new Player("Nikola", false);

    private final Player doctor =
            new Player("Ana", false);

    private final Player civilian =
            new Player("Milica", false);

    private final Player jester =
            new Player("Petar", false);

    private final List<Player> players =
            List.of(

                    mafia,

                    mayor,

                    doctor,

                    civilian,

                    jester
            );

    private GameState game;

    private DayState day;

    @BeforeEach
    void setUp() {

        game = new GameState(

                players,

                List.of(

                        Role.MAFIOSO,

                        Role.MAYOR,

                        Role.DOCTOR,

                        Role.CIVILIAN,

                        Role.JESTER
                )
        );

        day = new DayState(1);

        day.startDiscussion(120);

        day.startVoting();
    }

    private void vote(
            Player voter,
            Player target
    ) {

        day.submitVote(

                voter.getId(),

                DayVote.forPlayer(
                        target.getId()
                )
        );
    }

    private void skip(Player voter) {

        day.submitVote(

                voter.getId(),

                DayVote.skipVote()
        );
    }

    @Test
    void shouldEliminatePlayerWithMostVotes() {

        vote(doctor, mafia);

        vote(civilian, mafia);

        vote(jester, doctor);

        VoteResult result =
                service.calculateResult(
                        day,
                        game,
                        players
                );

        assertEquals(

                VoteOutcome.ELIMINATED,

                result.outcome()
        );

        assertEquals(

                mafia.getId(),

                result.eliminatedPlayerId()
        );
    }

    @Test
    void shouldNotEliminatePlayerOnTie() {

        vote(doctor, mafia);

        vote(civilian, jester);

        VoteResult result =
                service.calculateResult(
                        day,
                        game,
                        players
                );

        assertEquals(

                VoteOutcome.TIE,

                result.outcome()
        );

        assertNull(
                result.eliminatedPlayerId()
        );
    }

    @Test
    void shouldCountMayorVoteTwice() {

        vote(mayor, mafia);

        vote(doctor, civilian);

        VoteResult result =
                service.calculateResult(
                        day,
                        game,
                        players
                );

        assertEquals(

                2,

                result.voteCounts()
                        .get(mafia.getId())
        );

        assertEquals(

                mafia.getId(),

                result.eliminatedPlayerId()
        );
    }

    @Test
    void shouldAllowMayorToCreateTie() {

        vote(mayor, mafia);

        vote(doctor, jester);

        vote(civilian, jester);

        VoteResult result =
                service.calculateResult(
                        day,
                        game,
                        players
                );

        assertEquals(

                VoteOutcome.TIE,

                result.outcome()
        );
    }

    @Test
    void shouldNotEliminateWhenSkipWins() {

        skip(doctor);

        skip(civilian);

        vote(jester, mafia);

        VoteResult result =
                service.calculateResult(
                        day,
                        game,
                        players
                );

        assertEquals(

                VoteOutcome.SKIPPED,

                result.outcome()
        );

        assertNull(
                result.eliminatedPlayerId()
        );
    }

    @Test
    void shouldNotEliminateWhenSkipIsTied() {

        skip(doctor);

        vote(civilian, mafia);

        VoteResult result =
                service.calculateResult(
                        day,
                        game,
                        players
                );

        assertEquals(

                VoteOutcome.TIE,

                result.outcome()
        );

        assertNull(
                result.eliminatedPlayerId()
        );
    }

    @Test
    void shouldCountMayorSkipTwice() {

        skip(mayor);

        VoteResult result =
                service.calculateResult(
                        day,
                        game,
                        players
                );

        assertEquals(
                2,
                result.skipVotes()
        );

        assertEquals(

                VoteOutcome.SKIPPED,

                result.outcome()
        );
    }

    @Test
    void shouldHandleNoVotes() {

        VoteResult result =
                service.calculateResult(
                        day,
                        game,
                        players
                );

        assertEquals(

                VoteOutcome.NO_VOTES,

                result.outcome()
        );

        assertEquals(
                0,
                result.submittedVotes()
        );
    }

    @Test
    void shouldIgnoreEliminatedVoter() {

        civilian.setAlive(false);

        vote(civilian, mafia);

        VoteResult result =
                service.calculateResult(
                        day,
                        game,
                        players
                );

        assertEquals(

                VoteOutcome.NO_VOTES,

                result.outcome()
        );
    }

    @Test
    void shouldIgnoreVotesForEliminatedTarget() {

        mafia.setAlive(false);

        vote(doctor, mafia);

        VoteResult result =
                service.calculateResult(
                        day,
                        game,
                        players
                );

        assertEquals(

                VoteOutcome.NO_VOTES,

                result.outcome()
        );
    }

    @Test
    void shouldSeparateVoteWeightFromVoterCount() {

        vote(mayor, mafia);

        vote(doctor, mafia);

        VoteResult result =
                service.calculateResult(
                        day,
                        game,
                        players
                );

        assertEquals(

                2,

                result.submittedVotes()
        );

        assertEquals(

                3,

                result.voteCounts()
                        .get(mafia.getId())
        );

        assertEquals(

                5,

                result.totalVoters()
        );
    }

    @Test
    void shouldNotModifyPlayerAliveState() {

        vote(mayor, mafia);

        VoteResult result =
                service.calculateResult(
                        day,
                        game,
                        players
                );

        assertEquals(

                mafia.getId(),

                result.eliminatedPlayerId()
        );

        assertTrue(mafia.isAlive());
    }
}