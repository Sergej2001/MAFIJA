package com.mafija.roletesting;

import com.mafija.backend.controller.GameDepartureController;

import com.mafija.backend.BackendApplication;
import com.mafija.backend.controller.DayGameController;
import com.mafija.backend.controller.GameController;
import com.mafija.backend.controller.GameRematchController;
import com.mafija.backend.controller.NightGameController;
import com.mafija.backend.controller.RoomController;
import com.mafija.backend.model.*;
import com.mafija.backend.repository.RoomRepository;
import com.mafija.backend.service.*;
import com.mafija.backend.support.ParallelNightFixture;
import com.mafija.backend.websocket.RoomWebSocketHandler;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.WebSocketSession;
import tools.jackson.databind.ObjectMapper;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static com.mafija.backend.model.GamePhase.*;
import static com.mafija.backend.model.GameState.DepartureStatus.*;
import static com.mafija.backend.model.Role.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(classes = BackendApplication.class, properties = "spring.profiles.active=role-testing")
class LocalDepartureHttpTest {
    @Autowired RoomRepository repository;
    @Autowired RoomWebSocketHandler updates;
    @Autowired GameController gameController;
    @Autowired RoomController roomController;
    @Autowired DayGameController dayController;
    @Autowired NightGameController nightController;
    @Autowired GameRematchController rematchController;
    @Autowired ParallelNightActionService actions;
    @Autowired ParallelNightResolutionService resolution;
    @Autowired DayPhaseService day;
    @Autowired WebApplicationContext context;

    private final ObjectMapper json = new ObjectMapper();
    private final ParallelNightFixture clock = new ParallelNightFixture();
    private final String path = "/api/rooms/123569";
    private GameScheduler scheduler;
    private Room room;
    private MockMvc mvc;
    private GameState game;
    private List<Player> players;

    @BeforeEach
    void prepare() {
        prepareRoles(List.of(MAFIOSO, MAFIOSO, DETECTIVE, PRIEST, CIVILIAN, CIVILIAN, CIVILIAN, CIVILIAN), null);
    }

    private void prepareRoles(List<Role> roles, Integer executionerTarget) {
        if (room != null) repository.deleteByCode(room.getCode());
        var host = new Player("Host", true);
        var settings = new RoomSettings(8, 60, GameMode.CUSTOM, new CustomRules(2,
                CustomRules.defaults().roleStatuses(), 15, 15, true, true, true));
        room = new Room("123569", settings, host, clock);
        for (int i = 1; i < roles.size(); i++) room.addPlayer(new Player("Player " + i, false));
        players = room.getPlayers();
        assertTrue(repository.save(room));
        room.startGame(roles, executionerTarget == null ? null : id(executionerTarget));
        game = room.getGameState();
        scheduler = new GameScheduler(actions, resolution, day, updates, repository);
        scheduler.registerRoom(room);
        mvc = MockMvcBuilders.standaloneSetup(new GameDepartureController(repository, scheduler, updates),
                gameController, roomController, dayController, nightController, rematchController).build();
    }

    @AfterEach
    void cleanup() {
        repository.deleteByCode(room.getCode());
    }

    @Test
    void productionEndpointRevokesPrivateAccessAndIsIdempotentUnderSameGameId() throws Exception {
        var normal = MockMvcBuilders.webAppContextSetup(context).build();
        normal.perform(post(path + "/game/leave").contentType("application/json")
                        .content(json.writeValueAsString(Map.of("gameId", game.getGameId()))))
                .andExpect(status().isUnauthorized());
        mvc.perform(post(path + "/game/leave").contentType("application/json")
                        .content(json.writeValueAsString(Map.of("gameId", game.getGameId()))))
                .andExpect(status().isUnauthorized());
        request("/game/leave", 0, Map.of("gameId", "broken")).andExpect(status().isBadRequest());
        request("/game/leave", 0, Map.of("gameId", UUID.randomUUID())).andExpect(status().isConflict());
        leave(0);
        leave(0);
        assertEquals(PENDING, game.departureStatus(id(0)));
        assertTrue(players.get(0).isAlive());
        assertFalse(players.get(0).isHost());
        assertTrue(players.get(1).isHost());
        assertEquals(ROLE_REVEAL, game.getPhase());
        request("/game/ready", 0, Map.of("gameId", game.getGameId())).andExpect(status().isUnauthorized());
        privateGet("/game/session", 0).andExpect(status().isUnauthorized());
        privateGet("/game/my-role", 0).andExpect(status().isUnauthorized());
        privateGet("/game/night/detective-reports", 0).andExpect(status().isUnauthorized());
        mvc.perform(get(path)).andExpect(status().isOk())
                .andExpect(jsonPath("$.players[0].role").doesNotExist())
                .andExpect(jsonPath("$.players[0].departureStatus").doesNotExist());
        for (int i = 1; i < players.size(); i++) {
            request("/game/ready", i, Map.of("gameId", game.getGameId())).andExpect(status().isOk());
        }
        assertEquals(ROLE_REVEAL, game.getPhase());
        clock.advanceTo(game.getRoleRevealDeadline());
        scheduler.processGames();
        assertEquals(NIGHT, game.getPhase());
        assertEquals(DEPARTED, game.departureStatus(id(0)));
        assertFalse(players.get(0).isAlive());
        assertNull(game.getLastDeath(id(0)));
    }

