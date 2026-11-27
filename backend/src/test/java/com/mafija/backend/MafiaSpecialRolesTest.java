package com.mafija.backend;

import com.mafija.backend.model.*;
import com.mafija.backend.repository.RoomRepository;
import com.mafija.backend.service.ParallelNightActionService;
import com.mafija.backend.service.ParallelNightRulesService;
import com.mafija.backend.service.RoleAssignmentService;
import com.mafija.backend.service.WinConditionService;
import com.mafija.backend.support.ParallelNightFixture;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static com.mafija.backend.model.ParallelNightActionType.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
class MafiaSpecialRolesTest {

    private static final String CODE = "937418";
    private static final String GAME = "/api/rooms/" + CODE + "/game";
    private static final String REPORTS = GAME + "/night/informant-reports";
    private static final List<Role> ROLES = List.of(Role.CLEANER, Role.FRAMER, Role.INFORMANT, Role.SILENCER,
            Role.DETECTIVE, Role.CIVILIAN, Role.JESTER, Role.DOCTOR);

    @Autowired
    private RoomRepository rooms;

    @Autowired
    private WebApplicationContext context;

    private final ParallelNightFixture clock = new ParallelNightFixture();
    private final ParallelNightRulesService rules = new ParallelNightRulesService();
    private final ParallelNightActionService actions = new ParallelNightActionService(rules);
    private final Player cleaner = new Player("Cleaner", false);
    private final Player framer = new Player("Framer", false);
    private final Player informant = new Player("Informant", false);
    private final Player silencer = new Player("Silencer", false);
    private final Player detective = new Player("Detective", false);
    private final Player civilian = spy(new Player("Civilian", false));
    private final Player jester = new Player("Jester", false);
    private final Player doctor = new Player("Doctor", false);
    private final Room room = new Room(CODE, new RoomSettings(8, 60, GameMode.EXTENDED), cleaner, clock);
    private MockMvc mvc;

    @BeforeEach
    void prepare() {
        cleaner.setHost(true);
        List.of(framer, informant, silencer, detective, civilian, jester, doctor).forEach(room::addPlayer);
        assertTrue(rooms.save(room));
        startGame();
        mvc = MockMvcBuilders.webAppContextSetup(context).build();
    }

    @AfterEach
    void removeRoom() {
        rooms.deleteByCode(CODE);
    }

    @Test
    void allSpecialistsAreMafiaAndTheirVotesCountAndArePrivate() throws Exception {
        Map<Player, ParallelNightActionType> specialists = Map.of(cleaner, CLEAN, framer, FRAME, informant, INFORM);
        for (var entry : specialists.entrySet()) {
            Player player = entry.getKey();
            assertEquals(Team.MAFIA, game().getPlayerRole(player.getId()).getTeam());
            assertEquals(List.of(MAFIA_KILL, entry.getValue()), rules.getAvailableActions(game(), player));
            submit(player, MAFIA_KILL, civilian);
        }

        read(GAME + "/night", informant)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.actions[1].optional").value(true))
                .andExpect(jsonPath("$.mafiaVotes.length()").value(3));
        read(GAME + "/night", detective)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mafiaVotes").isEmpty());

        clock.finish(room);
        assertEquals(List.of(civilian.getId()), game().getNightResult().eliminatedPlayerIds());
    }

    @Test
    void targetValidationRejectsSelfWrongTeamAndEliminatedPlayers() {
        assertRejected(cleaner, CLEAN, cleaner);
        assertRejected(cleaner, CLEAN, detective);
        assertRejected(framer, FRAME, cleaner);
        assertRejected(informant, INFORM, cleaner);
        jester.setAlive(false);
        assertRejected(framer, FRAME, jester);
        assertRejected(informant, INFORM, jester);
        framer.setAlive(false);
        assertRejected(cleaner, CLEAN, framer);
    }

    @Test
    void cleaningMakesMafiaLookInnocentForOneNight() {
        submit(cleaner, CLEAN, framer);
        submit(detective, INVESTIGATE, framer);
        clock.finish(room);
        assertFalse(investigation().mafia());

        nextNight();
        submit(detective, INVESTIGATE, framer);
        clock.finish(room);
        assertTrue(investigation().mafia());
    }

    @Test
    void framingMakesOpponentLookLikeMafiaForOneNight() {
        submit(framer, FRAME, jester);
        submit(detective, INVESTIGATE, jester);
        clock.finish(room);
        assertTrue(investigation().mafia());

        nextNight();
        submit(detective, INVESTIGATE, jester);
        clock.finish(room);
        assertFalse(investigation().mafia());
    }

