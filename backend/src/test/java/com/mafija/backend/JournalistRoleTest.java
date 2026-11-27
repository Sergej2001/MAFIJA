package com.mafija.backend;

import com.mafija.backend.model.*;
import com.mafija.backend.repository.RoomRepository;
import com.mafija.backend.service.ParallelNightActionService;
import com.mafija.backend.service.ParallelNightRulesService;
import com.mafija.backend.service.RoleAssignmentService;
import com.mafija.backend.support.ParallelNightFixture;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Executors;

import static com.mafija.backend.model.ParallelNightActionType.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
class JournalistRoleTest {

    private static final String CODE = "937419";
    private static final String ROOM = "/api/rooms/" + CODE;
    private static final String NIGHT = ROOM + "/game/night";
    private static final String REPORTS = NIGHT + "/journalist-reports";
    private static final List<Role> ROLES = List.of(Role.MAFIOSO, Role.SILENCER, Role.CLEANER, Role.FRAMER,
            Role.JOURNALIST, Role.DETECTIVE, Role.CIVILIAN, Role.JESTER, Role.DOCTOR);

    @Autowired private RoomRepository rooms;
    @Autowired private WebApplicationContext context;

    private final ParallelNightFixture clock = new ParallelNightFixture();
    private final ParallelNightActionService actions = new ParallelNightActionService(new ParallelNightRulesService());
    private final Player mafia = new Player("Mafia", true);
    private final Player silencer = new Player("Silencer", false);
    private final Player cleaner = new Player("Cleaner", false);
    private final Player framer = new Player("Framer", false);
    private final Player journalist = new Player("Journalist", false);
    private final Player detective = new Player("Detective", false);
    private final Player civilian = new Player("Civilian", false);
    private final Player jester = new Player("Jester", false);
    private final Player doctor = new Player("Doctor", false);
    private final Room room = new Room(CODE, new RoomSettings(9, 60, GameMode.EXTENDED), mafia, clock);
    private MockMvc mvc;

    @BeforeEach
    void prepare() {
        List.of(silencer, cleaner, framer, journalist, detective, civilian, jester, doctor).forEach(room::addPlayer);
        assertTrue(rooms.save(room));
        startGame();
        mvc = MockMvcBuilders.webAppContextSetup(context).build();
    }

    @AfterEach
    void removeRoom() {
        rooms.deleteByCode(CODE);
    }

    @Test
    void journalistIsTownAndAbsentFromExistingAutomaticDistributions() {
        assertEquals(Team.TOWN, Role.JOURNALIST.getTeam());
        var assignment = new RoleAssignmentService();
        for (GameMode mode : GameMode.values()) {
            for (int count = 4; count <= 20; count++) {
                assertFalse(assignment.generateRoles(count, mode).contains(Role.JOURNALIST));
            }
        }
    }

    @ParameterizedTest
    @CsvSource({
            "DETECTIVE, DOCTOR, true",
            "MAFIOSO, CLEANER, true",
            "MAFIOSO, SILENCER, true",
            "CIVILIAN, MAFIOSO, false",
            "JESTER, CIVILIAN, false",
            "JESTER, MAFIOSO, false"
    })
    void comparesActualTeams(Role first, Role second, boolean sameTeam) throws Exception {
        submitPair(player(first), player(second)).andExpect(status().isOk());
        clock.finish(room);
        read(REPORTS, journalist).andExpect(jsonPath("$.reports[0].sameTeam").value(sameTeam));
    }

    @Test
    void cleaningAndFramingOnlyAffectDetectiveResults() throws Exception {
        submit(cleaner, CLEAN, mafia);
        submit(detective, INVESTIGATE, mafia);
        submitPair(mafia, framer).andExpect(status().isOk());
        clock.finish(room);
        assertFalse(game().getInvestigationResult(detective.getId()).mafia());
        assertTrue(game().getJournalistReports(journalist.getId()).getFirst().sameTeam());

        nextNight();
        submit(framer, FRAME, civilian);
        submit(detective, INVESTIGATE, civilian);
        submitPair(civilian, doctor).andExpect(status().isOk());
        clock.finish(room);
        assertTrue(game().getInvestigationResult(detective.getId()).mafia());
        assertTrue(game().getJournalistReports(journalist.getId()).getLast().sameTeam());
    }