    @Test
    void pendingNightBallotsSurviveAndWholeNightFinalizesBothDepartures() throws Exception {
        ready();
        ballot(0, 4, 1, 200);
        ballot(1, 5, 1, 200);
        request("/game/night/action", 2, Map.of("gameId", game.getGameId(), "round", 1,
                "mafiaVotingRound", 1, "actionType", "INVESTIGATE", "targetId", id(0)))
                .andExpect(status().isOk());
        leave(2);
        tickNight();
        assertEquals(2, game.getParallelNightState().getMafiaVotingRound());
        assertEquals(Set.of(id(4), id(5)), game.getParallelNightState().getMafiaCandidates());
        assertEquals(PENDING, game.departureStatus(id(2)));
        ballot(0, 4, 2, 200);
        ballot(1, 5, 2, 200);
        leave(0);
        ballot(0, 5, 2, 401);
        tickNight();
        assertEquals(3, game.getParallelNightState().getMafiaVotingRound());
        assertEquals(PENDING, game.departureStatus(id(0)));
        assertEquals(PENDING, game.departureStatus(id(2)));
        leave(1);
        ballot(1, 5, 3, 401);
        tickNight();
        assertEquals(DAY_RESULTS, game.getPhase());
        assertEquals(DEPARTED, game.departureStatus(id(0)));
        assertEquals(DEPARTED, game.departureStatus(id(1)));
        assertTrue(game.getNightResult().eliminatedPlayerIds().isEmpty());
        assertEquals(DEPARTED, game.departureStatus(id(2)));
        assertEquals(1, game.getDetectiveReports(id(2)).size());
        assertTrue(game.getLifeEvents().isEmpty());
    }

    @Test
    void socketClosureAloneDoesNotChangeMembershipOrHost() {
        var socket = mock(WebSocketSession.class);
        when(socket.getId()).thenReturn("connection");
        updates.afterConnectionClosed(socket, CloseStatus.NORMAL);
        assertTrue(players.getFirst().isHost());
        assertTrue(room.findPlayerByToken(players.getFirst().getSessionToken()).isPresent());
        assertNull(game.departureStatus(id(0)));
    }

    @Test
    void preservesAcceptedDayBallotsAndFinalizesBeforeWinnerEvaluation() throws Exception {
        ready();
        tickNight();
        clock.advanceTo(game.getDayState().getDeadline());
        scheduler.processGames();
        assertEquals(DISCUSSION, game.getPhase());
        request("/game/day/discussion-skip", 4, Map.of("gameId", game.getGameId(), "round", 1, "skip", true))
                .andExpect(status().isOk());
        leave(4);
        assertEquals(PENDING, game.departureStatus(id(4)));
        assertEquals(1, game.getDayState().getDiscussionSkipVoteCount(Set.copyOf(players.stream().map(Player::getId).toList())));
        request("/game/day/discussion-skip", 4, Map.of("gameId", game.getGameId(), "round", 1, "skip", false))
                .andExpect(status().isUnauthorized());
        clock.advanceTo(game.getDayState().getDeadline());
        scheduler.processGames();
        assertEquals(VOTING, game.getPhase());
        assertEquals(DEPARTED, game.departureStatus(id(4)));
        request("/game/day/vote", 5, Map.of("gameId", game.getGameId(), "round", 1, "skip", false, "targetId", id(0)))
                .andExpect(status().isOk());
        leave(5);
        assertTrue(game.getDayState().getVotes().containsKey(id(5)));
        clock.advanceTo(game.getDayState().getDeadline());
        scheduler.processGames();
        assertEquals(VOTE_RESULTS, game.getPhase());
        assertEquals(1, game.getDayState().getVoteResult().submittedVotes());
        assertEquals(id(0), game.getDayState().getVoteResult().eliminatedPlayerId());
        assertEquals(DEPARTED, game.departureStatus(id(5)));
        assertNull(game.getLastDeath(id(5)));
        privateGet("/game/day/vote-result", 3).andExpect(status().isOk())
                .andExpect(jsonPath("$.eliminatedPlayer.role").value("MAFIOSO"));
    }

