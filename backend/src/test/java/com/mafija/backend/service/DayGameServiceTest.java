package com.mafija.backend.service;

import com.mafija.backend.dto.*;
import com.mafija.backend.model.*;

import com.mafija.backend.repository.RoomRepository;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class DayGameServiceTest {

    private static final UUID GAME_ID = UUID.randomUUID();

    private static final String CODE = "123456";

    private final RoomRepository repository =
            mock(RoomRepository.class);

    private final DayPhaseService phaseService =
            mock(DayPhaseService.class);

    private final DayGameService service =
            new DayGameService(
                    repository,
                    phaseService
            );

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

    @BeforeEach
    void setUp() {

        room = mock(Room.class);

        game = mock(GameState.class);

        day = mock(DayState.class);

        when(repository.findByCode(CODE))
                .thenReturn(
                        Optional.of(room)
                );

        when(game.getGameId()).thenReturn(GAME_ID);
        when(game.getServerTime()).thenReturn(java.time.Instant.EPOCH);

        when(room.getGameState())
                .thenReturn(game);

        when(room.getPlayers())
                .thenReturn(players);

        when(game.getDayState())
                .thenReturn(day);

        when(game.getRound())
                .thenReturn(1);

        when(game.getPhase())
                .thenReturn(
                        GamePhase.DAY_RESULTS
                );

        when(day.getVotes())
                .thenReturn(
                        Map.of()
                );

        when(room.findPlayerByToken(anyString()))
                .thenAnswer(invocation -> {

                    String token =
                            invocation.getArgument(0);

                    return players
                            .stream()
                            .filter(player ->
                                    player.getSessionToken()
                                            .equals(token)
                            )
                            .findFirst();
                });
    }

    private void setPhase(GamePhase phase) {

        when(game.getPhase())
                .thenReturn(phase);
    }

    @Test
    void shouldReturnDayState() {

        var response = service.getDayState(
                CODE,
                doctor.getSessionToken()
        );

        assertEquals(
                1,
                response.round()
        );

        assertEquals(
                GamePhase.DAY_RESULTS,
                response.phase()
        );

        assertTrue(response.alive());

        assertTrue(response.canConfirm());

        assertEquals(
                6,
                response.requiredConfirmationCount()
        );

        assertEquals(
                game.getServerTime(), response.serverTime()
        );
    }

    @Test
    void shouldRejectMissingToken() {

        var exception = assertThrows(
                ResponseStatusException.class,

                () -> service.getDayState(
                        CODE,
                        null
                )
        );

        assertEquals(
                HttpStatus.UNAUTHORIZED,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldRejectInvalidToken() {

        var exception = assertThrows(
                ResponseStatusException.class,

                () -> service.getDayState(
                        CODE,
                        "invalid-token"
                )
        );

        assertEquals(
                HttpStatus.UNAUTHORIZED,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldRejectUnknownRoom() {

        var exception = assertThrows(
                ResponseStatusException.class,

                () -> service.getDayState(
                        "999999",
                        doctor.getSessionToken()
                )
        );

        assertEquals(
                HttpStatus.NOT_FOUND,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldExcludeDeadPlayersFromRequiredConfirmations() {

        civilian.setAlive(false);

        var response = service.getDayState(
                CODE,
                doctor.getSessionToken()
        );

        assertEquals(
                5,
                response.requiredConfirmationCount()
        );
    }

    @Test
    void shouldPreventDeadPlayerConfirmation() {

        civilian.setAlive(false);

        var response = service.getDayState(
                CODE,
                civilian.getSessionToken()
        );

        assertFalse(response.alive());

        assertFalse(response.canConfirm());
    }

    @Test
    void shouldHideConfirmButtonAfterConfirmation() {

        when(day.isPlayerConfirmed(
                doctor.getId()
        )).thenReturn(true);

        var response = service.getDayState(
                CODE,
                doctor.getSessionToken()
        );

        assertTrue(response.confirmed());

        assertFalse(response.canConfirm());
    }

    @Test
    void shouldDelegateDayConfirmation() {

        service.confirmDayResults(

                CODE,

                doctor.getSessionToken(),

                new ConfirmDayRequest(GAME_ID, 1)
        );

        verify(phaseService)
                .confirmDayResults(
                        room,
                        doctor,
                        1
                );
    }

    @Test
    void shouldShowSilencedPlayerStatus() {

        setPhase(GamePhase.DISCUSSION);

        when(game.getNightResult())
                .thenReturn(
                        new NightResult(
                                1,
                                List.of(),
                                doctor.getId()
                        )
                );

        var response = service.getDayState(
                CODE,
                doctor.getSessionToken()
        );

        assertTrue(response.silenced());
    }

    @Test
    void shouldAllowSilencedPlayerToVote() {

        setPhase(GamePhase.VOTING);

        when(game.getNightResult())
                .thenReturn(
                        new NightResult(
                                1,
                                List.of(),
                                doctor.getId()
                        )
                );

        var response = service.getDayState(
                CODE,
                doctor.getSessionToken()
        );

        assertTrue(response.canVote());
    }

    @Test
    void shouldExcludeSelfFromVotingTargets() {

        setPhase(GamePhase.VOTING);

        var response = service.getDayState(
                CODE,
                doctor.getSessionToken()
        );

        assertTrue(response.canVote());

        assertEquals(
                5,
                response.availableTargets().size()
        );

        assertTrue(
                response.availableTargets()
                        .stream()
                        .noneMatch(player ->
                                player.id().equals(
                                        doctor.getId()
                                )
                        )
        );
    }

    @Test
    void shouldExcludeDeadVotingTargets() {

        setPhase(GamePhase.VOTING);

        civilian.setAlive(false);

        var response = service.getDayState(
                CODE,
                doctor.getSessionToken()
        );

        assertEquals(
                4,
                response.availableTargets().size()
        );

        assertTrue(
                response.availableTargets()
                        .stream()
                        .noneMatch(player ->
                                player.id().equals(
                                        civilian.getId()
                                )
                        )
        );
    }

    @Test
    void shouldPreventDeadPlayerVoting() {

        setPhase(GamePhase.VOTING);

        doctor.setAlive(false);

        var response = service.getDayState(
                CODE,
                doctor.getSessionToken()
        );

        assertFalse(response.canVote());

        assertTrue(
                response.availableTargets().isEmpty()
        );
    }

    @Test
    void shouldPreventVotingAfterDeadline() {

        setPhase(GamePhase.VOTING);

        when(day.isExpired())
                .thenReturn(true);

        var response = service.getDayState(
                CODE,
                doctor.getSessionToken()
        );

        assertFalse(response.canVote());
    }

    @Test
    void shouldShowOnlyOwnVote() {

        setPhase(GamePhase.VOTING);

        when(day.getVotes())
                .thenReturn(
                        Map.of(
                                doctor.getId(),

                                DayVote.forPlayer(
                                        mafia.getId()
                                ),

                                mayor.getId(),

                                DayVote.forPlayer(
                                        civilian.getId()
                                )
                        )
                );

        var response = service.getDayState(
                CODE,
                doctor.getSessionToken()
        );

        assertTrue(response.voted());

        assertFalse(response.canVote());

        assertEquals(
                mafia.getId(),
                response.selectedTargetId()
        );

        assertEquals(
                2,
                response.votedPlayerCount()
        );

        var civilianResponse =
                service.getDayState(
                        CODE,
                        civilian.getSessionToken()
                );

        assertNull(
                civilianResponse.selectedTargetId()
        );

        assertFalse(
                civilianResponse.voted()
        );
    }

    @Test
    void shouldDelegatePlayerVote() {

        setPhase(GamePhase.VOTING);

        service.submitVote(

                CODE,

                doctor.getSessionToken(),

                new DayVoteRequest(
                        GAME_ID,
                        1,
                        mafia.getId(),
                        false
                )
        );

        verify(phaseService)
                .submitVote(
                        room,
                        doctor,
                        1,
                        DayVote.forPlayer(
                                mafia.getId()
                        )
                );
    }

    @Test
    void shouldDelegateSkipVote() {

        setPhase(GamePhase.VOTING);

        service.submitVote(

                CODE,

                doctor.getSessionToken(),

                new DayVoteRequest(
                        GAME_ID,
                        1,
                        null,
                        true
                )
        );

        verify(phaseService)
                .submitVote(
                        room,
                        doctor,
                        1,
                        DayVote.skipVote()
                );
    }

    @Test
    void shouldRejectInvalidSkipRequest() {

        var exception = assertThrows(
                ResponseStatusException.class,

                () -> service.submitVote(

                        CODE,

                        doctor.getSessionToken(),

                        new DayVoteRequest(
                                GAME_ID,
                                1,
                                mafia.getId(),
                                true
                        )
                )
        );

        assertEquals(
                HttpStatus.BAD_REQUEST,
                exception.getStatusCode()
        );

        verifyNoInteractions(phaseService);
    }

    @Test
    void shouldRejectMissingVoteTarget() {

        var exception = assertThrows(
                ResponseStatusException.class,

                () -> service.submitVote(

                        CODE,

                        doctor.getSessionToken(),

                        new DayVoteRequest(
                                GAME_ID,
                                1,
                                null,
                                false
                        )
                )
        );

        assertEquals(
                HttpStatus.BAD_REQUEST,
                exception.getStatusCode()
        );

        verifyNoInteractions(phaseService);
    }

    @Test
    void shouldHideResultsDuringVoting() {

        setPhase(GamePhase.VOTING);

        var exception = assertThrows(
                ResponseStatusException.class,

                () -> service.getVoteResult(
                        CODE,
                        civilian.getSessionToken()
                )
        );

        assertEquals(
                HttpStatus.CONFLICT,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldReturnFinalVotingResults() {

        setPhase(GamePhase.VOTE_RESULTS);

        mafia.setAlive(false);

        when(day.getVoteResult())
                .thenReturn(
                        new VoteResult(
                                1,
                                VoteOutcome.ELIMINATED,
                                mafia.getId(),
                                Map.of(
                                        mafia.getId(),
                                        4,
                                        civilian.getId(),
                                        1
                                ),
                                1,
                                6,
                                5
                        )
                );

        var response = service.getVoteResult(
                CODE,
                doctor.getSessionToken()
        );

        assertEquals(
                VoteOutcome.ELIMINATED,
                response.outcome()
        );

        assertEquals(
                mafia.getId(),
                response.eliminatedPlayer().id()
        );

        assertEquals(
                4,
                response.candidates()
                        .getFirst()
                        .votes()
        );

        assertEquals(
                1,
                response.skipVotes()
        );
    }

    @Test
    void shouldPreserveTurnoutAfterElimination() {

        setPhase(GamePhase.VOTE_RESULTS);

        mafia.setAlive(false);

        when(day.getVoteResult())
                .thenReturn(
                        new VoteResult(
                                1,
                                VoteOutcome.ELIMINATED,
                                mafia.getId(),
                                Map.of(
                                        mafia.getId(),
                                        4
                                ),
                                2,
                                6,
                                6
                        )
                );

        var response = service.getDayState(
                CODE,
                doctor.getSessionToken()
        );

        assertEquals(
                6,
                response.votedPlayerCount()
        );

        assertEquals(
                6,
                response.eligibleVoterCount()
        );
    }

    @Test
    void shouldHideGameResultBeforeGameOver() {

        var exception = assertThrows(
                ResponseStatusException.class,

                () -> service.getGameResult(
                        CODE,
                        doctor.getSessionToken()
                )
        );

        assertEquals(
                HttpStatus.CONFLICT,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldReturnGameWinner() {

        setPhase(GamePhase.GAME_OVER);
        players.forEach(player -> when(game.getPlayerRole(player.getId())).thenReturn(Role.CIVILIAN));
        when(game.getPlayerRole(jester.getId())).thenReturn(Role.JESTER);
        when(game.getInitialRole(jester.getId())).thenReturn(Role.EXECUTIONER);
        when(game.departureStatus(doctor.getId())).thenReturn(GameState.DepartureStatus.DEPARTED);

        when(game.getGameResult())
                .thenReturn(
                        new GameResult(
                                Winner.JESTER,
                                1,
                                List.of(
                                        jester.getId()
                                )
                        )
                );

        var response = service.getGameResult(
                CODE,
                doctor.getSessionToken()
        );

        assertEquals(Winner.JESTER, response.winner());
        var finalJester = response.playerRoles().stream().filter(row -> row.id().equals(jester.getId())).findFirst().orElseThrow();
        assertEquals(Role.EXECUTIONER, finalJester.initialRole());
        assertEquals(Role.JESTER, finalJester.finalRole());
        assertEquals(Team.NEUTRAL, finalJester.finalTeam());
        assertEquals(com.mafija.backend.dto.FinalPlayerStatus.DEPARTED,
                response.playerRoles().stream().filter(row -> row.id().equals(doctor.getId())).findFirst().orElseThrow().finalStatus());

        assertEquals(
                1,
                response.winners().size()
        );

        assertEquals(
                jester.getId(),
                response.winners()
                        .getFirst()
                        .id()
        );
    }
}