    @Test
    void informantReportsRevealTheRealRoleOnlyToTheOwner() throws Exception {
        submit(cleaner, CLEAN, informant);
        submit(framer, FRAME, jester);
        submit(informant, INFORM, jester);
        clock.finish(room);

        mvc.perform(get(REPORTS)).andExpect(status().isUnauthorized());
        mvc.perform(get(REPORTS).header("X-Session-Token", "invalid"))
                .andExpect(status().isUnauthorized());
        for (Player other : room.getPlayers()) {
            if (other != informant) {
                read(REPORTS, other).andExpect(status().isForbidden());
            }
        }
        read(REPORTS, informant)
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.gameId").value(game().getGameId().toString()))
                .andExpect(jsonPath("$.reports[0].round").value(1))
                .andExpect(jsonPath("$.reports[0].targetId").value(jester.getId().toString()))
                .andExpect(jsonPath("$.reports[0].role").value("JESTER"))
                .andExpect(jsonPath("$.reports[0].ownerId").doesNotExist());
        read(GAME + "/night/result", informant).andExpect(jsonPath("$.reports").doesNotExist());
        read(GAME + "/session", informant)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.privateRole.role").value("INFORMANT"))
                .andExpect(jsonPath("$.privateRole.mafiaTeammateIds.length()").value(3))
                .andExpect(jsonPath("$.reports").doesNotExist());

        nextNight();
        read(REPORTS, informant).andExpect(jsonPath("$.reports.length()").value(1));
        submit(informant, INFORM, doctor);
        clock.finish(room);
        read(REPORTS, informant)
                .andExpect(jsonPath("$.reports.length()").value(2))
                .andExpect(jsonPath("$.reports[1].round").value(2))
                .andExpect(jsonPath("$.reports[1].role").value("DOCTOR"));
    }

    @ParameterizedTest
    @EnumSource(value = ParallelNightActionType.class, names = {"CLEAN", "FRAME", "INFORM"})
    void validActionSurvivesItsOwnersDeathDuringResolution(ParallelNightActionType action) throws Exception {
        Player owner = switch (action) {
            case CLEAN -> cleaner;
            case FRAME -> framer;
            case INFORM -> informant;
            default -> throw new AssertionError("Unexpected action");
        };
        Player target = action == CLEAN ? framer : jester;
        submit(owner, action, target);
        submit(detective, INVESTIGATE, target);
        submit(owner, MAFIA_KILL, civilian);

        // The current attack cannot target Mafia. Inject a simultaneous elimination in the fixture.
        doAnswer(invocation -> {
            invocation.callRealMethod();
            owner.setAlive(false);
            return null;
        }).when(civilian).setAlive(false);

        clock.finish(room);

        assertFalse(owner.isAlive());
        assertEquals(action == FRAME, investigation().mafia());
        if (action == INFORM) {
            read(REPORTS, owner).andExpect(jsonPath("$.reports[0].role").value("JESTER"));
        }
    }

    @Test
    void missingSelectionsDoNotBlockNightOrProduceReports() throws Exception {
        read(REPORTS, informant).andExpect(jsonPath("$.reports").isEmpty());
        clock.finish(room);
        assertEquals(GamePhase.DAY_RESULTS, game().getPhase());
        assertTrue(game().getNightResult().eliminatedPlayerIds().isEmpty());
        read(REPORTS, informant).andExpect(jsonPath("$.reports").isEmpty());
    }

    @Test
    void runoffPreservesAndLocksSpecialActions() throws Exception {
        submit(cleaner, CLEAN, framer);
        submit(framer, FRAME, jester);
        submit(informant, INFORM, jester);
        submit(detective, INVESTIGATE, framer);
        submit(cleaner, MAFIA_KILL, civilian);
        submit(framer, MAFIA_KILL, doctor);

        clock.advanceTo(night().getDeadline());
        assertTrue(actions.processDeadline(room));
        assertEquals(2, night().getMafiaVotingRound());
        assertEquals(jester.getId(), night().getSelectedTarget(informant.getId(), INFORM));
        assertEquals(jester.getId(), night().getSelectedTarget(framer.getId(), FRAME));
        assertEquals(framer.getId(), night().getSelectedTarget(cleaner.getId(), CLEAN));
        assertEquals(409, assertThrows(ResponseStatusException.class,
                () -> submit(informant, INFORM, doctor)).getStatusCode().value());
        read(GAME + "/night", cleaner)
                .andExpect(jsonPath("$.actions.length()").value(2))
                .andExpect(jsonPath("$.actions[1].actionType").value("CLEAN"))
                .andExpect(jsonPath("$.actions[1].selectedTargetId").value(framer.getId().toString()))
                .andExpect(jsonPath("$.actions[1].locked").value(true));

        submit(informant, MAFIA_KILL, civilian);
        clock.finish(room);
        assertFalse(investigation().mafia());
        assertEquals(Role.JESTER, game().getInformantReports(informant.getId()).getFirst().role());
    }