    @Test
    void transferPrefersVerifiedConnectionsAndCanSelectADeadSpectator() {
        players.get(3).setAlive(false);
        synchronized (room) {
            assertTrue(room.requestDeparture(players.getFirst(), Set.of(id(3), id(4))));
            assertTrue(players.get(3).isHost());
            assertTrue(room.requestDeparture(players.get(3), Set.of(id(4))));
            assertTrue(players.get(4).isHost());
        }
        assertEquals(PENDING, game.departureStatus(id(3)));
        assertFalse(players.getFirst().isHost());
        assertFalse(players.get(3).isHost());
        assertNull(game.departureStatus(id(1)));
    }

    @Test
    void allMembersLeavingClosesRoomAndUnregistersTimerAtBoundary() throws Exception {
        for (int i = 0; i < players.size(); i++) leave(i);
        assertTrue(repository.findByCode(room.getCode()).isPresent());
        assertEquals(ROLE_REVEAL, game.getPhase());
        clock.advanceTo(game.getRoleRevealDeadline());
        scheduler.processGames();
        assertTrue(repository.findByCode(room.getCode()).isEmpty());
        assertEquals(Winner.DRAW, game.getGameResult().winner());
        assertTrue(game.getGameResult().winnerPlayerIds().isEmpty());
        assertTrue(((Map<?, ?>) ReflectionTestUtils.getField(scheduler, "activeRooms")).isEmpty());
    }

    @Test
    void previouslyEliminatedDepartureCannotWinWithTownAndRetainsOriginalDeath() throws Exception {
        ready();
        ballot(0, 4, 1, 200);
        tickNight();
        assertNotNull(game.getLastDeath(id(4)));
        assertFalse(players.get(4).isAlive());
        leave(4);
        leave(0);
        leave(1);
        assertEquals(PENDING, game.departureStatus(id(4)));
        clock.advanceTo(game.getDayState().getDeadline());
        scheduler.processGames();
        assertEquals(GAME_OVER, game.getPhase());
        assertEquals(DEPARTED, game.departureStatus(id(4)));
        assertEquals(Winner.TOWN, game.getGameResult().winner());
        assertFalse(game.getGameResult().winnerPlayerIds().contains(id(4)));
        assertEquals(1, game.getLifeEvents().size());
    }

    @Test
    void blocksRevivalOfDepartingSpectatorAndPreservesPriestAbility() throws Exception {
        ready();
        ballot(0, 4, 1, 200);
        tickNight();
        for (int i = 0; i < 4; i++) {
            clock.advanceTo(game.getDayState().getDeadline());
            scheduler.processGames();
        }
        assertEquals(NIGHT, game.getPhase());
        assertNotNull(game.getLastDeath(id(4)));
        request("/game/night/action", 3, Map.of("gameId", game.getGameId(), "round", 2,
                "mafiaVotingRound", 1, "actionType", "REVIVE", "targetId", id(4)))
                .andExpect(status().isOk());
        leave(4);
        tickNight();
        assertEquals(DEPARTED, game.departureStatus(id(4)));
        assertTrue(game.getNightResult().revivedPlayerIds().isEmpty());
        assertTrue(game.hasRevival(id(3)));
        assertEquals(1, game.getLifeEvents().size());
    }