    @Test
    void rejectsIncompleteOrInvalidPairsAndPreservesPreviouslyAcceptedPair() throws Exception {
        submitPair(mafia, null).andExpect(status().isBadRequest());
        assertNull(night().getComparison(journalist.getId()));
        submitPair(mafia, detective).andExpect(status().isOk());
        var accepted = new ParallelNightState.TargetPair(mafia.getId(), detective.getId());

        doctor.setAlive(false);
        submitPair(mafia, null).andExpect(status().isBadRequest());
        submitPair(mafia, mafia).andExpect(status().isBadRequest());
        submitPair(journalist, mafia).andExpect(status().isBadRequest());
        submitPair(mafia, journalist).andExpect(status().isBadRequest());
        submitPair(doctor, mafia).andExpect(status().isBadRequest());
        submitPair(mafia, doctor).andExpect(status().isBadRequest());
        submitPair(game().getGameId(), mafia.getId(), UUID.randomUUID(), game().getRound(), 1)
                .andExpect(status().isBadRequest());
        assertEquals(accepted, night().getComparison(journalist.getId()));

        clock.finish(room);
        var report = game().getJournalistReports(journalist.getId()).getFirst();
        assertEquals(mafia.getId(), report.first().id());
        assertEquals(detective.getId(), report.second().id());
    }

    @Test
    void canReplaceThePairAndRecoverItInANewAuthenticatedRequest() throws Exception {
        submitPair(mafia, detective).andExpect(status().isOk());
        submitPair(civilian, detective).andExpect(status().isOk());
        read(NIGHT, journalist)
                .andExpect(jsonPath("$.actions[0].selectedTargetIds[0]").value(civilian.getId().toString()))
                .andExpect(jsonPath("$.actions[0].selectedTargetIds[1]").value(detective.getId().toString()));
        read(NIGHT, detective).andExpect(jsonPath("$.actions[0].selectedTargetIds").doesNotExist());

        clock.finish(room);
        read(ROOM + "/game/session", journalist)
                .andExpect(jsonPath("$.privateRole.role").value("JOURNALIST"))
                .andExpect(jsonPath("$..reports").isEmpty());
        read(REPORTS, journalist)
                .andExpect(jsonPath("$.gameId").value(game().getGameId().toString()))
                .andExpect(jsonPath("$.reports[0].first.id").value(civilian.getId().toString()))
                .andExpect(jsonPath("$.reports[0].second.id").value(detective.getId().toString()))
                .andExpect(jsonPath("$.reports[0].sameTeam").value(true));

        nextNight();
        read(NIGHT, journalist).andExpect(jsonPath("$.actions[0].selectedTargetIds").isEmpty());
        read(REPORTS, journalist).andExpect(jsonPath("$.reports.length()").value(1));
    }

    @Test
    void concurrentUpdatesLeaveOneCompleteAcceptedPair() throws Exception {
        var firstPair = new ParallelNightState.TargetPair(mafia.getId(), detective.getId());
        var secondPair = new ParallelNightState.TargetPair(civilian.getId(), jester.getId());

        try (var executor = Executors.newFixedThreadPool(2)) {
            var first = executor.submit(() -> submitPair(mafia, detective).andExpect(status().isOk()));
            var second = executor.submit(() -> submitPair(civilian, jester).andExpect(status().isOk()));
            first.get();
            second.get();
        }

        assertTrue(List.of(firstPair, secondPair).contains(night().getComparison(journalist.getId())));
    }