    @Test
    void rematchClearsReportsAndRejectsStaleSpecialActionRequests() throws Exception {
        UUID firstGame = game().getGameId();
        submit(informant, INFORM, jester);
        clock.finish(room);
        game().finishGame(new GameResult(Winner.MAFIA, 1, List.of(informant.getId())));
        assertTrue(room.markGameFinished());
        room.resetGame();
        startGame();
        UUID rematch = game().getGameId();
        assertNotEquals(firstGame, rematch);

        for (var entry : Map.of(cleaner, CLEAN, framer, FRAME, informant, INFORM).entrySet()) {
            Player owner = entry.getKey();
            ParallelNightActionType action = entry.getValue();
            Player target = action == CLEAN ? framer : jester;
            mvc.perform(post(GAME + "/night/action")
                            .header("X-Session-Token", owner.getSessionToken())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"gameId":"%s","actionType":"%s","targetId":"%s","round":1,"mafiaVotingRound":1}
                                    """.formatted(firstGame, action, target.getId())))
                    .andExpect(status().isConflict());
            assertNull(night().getSelectedTarget(owner.getId(), action));
        }
        read(REPORTS, informant)
                .andExpect(jsonPath("$.gameId").value(rematch.toString()))
                .andExpect(jsonPath("$.reports").isEmpty());
    }

    @Test
    void specialistsCountForMafiaVictory() {
        silencer.setAlive(false);
        var wins = new WinConditionService();
        assertTrue(wins.checkWinner(game(), room.getPlayers(), null).isEmpty());
        civilian.setAlive(false);
        GameResult result = wins.checkWinner(game(), room.getPlayers(), null).orElseThrow();
        assertEquals(Winner.MAFIA, result.winner());
        assertTrue(result.winnerPlayerIds().containsAll(List.of(cleaner.getId(), framer.getId(), informant.getId())));
    }

    @ParameterizedTest
    @EnumSource(value = Role.class, names = {"CLEANER", "FRAMER", "INFORMANT", "MAFIOSO"})
    void silencerCanHaveAnyOtherMafiaSpecialistAsPartner(Role partnerRole) {
        GameState game = new GameState(List.of(silencer, cleaner, detective, jester),
                List.of(Role.SILENCER, partnerRole, Role.DETECTIVE, Role.JESTER), clock);
        assertEquals(cleaner.getId(), game.getSilencerPartnerId());
        cleaner.setAlive(false);
        assertTrue(game.updateSilencerRole(List.of(silencer, cleaner, detective, jester)));
        assertEquals(Role.MAFIOSO, game.getPlayerRole(silencer.getId()));
    }

    @Test
    void automaticClassicAndExtendedDistributionsDoNotIncludeTheNewRoles() {
        var assignment = new RoleAssignmentService();
        var allowedMafia = List.of(Role.MAFIOSO, Role.SILENCER);
        for (GameMode mode : GameMode.values()) {
            for (int playerCount = 4; playerCount <= 20; playerCount++) {
                List<Role> roles = assignment.generateRoles(playerCount, mode);
                assertTrue(roles.stream().filter(Role::isMafia).allMatch(allowedMafia::contains));
            }
        }
    }

    private void startGame() {
        room.startGame(ROLES);
        room.getPlayers().forEach(player -> game().markPlayerReady(player.getId()));
    }

    private GameState game() {
        return room.getGameState();
    }

    private ParallelNightState night() {
        return game().getParallelNightState();
    }

    private InvestigationResult investigation() {
        return game().getInvestigationResult(detective.getId());
    }

    private void submit(Player owner, ParallelNightActionType action, Player target) {
        actions.submitAction(room, owner, action, target.getId(), game().getRound(), night().getMafiaVotingRound());
    }

    private void assertRejected(Player owner, ParallelNightActionType action, Player target) {
        assertEquals(400, assertThrows(ResponseStatusException.class,
                () -> submit(owner, action, target)).getStatusCode().value());
    }

    private ResultActions read(String path, Player player) throws Exception {
        return mvc.perform(get(path).header("X-Session-Token", player.getSessionToken()));
    }

    private void nextNight() {
        game().startDiscussion(60);
        clock.advanceTo(game().getDayState().getDeadline());
        game().startVoting();
        game().completeVoting(new VoteResult(game().getRound(), VoteOutcome.NO_VOTES, null, Map.of(), 0, 8, 0));
        clock.advanceTo(game().getDayState().getDeadline());
        game().startNextNight();
    }
}