    @Test
    void finishedDeparturePreservesResultAndRematchPrunesMembership() throws Exception {
        ready();
        ballot(0, 6, 1, 200);
        tickNight();
        assertEquals(DAY_RESULTS, game.getPhase());
        game.finishGame(new GameResult(Winner.MAFIA, 1, List.of(id(0), id(1))));
        scheduler.processGames();
        var result = game.getGameResult();
        leave(0);
        leave(0);
        assertSame(result, game.getGameResult());
        assertEquals(DEPARTED, game.departureStatus(id(0)));
        request("/game/reset", 0, Map.of("gameId", game.getGameId())).andExpect(status().isUnauthorized());
        request("/game/reset", 1, Map.of("gameId", game.getGameId())).andExpect(status().isOk());
        assertEquals(RoomStatus.WAITING, room.getStatus());
        assertFalse(room.getPlayers().contains(players.getFirst()));
        mvc.perform(post(path + "/join").contentType("application/json").content("{\"nickname\":\"Host\"}"))
                .andExpect(status().isOk());
        room.startGame(List.of(MAFIOSO, DETECTIVE, PRIEST, CIVILIAN, CIVILIAN, CIVILIAN, CIVILIAN, CIVILIAN));
        assertNotEquals(game.getGameId(), room.getGameState().getGameId());
        request("/game/leave", 1, Map.of("gameId", game.getGameId())).andExpect(status().isConflict());
    }

    @Test
    void heartbeatAuthenticatesExpiresAndFreshestConnectionKeepsMembership() throws Exception {
        var http = MockMvcBuilders.webAppContextSetup(context).build();
        http.perform(post(path + "/presence")).andExpect(status().isUnauthorized());
        http.perform(post(path + "/presence").header("X-Session-Token", "invalid"))
                .andExpect(status().isUnauthorized());
        heartbeat(http, 1, 204);
        heartbeat(http, 2, 204);
        clock.advanceTo(clock.instant().plusSeconds(25));
        heartbeat(http, 2, 204);
        clock.advanceTo(clock.instant().plusSeconds(5));
        var oldSocket = mock(WebSocketSession.class);
        when(oldSocket.getId()).thenReturn("old");
        updates.afterConnectionClosed(oldSocket, CloseStatus.NORMAL);
        assertTrue(players.getFirst().isHost());
        leave(0);
        assertTrue(players.get(2).isHost());
        heartbeat(http, 0, 401);
        clock.advanceTo(clock.instant().plusSeconds(30));
        leave(2);
        assertTrue(players.get(1).isHost());
    }

    @Test
    void departureTransformsExecutionerAndSilencerWithoutDeath() throws Exception {
        prepareRoles(List.of(MAFIOSO, SILENCER, EXECUTIONER, CIVILIAN, CIVILIAN, CIVILIAN, CIVILIAN, CIVILIAN), 4);
        ready();
        leave(0);
        leave(4);
        tickNight();
        assertEquals(JESTER, game.getPlayerRole(id(2)));
        assertNull(game.getExecutionerTarget(id(2)));
        assertEquals(MAFIOSO, game.getPlayerRole(id(1)));
        assertTrue(game.hasSilencerTransformationNotice(id(1)));
        assertTrue(game.getLifeEvents().isEmpty());
        assertTrue(game.getNightResult().eliminatedPlayerIds().isEmpty());
        privateGet("/game/my-role", 1).andExpect(status().isOk())
                .andExpect(jsonPath("$.lifecycleNotice.silencerTransformed").value(true));
        privateGet("/game/my-role", 3).andExpect(status().isOk())
                .andExpect(jsonPath("$.lifecycleNotice").doesNotExist());
    }

    @Test
    void mimicLosesItsTargetUnlessSameNightProducedActualDeath() throws Exception {
        for (boolean attack : List.of(false, true)) {
            prepareRoles(List.of(MAFIOSO, MAFIOSO, MIMIC, DETECTIVE, CIVILIAN, CIVILIAN, CIVILIAN, CIVILIAN), null);
            ready();
            request("/game/night/action", 2, Map.of("gameId", game.getGameId(), "round", 1,
                    "mafiaVotingRound", 1, "actionType", "MIMIC_TARGET", "targetId", id(3))).andExpect(status().isOk());
            if (attack) ballot(0, 3, 1, 200);
            leave(3);
            tickNight();
            assertEquals(attack ? DETECTIVE : MIMIC, game.getPlayerRole(id(2)));
            assertNull(game.getMimicTarget(id(2)));
            assertFalse(game.canChooseMimicTarget(id(2)));
            assertEquals(attack ? 1 : 0, game.getLifeEvents().size());
            assertEquals(attack ? List.of(id(3)) : List.of(), game.getNightResult().eliminatedPlayerIds());
        }
    }

