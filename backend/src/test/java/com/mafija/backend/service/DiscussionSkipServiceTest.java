package com.mafija.backend.service;

import com.mafija.backend.model.*;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class DiscussionSkipServiceTest {

    private final DayVotingService votingService =
            mock(DayVotingService.class);

    private final WinConditionService winConditionService =
            mock(WinConditionService.class);

    private final DayPhaseService service =
            new DayPhaseService(
                    votingService,
                    winConditionService
            );

    private final UUID gameId =
            UUID.randomUUID();

    private final Player mafia =
            new Player("Marko", true);

    private final Player mayor =
            new Player("Nikola", false);

    private final Player doctor =
            new Player("Ana", false);

    private final Player detective =
            new Player("Stefan", false);

    private final Player civilian =
            new Player("Milica", false);

    private final Player jester =
            new Player("Petar", false);

    private final List<Player> players =
            List.of(
                    mafia,
                    mayor,
                    doctor,
                    detective,
                    civilian,
                    jester
            );

    private Room room;

    private GameState game;

    private DayState day;

    private Clock clock;

    @BeforeEach
    void setUp() {

        room = mock(Room.class);

        game = mock(GameState.class);

        clock = mock(Clock.class);

        when(clock.instant()).thenReturn(
                Instant.parse("2026-01-01T12:00:00Z")
        );

        when(clock.getZone()).thenReturn(
                ZoneOffset.UTC
        );

        day = new DayState(1, clock);

        day.startDiscussion(120);

        when(room.getGameState())
                .thenReturn(game);

        when(room.getPlayers())
                .thenReturn(players);

        when(game.getGameId())
                .thenReturn(gameId);

        when(game.getRound())
                .thenReturn(1);

        when(game.getPhase())
                .thenReturn(GamePhase.DISCUSSION);

        when(game.getDayState())
                .thenReturn(day);
    }

    private void vote(Player player) {

        service.setDiscussionSkipVote(
                room,
                player,
                gameId,
                1,
                true
        );
    }

    private void withdraw(Player player) {

        service.setDiscussionSkipVote(
                room,
                player,
                gameId,
                1,
                false
        );
    }

    @Test
    void shouldRegisterVoteFromAlivePlayer() {

        vote(doctor);

        assertTrue(
                day.hasPlayerVotedToSkipDiscussion(
                        doctor.getId()
                )
        );
    }

    @Test
    void shouldNotStartVotingWithThreeOfSixVotes() {

        vote(mafia);

        vote(doctor);

        vote(detective);

        verify(game, never())
                .startVotingAfterDiscussionSkip(anySet());
    }

    @Test
    void shouldStartVotingWithFourOfSixVotes() {

        vote(mafia);

        vote(doctor);

        vote(detective);

        vote(civilian);

        verify(game, times(1))
                .startVotingAfterDiscussionSkip(anySet());
    }

    @Test
    void shouldNotCountDuplicateVotes() {

        vote(doctor);

        vote(doctor);

        vote(doctor);

        verify(game, never())
                .startVotingAfterDiscussionSkip(anySet());
    }

    @Test
    void shouldAllowVoteWithdrawal() {

        vote(doctor);

        withdraw(doctor);

        assertFalse(
                day.hasPlayerVotedToSkipDiscussion(
                        doctor.getId()
                )
        );
    }

    @Test
    void shouldNotStartVotingAfterVoteWithdrawal() {

        vote(mafia);

        vote(doctor);

        vote(detective);

        withdraw(doctor);

        vote(civilian);

        verify(game, never())
                .startVotingAfterDiscussionSkip(anySet());
    }

    @Test
    void shouldExcludeEliminatedPlayersFromMajority() {

        civilian.setAlive(false);

        vote(mafia);

        vote(doctor);

        vote(detective);

        verify(game, times(1))
                .startVotingAfterDiscussionSkip(anySet());
    }

    @Test
    void shouldRejectEliminatedPlayer() {

        civilian.setAlive(false);

        var exception = assertThrows(
                ResponseStatusException.class,
                () -> vote(civilian)
        );

        assertEquals(
                HttpStatus.FORBIDDEN,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldRejectUnknownPlayer() {

        Player unknown =
                new Player("Unknown", false);

        var exception = assertThrows(
                ResponseStatusException.class,
                () -> vote(unknown)
        );

        assertEquals(
                HttpStatus.FORBIDDEN,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldNotGiveHostSpecialPrivileges() {

        vote(mafia);

        verify(game, never())
                .startVotingAfterDiscussionSkip(anySet());
    }

    @Test
    void shouldCountMayorAsOnePlayer() {

        vote(mayor);

        vote(doctor);

        vote(detective);

        verify(game, never())
                .startVotingAfterDiscussionSkip(anySet());

        vote(civilian);

        verify(game, times(1))
                .startVotingAfterDiscussionSkip(anySet());
    }

    @Test
    void shouldAllowSilencedPlayerToVote() {

        when(game.getNightResult())
                .thenReturn(
                        new NightResult(
                                1,
                                List.of(),
                                doctor.getId()
                        )
                );

        vote(doctor);

        assertTrue(
                day.hasPlayerVotedToSkipDiscussion(
                        doctor.getId()
                )
        );
    }

    @Test
    void shouldRejectVoteFromDifferentGame() {

        var exception = assertThrows(
                ResponseStatusException.class,

                () -> service.setDiscussionSkipVote(
                        room,
                        doctor,
                        UUID.randomUUID(),
                        1,
                        true
                )
        );

        assertEquals(
                HttpStatus.CONFLICT,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldRejectVoteFromDifferentRound() {

        var exception = assertThrows(
                ResponseStatusException.class,

                () -> service.setDiscussionSkipVote(
                        room,
                        doctor,
                        gameId,
                        2,
                        true
                )
        );

        assertEquals(
                HttpStatus.CONFLICT,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldRejectVoteOutsideDiscussionPhase() {

        when(game.getPhase())
                .thenReturn(GamePhase.NIGHT);

        var exception = assertThrows(
                ResponseStatusException.class,
                () -> vote(doctor)
        );

        assertEquals(
                HttpStatus.CONFLICT,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldRejectVoteAfterDiscussionDeadline() {

        when(clock.instant()).thenReturn(
                Instant.parse("2026-01-01T12:02:00Z")
        );

        var exception = assertThrows(
                ResponseStatusException.class,
                () -> vote(doctor)
        );

        assertEquals(
                HttpStatus.CONFLICT,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldRejectVoteWhenGameHasNotStarted() {

        when(room.getGameState())
                .thenReturn(null);

        var exception = assertThrows(
                ResponseStatusException.class,
                () -> vote(doctor)
        );

        assertEquals(
                HttpStatus.CONFLICT,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldContinueDiscussionWithoutMajority() {

        vote(doctor);

        vote(detective);

        assertFalse(
                service.processDay(room)
        );

        verify(game, never()).startVoting();

        verify(game, never())
                .startVotingAfterDiscussionSkip(anySet());
    }

    @Test
    void shouldStartVotingNormallyWhenTimerExpires() {

        vote(doctor);

        when(clock.instant()).thenReturn(
                Instant.parse("2026-01-01T12:02:00Z")
        );

        assertTrue(
                service.processDay(room)
        );

        verify(game, times(1)).startVoting();
    }
}