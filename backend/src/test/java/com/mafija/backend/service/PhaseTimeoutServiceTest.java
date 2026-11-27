package com.mafija.backend.service;

import com.mafija.backend.dto.ConfirmDayRequest;
import com.mafija.backend.model.*;
import com.mafija.backend.repository.RoomRepository;
import com.mafija.backend.websocket.RoomWebSocketHandler;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class PhaseTimeoutServiceTest {

    private static final String CODE = "102030";
    private static final List<Role> ROLES =
            List.of(Role.MAFIOSO, Role.DETECTIVE, Role.CIVILIAN, Role.CIVILIAN);

    private final Player host = new Player("Host", true);
    private final Player detective = new Player("Detective", false);
    private final Player civilian = new Player("Civilian", false);
    private final Player otherCivilian = new Player("Other", false);
    private final List<Player> players = List.of(host, detective, civilian, otherCivilian);

    private final Clock clock = mock(Clock.class);
    private Instant now = Instant.EPOCH;
    private Room room;
    private GameScheduler scheduler;
    private GameService games;
    private DayGameService days;
    private ParallelNightActionService nightActions;
    private RoomWebSocketHandler updates;

    @BeforeEach
    void setUp() {
        when(clock.instant()).thenAnswer(invocation -> now);
        RoomRepository rooms = new RoomRepository();
        room = new Room(CODE, new RoomSettings(4, 60, GameMode.CLASSIC), host, clock);
        players.stream().skip(1).forEach(room::addPlayer);
        assertTrue(rooms.save(room));

        updates = mock(RoomWebSocketHandler.class);
        nightActions = new ParallelNightActionService(new ParallelNightRulesService());
        DayPhaseService dayPhases = new DayPhaseService(new DayVotingService(), new WinConditionService());
        scheduler = new GameScheduler(nightActions, new ParallelNightResolutionService(), dayPhases, updates, rooms);
        RoleAssignmentService roles = mock(RoleAssignmentService.class);
        when(roles.assignmentFor(any(Room.class))).thenReturn(new RoleAssignmentService.Assignment(ROLES, null));
        games = new GameService(rooms, roles, scheduler);
        days = new DayGameService(rooms, dayPhases);
    }

    @Test
    void allRoleConfirmationsStartNightBeforeDeadline() {
        GameState game = startGame();
        advance(10);
        players.forEach(player -> games.confirmRole(CODE, player.getSessionToken(), game.getGameId()));

        assertEquals(GamePhase.NIGHT, game.getPhase());
        assertEquals(4, game.getReadyPlayerCount());
        assertNull(game.getRoleRevealDeadline());
        assertEquals(now.plusSeconds(30), game.getParallelNightState().getDeadline());
    }

    @Test
    void schedulerStartsNightAtRoleDeadlineAndUnconfirmedPlayerCanReadRole() {
        GameState game = startGame();
        assertEquals(now.plusSeconds(30), game.getRoleRevealDeadline());
        advance(29);
        scheduler.processGames();
        assertEquals(GamePhase.ROLE_REVEAL, game.getPhase());
        verifyNoInteractions(updates);

        advance(1);
        scheduler.processGames();
        assertEquals(GamePhase.NIGHT, game.getPhase());
        assertEquals(0, game.getReadyPlayerCount());
        assertTrue(detective.isAlive());

        var role = games.getMyRole(CODE, detective.getSessionToken());
        assertEquals(Role.DETECTIVE, role.role());
        assertFalse(role.ready());
        assertEquals(game.getGameId(), role.gameId());

        Instant nightDeadline = game.getParallelNightState().getDeadline();
        advance(1);
        games.confirmRole(CODE, detective.getSessionToken(), game.getGameId());
        scheduler.processGames();
        assertEquals(nightDeadline, game.getParallelNightState().getDeadline());
        verify(updates, times(1)).notifyRoomUpdated(CODE);
    }

    @Test
    void roleConfirmationAtDeadlineStartsNightWithoutRecordingLateReadiness() {
        GameState game = startGame();
        players.stream().limit(3).forEach(player ->
                games.confirmRole(CODE, player.getSessionToken(), game.getGameId()));

        advance(30);
        var response = games.confirmRole(CODE, otherCivilian.getSessionToken(), game.getGameId());
        assertEquals(GamePhase.NIGHT, response.phase());
        assertEquals(3, response.readyPlayerCount());
        Instant nightDeadline = game.getParallelNightState().getDeadline();

        advance(1);
        scheduler.processGames();
        assertEquals(nightDeadline, game.getParallelNightState().getDeadline());
    }

    @Test
    void allLivingConfirmEarlyWithoutWaitingForEliminatedPlayer() {
        GameState game = startGame();
        startNight(game);
        civilian.setAlive(false);
        finishNight(game);
        advance(4);
        confirmDay(game, host);
        confirmDay(game, detective);
        assertEquals(GamePhase.DAY_RESULTS, game.getPhase());

        assertEquals(403, assertThrows(ResponseStatusException.class,
                () -> confirmDay(game, civilian)).getStatusCode().value());
        confirmDay(game, otherCivilian);
        assertEquals(GamePhase.DISCUSSION, game.getPhase());
        assertEquals(now.plusSeconds(60), game.getDayState().getDeadline());
    }

    @Test
    void schedulerStartsDiscussionAtMorningDeadlineAndInitializesNextRoundDeadline() {
        GameState game = startGame();
        startNight(game);
        finishNight(game);
        assertEquals(now.plusSeconds(15), game.getDayState().getDeadline());

        advance(14);
        scheduler.processGames();
        assertEquals(GamePhase.DAY_RESULTS, game.getPhase());
        advance(1);
        scheduler.processGames();
        assertEquals(GamePhase.DISCUSSION, game.getPhase());
        assertEquals(0, game.getDayState().getConfirmedPlayerCount());

        advance(60);
        scheduler.processGames();
        assertEquals(GamePhase.VOTING, game.getPhase());
        game.completeVoting(new VoteResult(1, VoteOutcome.NO_VOTES, null, Map.of(), 0, 4, 0));
        advance(10);
        scheduler.processGames();
        assertEquals(2, game.getRound());
        finishNight(game);
        assertEquals(now.plusSeconds(15), game.getDayState().getDeadline());
        assertFalse(game.getDayState().isExpired());
    }

    @Test
    void timeoutChecksWinnerAndFinishesRoomWithoutDiscussion() {
        GameState game = startGame();
        startNight(game);
        otherCivilian.setAlive(false);
        nightActions.submitAction(room, host, ParallelNightActionType.MAFIA_KILL, civilian.getId(), 1, 1);
        finishNight(game);
        assertFalse(civilian.isAlive());
        assertEquals(GamePhase.DAY_RESULTS, game.getPhase());

        advance(15);
        scheduler.processGames();
        assertEquals(GamePhase.GAME_OVER, game.getPhase());
        assertEquals(Winner.MAFIA, game.getGameResult().winner());
        assertEquals(RoomStatus.FINISHED, room.getStatus());
    }

    @Test
    void lastMorningConfirmationAndTimeoutAdvanceOnlyOnce() throws Exception {
        GameState game = startGame();
        startNight(game);
        finishNight(game);
        players.stream().limit(3).forEach(player -> confirmDay(game, player));
        advance(15);

        var start = new CountDownLatch(1);
        try (var executor = Executors.newFixedThreadPool(2)) {
            var confirmation = executor.submit(() -> {
                start.await();
                try {
                    confirmDay(game, otherCivilian);
                } catch (ResponseStatusException exception) {
                    assertEquals(409, exception.getStatusCode().value());
                }
                return null;
            });
            var timeout = executor.submit(() -> {
                start.await();
                scheduler.processGames();
                return null;
            });
            start.countDown();
            confirmation.get(5, TimeUnit.SECONDS);
            timeout.get(5, TimeUnit.SECONDS);
        }

        assertEquals(GamePhase.DISCUSSION, game.getPhase());
        assertEquals(now.plusSeconds(60), game.getDayState().getDeadline());
        assertEquals(3, game.getDayState().getConfirmedPlayerCount());
        advance(1);
        scheduler.processGames();
        assertEquals(now.plusSeconds(59), game.getDayState().getDeadline());
    }

    @Test
    void rematchGetsFreshDeadlinesAndRejectsPreviousGameRequests() {
        GameState previous = startGame();
        startNight(previous);
        finishNight(previous);
        previous.finishGame(new GameResult(Winner.TOWN, 1, List.of(detective.getId())));
        room.resetGame();

        GameState rematch = startGame();
        assertNotEquals(previous.getGameId(), rematch.getGameId());
        assertEquals(now.plusSeconds(30), rematch.getRoleRevealDeadline());
        assertEquals(409, assertThrows(ResponseStatusException.class,
                () -> games.confirmRole(CODE, host.getSessionToken(), previous.getGameId()))
                .getStatusCode().value());
        advance(29);
        scheduler.processGames();
        assertEquals(GamePhase.ROLE_REVEAL, rematch.getPhase());
        advance(1);
        scheduler.processGames();
        finishNight(rematch);
        assertEquals(409, assertThrows(ResponseStatusException.class,
                () -> days.confirmDayResults(CODE, host.getSessionToken(),
                        new ConfirmDayRequest(previous.getGameId(), 1)))
                .getStatusCode().value());
        assertEquals(0, rematch.getDayState().getConfirmedPlayerCount());
        assertEquals(now.plusSeconds(15), rematch.getDayState().getDeadline());
    }

    @Test
    void schedulerDiscardsRegistrationForPreviousGameEvenInSameRoom() {
        GameState previous = startGame();
        startNight(previous);
        finishNight(previous);
        previous.finishGame(new GameResult(Winner.TOWN, 1, List.of(detective.getId())));
        room.resetGame();

        room.startGame(ROLES);
        GameState rematch = room.getGameState();
        advance(30);
        scheduler.processGames();
        assertEquals(GamePhase.ROLE_REVEAL, rematch.getPhase());
    }

    private GameState startGame() {
        games.startGame(CODE, host.getSessionToken());
        return room.getGameState();
    }

    private void startNight(GameState game) {
        players.forEach(player -> games.confirmRole(CODE, player.getSessionToken(), game.getGameId()));
    }

    private void finishNight(GameState game) {
        assertEquals(GamePhase.NIGHT, game.getPhase());
        advance(30);
        scheduler.processGames();
        assertEquals(GamePhase.DAY_RESULTS, game.getPhase());
    }

    private void confirmDay(GameState game, Player player) {
        days.confirmDayResults(CODE, player.getSessionToken(),
                new ConfirmDayRequest(game.getGameId(), game.getRound()));
    }

    private void advance(long seconds) {
        now = now.plusSeconds(seconds);
    }
}