    @Test
    void departingMimicDoesNotInheritAnActualDeathAndCannotWin() throws Exception {
        prepareRoles(List.of(MAFIOSO, MAFIOSO, MIMIC, DETECTIVE, CIVILIAN, CIVILIAN, CIVILIAN, CIVILIAN), null);
        ready();
        request("/game/night/action", 2, Map.of("gameId", game.getGameId(), "round", 1,
                "mafiaVotingRound", 1, "actionType", "MIMIC_TARGET", "targetId", id(3))).andExpect(status().isOk());
        ballot(0, 3, 1, 200);
        leave(2);
        leave(3);
        tickNight();
        assertEquals(MIMIC, game.getPlayerRole(id(2)));
        assertEquals(1, game.getLifeEvents().size());
        assertEquals(List.of(id(3)), game.getNightResult().eliminatedPlayerIds());
    }

    @Test
    void revealBoundaryCanEndBeforeNightAndTeamWithoutEligibleMembersDraws() throws Exception {
        for (boolean leaveMafia : List.of(false, true)) {
            prepareRoles(List.of(MAFIOSO, JESTER, DETECTIVE, CIVILIAN, CIVILIAN, CIVILIAN, CIVILIAN, CIVILIAN), null);
            for (int actor = leaveMafia ? 0 : 2; actor < 8; actor++) {
                if (actor != 1) leave(actor);
            }
            clock.advanceTo(game.getRoleRevealDeadline());
            scheduler.processGames();
            assertEquals(GAME_OVER, game.getPhase());
            assertEquals(leaveMafia ? Winner.DRAW : Winner.MAFIA, game.getGameResult().winner());
            assertEquals(leaveMafia ? List.of() : List.of(id(0)), game.getGameResult().winnerPlayerIds());
            assertNull(game.getParallelNightState());
        }
    }

    @Test
    void onlyMafiosoEliminatedByDayVotePublishesTownAudioFinale() throws Exception {
        prepareRoles(List.of(MAFIOSO, CIVILIAN, CIVILIAN, CIVILIAN, CIVILIAN), null);
        ready();
        ballot(0, 1, 1, 200);
        tickNight();
        tickDay();
        assertEquals(DISCUSSION, game.getPhase());
        tickDay();
        assertEquals(VOTING, game.getPhase());

        for (int voter : new int[] {2, 3, 4}) {
            request("/game/day/vote", voter, Map.of("gameId", game.getGameId(), "round", 1,
                    "skip", false, "targetId", id(0))).andExpect(status().isOk());
        }
        if (game.getPhase() == VOTING) tickDay();
        assertEquals(VOTE_RESULTS, game.getPhase());
        assertEquals(VoteOutcome.ELIMINATED, room.audio().status().scene().voteOutcome());
        assertNull(room.audio().status().scene().winner());
        tickDay();
        assertEquals(GAME_OVER, game.getPhase());
        assertEquals(Winner.TOWN, room.audio().status().scene().winner());
        assertEquals(game.getGameId(), room.audio().status().gameId());
    }

    @Test
    void discussionBoundaryRechecksVictoryWhenSerialKillerAndLastMafiosoLeave() throws Exception {
        prepareRoles(List.of(MAFIOSO, CIVILIAN, SERIAL_KILLER, DETECTIVE, CIVILIAN, CIVILIAN, CIVILIAN, CIVILIAN), null);
        ready();
        tickNight();
        tickDay();
        assertEquals(DISCUSSION, game.getPhase());
        leave(0);
        leave(2);
        tickDay();
        assertEquals(GAME_OVER, game.getPhase());
        assertEquals(Winner.TOWN, game.getGameResult().winner());
        assertFalse(game.getGameResult().winnerPlayerIds().contains(id(2)));
    }

    @Test
    void realDayEliminationTakesPriorityAndDepartingSpecialWinnersAreExcluded() throws Exception {
        for (int variant = 0; variant < 3; variant++) {
            boolean jester = variant == 2;
            prepareRoles(List.of(MAFIOSO, DETECTIVE, jester ? JESTER : EXECUTIONER,
                    CIVILIAN, CIVILIAN, CIVILIAN, CIVILIAN, CIVILIAN), jester ? null : 4);
            ready();
            tickNight();
            tickDay();
            tickDay();
            int target = jester ? 2 : 4;
            request("/game/day/vote", 1, Map.of("gameId", game.getGameId(), "round", 1, "skip", false,
                    "targetId", id(target))).andExpect(status().isOk());
            leave(target);
            if (variant == 1) leave(2);
            tickDay();
            assertEquals(1, game.getLifeEvents().size());
            assertEquals(id(target), game.getDayState().getVoteResult().eliminatedPlayerId());
            assertEquals(DEPARTED, game.departureStatus(id(target)));
            tickDay();
            if (variant == 0) {
                assertEquals(Winner.EXECUTIONER, game.getGameResult().winner());
                assertEquals(List.of(id(2)), game.getGameResult().winnerPlayerIds());
            } else {
                assertEquals(NIGHT, game.getPhase());
                assertNull(game.getGameResult());
            }
        }
    }