    @Test
    void singleTargetActionsKeepTheirExistingRequestAndResponse() throws Exception {
        String action = """
                {"gameId":"%s","actionType":"INVESTIGATE","targetId":"%s","round":1,"mafiaVotingRound":1%s}
                """;
        mvc.perform(post(NIGHT + "/action").header("X-Session-Token", detective.getSessionToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(action.formatted(game().getGameId(), mafia.getId(), "")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.actions[0].selectedTargetId").value(mafia.getId().toString()))
                .andExpect(jsonPath("$.actions[0].selectedTargetIds").doesNotExist());

        mvc.perform(post(NIGHT + "/action").header("X-Session-Token", detective.getSessionToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(action.formatted(game().getGameId(), civilian.getId(),
                                ",\"secondTargetId\":\"" + doctor.getId() + "\"")))
                .andExpect(status().isBadRequest());
        assertEquals(mafia.getId(), night().getSelectedTarget(detective.getId(), INVESTIGATE));
    }

    @Test
    void fewerThanTwoTargetsDoesNotBlockNightOrProduceAReport() throws Exception {
        room.getPlayers().stream().filter(player -> player != journalist && player != civilian)
                .forEach(player -> player.setAlive(false));

        read(NIGHT, journalist).andExpect(jsonPath("$.canAct").value(false));
        clock.finish(room);
        assertEquals(GamePhase.DAY_RESULTS, game().getPhase());
        read(REPORTS, journalist).andExpect(jsonPath("$.reports").isEmpty());
    }

    @Test
    void noAcceptedPairWithAvailableTargetsProducesNoReport() throws Exception {
        submitPair(mafia, null).andExpect(status().isBadRequest());
        clock.finish(room);
        read(REPORTS, journalist).andExpect(jsonPath("$.reports").isEmpty());
    }

    @Test
    void onlyOwnerCanReadReportsEvenAfterDying() throws Exception {
        submitPair(mafia, silencer).andExpect(status().isOk());
        submit(mafia, MAFIA_KILL, journalist);
        clock.finish(room);

        assertFalse(journalist.isAlive());
        mvc.perform(get(REPORTS)).andExpect(status().isUnauthorized());
        mvc.perform(get(REPORTS).header("X-Session-Token", "invalid"))
                .andExpect(status().isUnauthorized());
        for (Player other : room.getPlayers()) {
            if (other != journalist) read(REPORTS, other).andExpect(status().isForbidden());
        }

        read(REPORTS, journalist)
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.reports[0].sameTeam").value(true))
                .andExpect(jsonPath("$.reports[0].first.nickname").value(mafia.getNickname()))
                .andExpect(jsonPath("$.reports[0].second.nickname").value(silencer.getNickname()))
                .andExpect(jsonPath("$..role").isEmpty())
                .andExpect(jsonPath("$..team").isEmpty())
                .andExpect(jsonPath("$..ownerId").isEmpty());
        mvc.perform(get(ROOM)).andExpect(status().isOk())
                .andExpect(jsonPath("$..selectedTargetIds").isEmpty())
                .andExpect(jsonPath("$..reports").isEmpty())
                .andExpect(jsonPath("$..role").isEmpty());
        read(NIGHT + "/result", civilian).andExpect(jsonPath("$..reports").isEmpty());
    }

    @Test
    void selectedTargetDyingDuringNightStillCountsInComparison() throws Exception {
        submitPair(doctor, detective).andExpect(status().isOk());
        submit(mafia, MAFIA_KILL, doctor);
        clock.finish(room);

        assertFalse(doctor.isAlive());
        assertTrue(game().getJournalistReports(journalist.getId()).getFirst().sameTeam());
    }

    @Test
    void runoffLocksAndPreservesThePair() throws Exception {
        submitPair(mafia, silencer).andExpect(status().isOk());
        submit(mafia, MAFIA_KILL, civilian);
        submit(silencer, MAFIA_KILL, doctor);
        clock.advanceTo(night().getDeadline());
        assertTrue(actions.processDeadline(room));
        assertEquals(2, night().getMafiaVotingRound());

        submitPair(civilian, detective).andExpect(status().isConflict());
        read(NIGHT, journalist)
                .andExpect(jsonPath("$.canAct").value(false))
                .andExpect(jsonPath("$.actions[0].selectedTargetIds[0]").value(mafia.getId().toString()))
                .andExpect(jsonPath("$.actions[0].selectedTargetIds[1]").value(silencer.getId().toString()));
        submit(mafia, MAFIA_KILL, civilian);
        clock.finish(room);
        assertTrue(game().getJournalistReports(journalist.getId()).getFirst().sameTeam());
    }

    @Test
    void rejectsWrongRoundAndExpiredRequests() throws Exception {
        submitPair(game().getGameId(), mafia.getId(), civilian.getId(), 2, 1)
                .andExpect(status().isConflict());
        clock.advanceTo(night().getDeadline());
        submitPair(mafia, civilian).andExpect(status().isConflict());
        assertNull(night().getComparison(journalist.getId()));
    }

    @Test
    void rematchClearsReportsAndRejectsStalePreviousGameRequests() throws Exception {
        UUID previous = game().getGameId();
        submitPair(mafia, silencer).andExpect(status().isOk());
        clock.finish(room);
        game().finishGame(new GameResult(Winner.TOWN, 1, List.of(journalist.getId())));
        assertTrue(room.markGameFinished());
        room.resetGame();
        startGame();

        assertNotEquals(previous, game().getGameId());
        submitPair(previous, mafia.getId(), detective.getId(), 1, 1).andExpect(status().isConflict());
        assertNull(night().getComparison(journalist.getId()));
        read(REPORTS, journalist)
                .andExpect(jsonPath("$.gameId").value(game().getGameId().toString()))
                .andExpect(jsonPath("$.reports").isEmpty());
    }

    private void startGame() {
        room.startGame(ROLES);
        room.getPlayers().forEach(player -> game().markPlayerReady(player.getId()));
    }

    private void nextNight() {
        game().startDiscussion(60);
        clock.advanceTo(game().getDayState().getDeadline());
        game().startVoting();
        game().completeVoting(new VoteResult(game().getRound(), VoteOutcome.NO_VOTES, null, Map.of(), 0, 9, 0));
        clock.advanceTo(game().getDayState().getDeadline());
        game().startNextNight();
    }

    private Player player(Role role) {
        return room.getPlayers().stream().filter(player -> game().getPlayerRole(player.getId()) == role)
                .findFirst().orElseThrow();
    }

    private GameState game() {
        return room.getGameState();
    }

    private ParallelNightState night() {
        return game().getParallelNightState();
    }

    private void submit(Player owner, ParallelNightActionType action, Player target) {
        actions.submitAction(room, owner, action, target.getId(), game().getRound(), night().getMafiaVotingRound());
    }

    private ResultActions submitPair(Player first, Player second) throws Exception {
        return submitPair(game().getGameId(), first.getId(), second == null ? null : second.getId(),
                game().getRound(), night().getMafiaVotingRound());
    }

    private ResultActions submitPair(UUID gameId, UUID first, UUID second, int round, int votingRound) throws Exception {
        String secondField = second == null ? "" : ",\"secondTargetId\":\"" + second + "\"";
        return mvc.perform(post(NIGHT + "/action")
                .header("X-Session-Token", journalist.getSessionToken())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"gameId":"%s","actionType":"COMPARE_TEAMS","targetId":"%s","round":%d,"mafiaVotingRound":%d%s}
                        """.formatted(gameId, first, round, votingRound, secondField)));
    }

    private ResultActions read(String path, Player player) throws Exception {
        return mvc.perform(get(path).header("X-Session-Token", player.getSessionToken()));
    }
}