    @Test
    void runoffUsesOnlyProspectiveCandidatesAndRequiresAnEligibleMafiosoForAutomaticAttack() throws Exception {
        for (int variant = 0; variant < 3; variant++) {
            prepareRoles(List.of(MAFIOSO, MAFIOSO, DETECTIVE, PRIEST, CIVILIAN, CIVILIAN, CIVILIAN, CIVILIAN), null);
            ready();
            ballot(0, 4, 1, 200);
            ballot(1, 5, 1, 200);
            leave(4);
            if (variant == 1) leave(5);
            if (variant == 2) {
                leave(0);
                leave(1);
            }
            tickNight();
            assertEquals(DAY_RESULTS, game.getPhase());
            assertEquals(variant == 0 ? List.of(id(5)) : List.of(), game.getNightResult().eliminatedPlayerIds());
            assertNull(game.getLastDeath(id(4)));
        }
    }

    @Test
    void leaveDuringVoteResultsWaitsForResultsDeadlineBeforeEndingGame() throws Exception {
        prepareRoles(List.of(MAFIOSO, DETECTIVE, PRIEST, CIVILIAN, CIVILIAN, CIVILIAN, CIVILIAN, CIVILIAN), null);
        ready();
        tickNight();
        tickDay();
        tickDay();
        tickDay();
        assertEquals(VOTE_RESULTS, game.getPhase());
        leave(0);
        assertEquals(PENDING, game.departureStatus(id(0)));
        scheduler.processGames();
        assertEquals(VOTE_RESULTS, game.getPhase());
        tickDay();
        assertEquals(DEPARTED, game.departureStatus(id(0)));
        assertEquals(Winner.TOWN, game.getGameResult().winner());
    }

    @Test
    void decisiveBallotAlreadyAcceptedStaysValidWhenLastMafiosoLeavesDuringRunoff() throws Exception {
        ready();
        ballot(0, 4, 1, 200);
        ballot(1, 5, 1, 200);
        tickNight();
        assertEquals(2, game.getParallelNightState().getMafiaVotingRound());
        leave(0);
        ballot(1, 5, 2, 200);
        leave(1);
        tickNight();
        assertEquals(List.of(id(5)), game.getNightResult().eliminatedPlayerIds());
        assertEquals(DEPARTED, game.departureStatus(id(0)));
        assertEquals(DEPARTED, game.departureStatus(id(1)));
    }

    private void heartbeat(MockMvc http, int actor, int expected) throws Exception {
        http.perform(post(path + "/presence").header("X-Session-Token", players.get(actor).getSessionToken()))
                .andExpect(status().is(expected));
    }

    private void tickDay() {
        clock.advanceTo(game.getDayState().getDeadline());
        scheduler.processGames();
    }

    private UUID id(int index) {
        return players.get(index).getId();
    }

    private void ready() {
        players.forEach(player -> game.markPlayerReady(player.getId()));
        assertEquals(NIGHT, game.getPhase());
    }

    private void tickNight() {
        clock.advanceTo(game.getParallelNightState().getDeadline());
        scheduler.processGames();
    }

    private void leave(int actor) throws Exception {
        request("/game/leave", actor, Map.of("gameId", game.getGameId())).andExpect(status().isAccepted());
    }

    private void ballot(int actor, int target, int round, int expected) throws Exception {
        request("/game/night/action", actor, Map.of("gameId", game.getGameId(), "round", 1,
                "mafiaVotingRound", round, "actionType", "MAFIA_KILL", "targetId", id(target)))
                .andExpect(status().is(expected));
    }

    private ResultActions request(String endpoint, int actor, Map<String, ?> body) throws Exception {
        return mvc.perform(post(path + endpoint).header("X-Session-Token", players.get(actor).getSessionToken())
                .contentType("application/json").content(json.writeValueAsString(body)));
    }

    private ResultActions privateGet(String endpoint, int actor) throws Exception {
        return mvc.perform(get(path + endpoint).header("X-Session-Token", players.get(actor).getSessionToken()));
    }
}
