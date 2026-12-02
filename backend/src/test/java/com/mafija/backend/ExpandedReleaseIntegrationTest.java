package com.mafija.backend;

import com.mafija.backend.model.*;
import com.mafija.backend.repository.RoomRepository;
import com.mafija.backend.service.DayPhaseService;
import com.mafija.backend.service.GameScheduler;
import com.mafija.backend.service.ParallelNightActionService;
import com.mafija.backend.service.ParallelNightResolutionService;
import com.mafija.backend.support.ParallelNightFixture;
import com.mafija.backend.websocket.RoomWebSocketHandler;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.WebSocket;
import java.util.concurrent.CompletionStage;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import java.util.*;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.Callable;
import java.util.concurrent.atomic.AtomicInteger;

import static com.mafija.backend.model.GamePhase.*;
import static com.mafija.backend.model.Role.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {"logging.level.web=WARN", "logging.level.org.springframework.web=WARN"})
class ExpandedReleaseIntegrationTest {
    private static final List<Role> FULL = List.of(MAFIOSO, SILENCER, CLEANER, FRAMER, INFORMANT, HYPNOTIST,
            CIVILIAN, DOCTOR, DETECTIVE, BODYGUARD, MAYOR, JOURNALIST, JAILOR, SHERIFF, PRIEST);
    private static final List<Role> SERIAL = List.of(MAFIOSO, MAFIOSO, HYPNOTIST, SERIAL_KILLER,
            JAILOR, DOCTOR, BODYGUARD, SHERIFF, PRIEST, CIVILIAN, CIVILIAN, DETECTIVE);
    private static final List<Role> EXEC = List.of(EXECUTIONER, MAFIOSO, CLEANER, PRIEST,
            CIVILIAN, DOCTOR, DETECTIVE, CIVILIAN);
    private static final List<Role> MIMICS = List.of(MIMIC, MAFIOSO, SILENCER, PRIEST,
            DETECTIVE, JAILOR, DOCTOR, SHERIFF, CIVILIAN, CIVILIAN);
    private static final List<Role> JESTERS = List.of(JESTER, MAFIOSO, MAFIOSO, MAYOR,
            SHERIFF, CIVILIAN, CIVILIAN, CIVILIAN, CIVILIAN, CIVILIAN);
    private static final AtomicInteger CODES = new AtomicInteger(845000);

    @Autowired RoomRepository repository;
    @Autowired ParallelNightActionService actions;
    @Autowired ParallelNightResolutionService resolution;
    @Autowired DayPhaseService day;
    @Autowired RoomWebSocketHandler webSocketHandler;
    @LocalServerPort int port;
    @Autowired WebApplicationContext context;
    private final ObjectMapper json = new ObjectMapper();
    private final List<Room> rooms = new ArrayList<>();

    @AfterEach
    void clearRooms() {
        rooms.forEach(room -> repository.deleteByCode(room.getCode()));
    }

    @Test
    void fifteenPlayersPreserveLockedActionsAndProduceIdenticalOutcomesInReverseOrder() throws Exception {
        assertEquals(fullVariant(false), fullVariant(true));
    }

    private List<Object> fullVariant(boolean reverse) throws Exception {
        var f = new Game(FULL);
        f.start(null);
        var choices = new ArrayList<>(List.of(
                new Choice(0, "MAFIA_KILL", 6), new Choice(1, "MAFIA_KILL", 7),
                new Choice(2, "MAFIA_KILL", 6), new Choice(3, "MAFIA_KILL", 7),
                new Choice(5, "MAFIA_KILL", 8), new Choice(12, "JAIL", 5), new Choice(5, "HYPNOTIZE", 12),
                new Choice(2, "CLEAN", 0), new Choice(3, "FRAME", 6), new Choice(4, "INFORM", 7),
                new Choice(8, "INVESTIGATE", 0), new Choice(11, "COMPARE_TEAMS", 0, 1),
                new Choice(13, "SHERIFF_ATTACK", 2), new Choice(7, "HEAL", 9), new Choice(9, "PROTECT", 2),
                new Choice(1, "SILENCE", 6), new Choice(6, "SUSPICION", 1), new Choice(10, "SUSPICION", 0)));
        if (reverse) Collections.reverse(choices);
        for (var choice : choices) f.choose(choice);
        for (int runoff = 2; runoff <= 3; runoff++) {
            f.tick();
            assertEquals(runoff, f.night().getMafiaVotingRound());
            assertEquals(Set.of(f.id(6), f.id(7)), f.night().getMafiaCandidates());
            var own = f.read("/night", 8);
            assertTrue(own.path("actions").get(0).path("locked").asBoolean());
            assertEquals(f.id(0).toString(), own.path("actions").get(0).path("selectedTargetId").asText());
            assertEquals(409, f.chooseStatus(new Choice(8, "INVESTIGATE", 1), runoff));
            var ballots = new ArrayList<>(List.of(new Choice(0, "MAFIA_KILL", 6),
                    new Choice(1, "MAFIA_KILL", 7), new Choice(5, "MAFIA_KILL", 7)));
            if (reverse) Collections.reverse(ballots);
            for (var ballot : ballots) f.choose(ballot);
            assertEquals(f.id(7).toString(), f.read("/night", 0).path("mafiaVotes").path(f.id(5).toString()).asText());
        }
        f.tick();
        assertEquals(3, f.night().getMafiaVotingRound());
        f.morning(List.of(9), List.of());
        assertNull(f.night().getMafiaTarget());
        assertFalse(f.read("/night/investigation", 8).path("mafia").asBoolean());
        assertEquals("DOCTOR", f.read("/night/informant-reports", 4).path("reports").get(0).path("role").asText());
        assertTrue(f.read("/night/journalist-reports", 11).path("reports").get(0).path("sameTeam").asBoolean());
        assertTrue(f.read("/day", 5).path("nightAbilityBlocked").asBoolean());
        assertFalse(f.read("/day", 0).has("nightAbilityBlocked"));
        f.rejectRead("/night/informant-reports", 0, 403);
        f.rejectRead("/night/journalist-reports", 6, 403);
        f.rejectRead("/night/detective-reports", 6, 403);
        f.assertPublicRoom();
        int partner = f.index(f.game().getSilencerPartnerId());
        f.next(null);
        f.choose(new Choice(14, "REVIVE", 9));
        f.choose(new Choice(13, "SHERIFF_ATTACK", partner));
        f.choose(new Choice(8, "INVESTIGATE", 6));
        f.choose(new Choice(3, "FRAME", 6));
        f.tick();
        f.morning(List.of(partner), List.of(9));
        assertEquals(MAFIOSO, f.game().getPlayerRole(f.id(1)));
        assertTrue(f.read("/night/investigation", 8).path("mafia").asBoolean());
        assertFalse(f.read("/my-role", 14).path("revivalAvailable").asBoolean());

        // Each next daytime vote removes a remaining mafia player.
        for (int target : List.of(0, 1, 2, 3, 4, 5)) {
            if (!f.player(target).isAlive()) continue;
            f.next(target);
            if (f.game().getPhase() == NIGHT) f.tick();
        }
        assertEquals(GAME_OVER, f.game().getPhase());
        f.winner("TOWN", Set.of(6, 7, 8, 9, 10, 11, 12, 13, 14));
        return List.of(f.game().getLifeEvents().stream().map(event -> event.causes()).toList(),
                f.game().getGameResult().winner(), f.role(1), f.role(9));
    }

    @Test
    void serialKillerProtectionLayersBlockAttackAndRestoreSpentShieldInTwelvePlayerGame() throws Exception {
        for (boolean reverse : List.of(false, true)) serialProtectionVariant(reverse);
    }

    private void serialProtectionVariant(boolean reverse) throws Exception {
        var f = new Game(SERIAL, reverse);
        f.start(null);
        f.choose(new Choice(0, "MAFIA_KILL", 3), new Choice(3, "SERIAL_ATTACK", 9),
                new Choice(4, "JAIL", 3), new Choice(5, "HEAL", 3), new Choice(6, "PROTECT", 3));
        f.tick();
        f.morning(List.of(), List.of());
        assertTrue(f.read("/my-role", 3).path("shieldAvailable").asBoolean());
        f.next(null);

        f.choose(new Choice(0, "MAFIA_KILL", 3), new Choice(3, "SERIAL_ATTACK", 9),
                new Choice(2, "HYPNOTIZE", 3), new Choice(5, "HEAL", 3), new Choice(6, "PROTECT", 3));
        f.tick();
        f.morning(List.of(), List.of());
        assertTrue(f.read("/my-role", 3).path("shieldAvailable").asBoolean());
        f.next(null);

        f.choose(new Choice(0, "MAFIA_KILL", 3), new Choice(3, "SERIAL_ATTACK", 9),
                new Choice(2, "HYPNOTIZE", 3), new Choice(6, "PROTECT", 3));
        f.tick();
        f.morning(List.of(), List.of());
        assertFalse(f.read("/my-role", 3).path("shieldAvailable").asBoolean());
        assertTrue(f.read("/day", 3).path("shieldSpentTonight").asBoolean());
        assertTrue(f.read("/day", 3).path("nightAbilityBlocked").asBoolean());
        assertFalse(f.read("/day", 0).has("shieldSpentTonight"));
        f.next(null);

        f.choose(new Choice(0, "MAFIA_KILL", 9), new Choice(3, "SERIAL_ATTACK", 9),
                new Choice(6, "PROTECT", 9));
        f.tick();
        f.morning(List.of(6), List.of());
        f.next(null);

        f.choose(new Choice(0, "MAFIA_KILL", 3));
        f.tick();
        f.morning(List.of(3), List.of());
        f.next(null);
        f.choose(new Choice(8, "REVIVE", 3));
        f.tick();
        f.morning(List.of(), List.of(3));
        assertEquals(SERIAL_KILLER, f.role(3));
        assertFalse(f.read("/my-role", 3).path("shieldAvailable").asBoolean());
        assertFalse(f.read("/day", 3).has("shieldSpentTonight"));
    }

    @Test
    void twelvePlayerGameCanEndWithSerialKillerAloneOrMutualElimination() throws Exception {
        for (boolean draw : List.of(false, true)) {
            var f = new Game(SERIAL, draw);
            f.start(null);
            f.choose(new Choice(0, "MAFIA_KILL", 11), new Choice(3, "SERIAL_ATTACK", 5),
                    new Choice(7, "SHERIFF_ATTACK", 1));
            f.tick();
            f.next(6);
            f.choose(new Choice(0, "MAFIA_KILL", 4), new Choice(3, "SERIAL_ATTACK", 9),
                    new Choice(7, "SHERIFF_ATTACK", 2));
            f.tick();
            f.next(10);
            f.choose(new Choice(0, "MAFIA_KILL", 3), new Choice(3, "SERIAL_ATTACK", 8));
            f.tick();
            assertTrue(f.read("/day", 3).path("shieldSpentTonight").asBoolean());
            f.next(null);
            assertEquals(NIGHT, f.game().getPhase());
            if (draw) {
                f.choose(new Choice(0, "MAFIA_KILL", 3), new Choice(3, "SERIAL_ATTACK", 0),
                        new Choice(7, "SHERIFF_ATTACK", 3));
            } else {
                f.choose(new Choice(0, "MAFIA_KILL", 7), new Choice(3, "SERIAL_ATTACK", 7),
                        new Choice(7, "SHERIFF_ATTACK", 0));
            }
            f.tick();
            f.morning(draw ? List.of(0, 3, 7) : List.of(0, 7), List.of());
            f.tick();
            f.winner(draw ? "DRAW" : "SERIAL_KILLER", draw ? Set.of() : Set.of(3));
        }
    }

    @Test
    void executionerDayWinTransformationAndRevivalInEightPlayerVariants() throws Exception {
        var f = new Game(EXEC);
        f.start(4);
        UUID previous = f.game().getGameId();
        assertEquals(f.id(4).toString(), f.read("/my-role", 0).path("executionerTargetId").asText());
        assertFalse(f.read("/my-role", 1).has("executionerTargetId"));
        f.tick();
        f.next(4);
        f.winner("EXECUTIONER", Set.of(0));
        f.reset();
        f.start(4);
        assertNotEquals(previous, f.game().getGameId());
        assertFalse(f.read("/my-role", 0).has("lifecycleNotice"));
        f.choose(new Choice(1, "MAFIA_KILL", 4));
        f.tick();
        assertEquals(JESTER, f.role(0));
        assertTrue(f.read("/day", 0).path("executionerBecameJester").asBoolean());
        f.next(0);
        f.winner("JESTER", Set.of(0));

        var revived = new Game(EXEC);
        revived.start(4);
        revived.choose(new Choice(1, "MAFIA_KILL", 0));
        revived.tick();
        revived.next(null);
        revived.choose(new Choice(3, "REVIVE", 0));
        revived.tick();
        revived.morning(List.of(), List.of(0));
        assertEquals(CIVILIAN, revived.role(0));
        assertFalse(revived.read("/my-role", 0).has("executionerTargetId"));
        revived.next(4);
        assertEquals(NIGHT, revived.game().getPhase());
    }

    @Test
    void controlledRosterPreservesSilenceBodyguardSacrificeAndDetectiveResults() throws Exception {
        for (int silenced : List.of(0, 1, 6)) {
            var f = new Game(List.of(SILENCER, MAFIOSO, DETECTIVE, BODYGUARD,
                    CIVILIAN, CIVILIAN, CIVILIAN, CIVILIAN));
            f.start(null);
            f.choose(new Choice(0, "MAFIA_KILL", 4), new Choice(1, "MAFIA_KILL", 4),
                    new Choice(0, "SILENCE", silenced), new Choice(2, "INVESTIGATE", 0),
                    new Choice(3, "PROTECT", 4));
            f.tick();
            f.morning(List.of(3), List.of());
            assertEquals(f.id(silenced).toString(),
                    f.read("/night/result", 4).path("silencedPlayer").path("id").asText());
            assertFalse(f.read("/night/investigation", 2).path("mafia").asBoolean());
            f.rejectRead("/night/investigation", 4, 403);

            f.tick();
            var discussion = f.read("/day", silenced);
            assertTrue(discussion.path("silenced").asBoolean());
            assertTrue(discussion.path("canVoteToSkipDiscussion").asBoolean());
            f.tick();
            f.vote(2, 1);
            f.tick();
            assertEquals(MAFIOSO, f.role(0));
            f.tick();
            f.choose(new Choice(2, "INVESTIGATE", 0));
            f.tick();
            assertTrue(f.read("/night/investigation", 2).path("mafia").asBoolean());
        }
    }

    @Test
    void silencerReceivesPrivateTransformationNoticeAfterNightElimination() throws Exception {
        var f = new Game(List.of(SILENCER, MAFIOSO, SHERIFF, CIVILIAN, CIVILIAN, CIVILIAN));
        f.start(null);
        assertFalse(f.read("/my-role", 0).has("lifecycleNotice"));
        f.choose(new Choice(2, "SHERIFF_ATTACK", 1));
        verifySilencerTransformation(f, DAY_RESULTS);

        f.next(null);
        assertEquals(NIGHT, f.game().getPhase());
        var actions = f.read("/night", 0).path("actions");
        assertEquals(1, actions.size());
        assertEquals("MAFIA_KILL", actions.get(0).path("actionType").asText());
        f.tick();
        assertFalse(f.read("/session", 0).path("privateRole").has("lifecycleNotice"));

        f.next(0);
        assertEquals(GAME_OVER, f.game().getPhase());
        UUID firstGame = f.game().getGameId();
        f.reset();
        f.start(null);
        assertNotEquals(firstGame, f.game().getGameId());
        f.tick();
        assertEquals(SILENCER, f.role(0));
        assertFalse(f.read("/session", 0).path("privateRole").has("lifecycleNotice"));
    }

    @Test
    void silencerReceivesPrivateTransformationNoticeAfterDaytimeElimination() throws Exception {
        var f = new Game(List.of(SILENCER, MAFIOSO, DETECTIVE, CIVILIAN, CIVILIAN));
        f.start(null);
        f.tick();
        f.tick();
        f.tick();
        f.vote(2, 1);
        verifySilencerTransformation(f, VOTE_RESULTS);
        f.tick();
        assertEquals(NIGHT, f.game().getPhase());
        assertFalse(f.read("/session", 0).path("privateRole").has("lifecycleNotice"));
        f.tick();
        f.tick();
        f.tick();
        f.tick();
        assertEquals(VOTE_RESULTS, f.game().getPhase());
        assertFalse(f.read("/session", 0).path("privateRole").has("lifecycleNotice"));
    }

    private void verifySilencerTransformation(Game f, GamePhase results) throws Exception {
        try (var socket = new RoomSocket(f)) {
            assertEquals("ROOM_UPDATED", socket.messages.poll(2, TimeUnit.SECONDS));
            var scheduler = new GameScheduler(actions, resolution, day, webSocketHandler, repository);
            scheduler.registerRoom(f.room);
            f.clock.advanceTo(results == DAY_RESULTS ? f.night().getDeadline() : f.game().getDayState().getDeadline());
            scheduler.processGames();
            assertEquals("ROOM_UPDATED", socket.messages.poll(2, TimeUnit.SECONDS));
            assertEquals(results, f.game().getPhase());
        }

        var card = f.read("/my-role", 0);
        var notice = card.path("lifecycleNotice");
        assertEquals("MAFIOSO", card.path("role").asText());
        assertTrue(card.path("partnerId").isNull());
        assertTrue(notice.path("silencerTransformed").asBoolean());
        assertFalse(notice.path("transformed").asBoolean());
        assertEquals(results.name(), notice.path("phase").asText());
        assertEquals(f.game().getRound(), notice.path("round").asInt());
        assertEquals(notice, f.read("/session", 0).path("privateRole").path("lifecycleNotice"));
        for (int other = 1; other < f.roles.size(); other++) {
            assertFalse(f.read("/session", other).path("privateRole").has("lifecycleNotice"));
        }
        var phaseResult = f.read(results == DAY_RESULTS ? "/night/result" : "/day/vote-result", 2);
        assertNull(phaseResult.findValue("lifecycleNotice"));
        assertNull(phaseResult.findValue("silencerTransformed"));
        f.assertPublicRoom();
    }

    @Test
    void mimicKeepsOldReportsWithOriginalOwnerAndGainsMafiaVisibilityOnlyAfterInheritance() throws Exception {
        for (boolean reverse : List.of(false, true)) mimicReportVariant(reverse);
    }

    private void mimicReportVariant(boolean reverse) throws Exception {
        var town = new Game(MIMICS, reverse);
        town.start(null);
        town.choose(new Choice(0, "MIMIC_TARGET", 4), new Choice(4, "INVESTIGATE", 1),
                new Choice(1, "MAFIA_KILL", 4));
        town.tick();
        assertEquals(DETECTIVE, town.role(0));
        assertEquals(0, town.read("/night/detective-reports", 0).path("reports").size());
        assertEquals(1, town.read("/night/detective-reports", 4).path("reports").size());
        town.rejectRead("/night/detective-reports", 1, 403);
        town.next(null);
        town.choose(new Choice(3, "REVIVE", 4));
        town.tick();
        town.morning(List.of(), List.of(4));
        assertEquals(CIVILIAN, town.role(4));
        assertEquals(1, town.read("/night/detective-reports", 4).path("reports").size());

        var mafia = new Game(MIMICS);
        mafia.start(null);
        assertEquals(0, mafia.read("/my-role", 0).path("mafiaTeammateIds").size());
        mafia.choose(new Choice(0, "MIMIC_TARGET", 2));
        mafia.tick();
        mafia.next(2);
        assertEquals(SILENCER, mafia.role(0));
        var card = mafia.read("/my-role", 0);
        assertEquals(mafia.id(1).toString(), card.path("partnerId").asText());
        assertTrue(java.util.stream.StreamSupport.stream(card.path("mafiaTeammateIds").spliterator(), false).anyMatch(node -> node.asText().equals(mafia.id(1).toString())));
        mafia.choose(new Choice(7, "SHERIFF_ATTACK", 1));
        mafia.tick();
        assertEquals(MAFIOSO, mafia.role(0));
        assertTrue(mafia.player(0).isAlive());
        mafia.next(0);
        mafia.winner("TOWN", Set.of(3, 4, 5, 6, 7, 8, 9));
    }

    @Test
    void mimicInheritsJailCooldownAndSpentRevivalAndLosesWhenUntransformed() throws Exception {
        var jail = new Game(MIMICS);
        jail.start(null);
        jail.choose(new Choice(0, "MIMIC_TARGET", 5), new Choice(5, "JAIL", 8),
                new Choice(1, "MAFIA_KILL", 5));
        jail.tick();
        assertEquals(JAILOR, jail.role(0));
        jail.next(null);
        assertEquals(400, jail.chooseStatus(new Choice(0, "JAIL", 8), 1));
        jail.choose(new Choice(0, "JAIL", 9));

        var priest = new Game(MIMICS);
        priest.start(null);
        priest.choose(new Choice(0, "MIMIC_TARGET", 3), new Choice(1, "MAFIA_KILL", 8));
        priest.tick();
        priest.next(null);
        priest.choose(new Choice(3, "REVIVE", 8), new Choice(1, "MAFIA_KILL", 3));
        priest.tick();
        priest.morning(List.of(3), List.of(8));
        assertEquals(PRIEST, priest.role(0));
        assertFalse(priest.read("/my-role", 0).path("revivalAvailable").asBoolean());

        var unchanged = new Game(MIMICS);
        unchanged.start(null);
        unchanged.choose(new Choice(0, "MIMIC_TARGET", 6), new Choice(7, "SHERIFF_ATTACK", 1));
        unchanged.tick();
        unchanged.next(2);
        unchanged.winner("TOWN", Set.of(3, 4, 5, 6, 7, 8, 9));
        assertEquals(MIMIC, unchanged.role(0));
    }

    @Test
    void customPhaseDeadlinesStartFreshAndRunoffsKeepThirtySeconds() throws Exception {
        var roles = List.of(MAFIOSO, MAFIOSO, DETECTIVE, MAYOR, CIVILIAN, CIVILIAN, CIVILIAN, CIVILIAN);
        for (int index = 0; index < 4; index++) {
            int night = List.of(15, 30, 45, 60).get(index);
            int discussion = List.of(60, 120, 180, 300).get(index);
            int voting = List.of(60, 45, 30, 15).get(index);
            var f = new Game(roles, custom(roles.size(), discussion, night, voting, false, false, false));
            f.start(null);
            assertEquals(f.clock.instant().plusSeconds(night), f.night().getDeadline());
            if (index == 3) {
                for (int runoff = 1; runoff <= 2; runoff++) {
                    f.choose(new Choice(0, "MAFIA_KILL", 4), new Choice(1, "MAFIA_KILL", 5));
                    f.tick();
                    assertEquals(runoff + 1, f.night().getMafiaVotingRound());
                    assertEquals(f.clock.instant().plusSeconds(30), f.night().getDeadline());
                }
            }
            f.tick();
            assertEquals(DAY_RESULTS, f.game().getPhase());
            assertEquals(f.clock.instant().plusSeconds(15), f.game().getDayState().getDeadline());
            for (int player = 0; player < roles.size(); player++) f.write("/day/confirm", player, Map.of("round", 1, "gameId", f.game().getGameId()), 200);
            assertEquals(f.clock.instant().plusSeconds(discussion), f.game().getDayState().getDeadline());
            var discussionState = f.read("/day", 3);
            assertFalse(discussionState.path("allowDiscussionSkip").asBoolean());
            assertFalse(discussionState.path("canVoteToSkipDiscussion").asBoolean());
            f.write("/day/discussion-skip", 3, f.request("skip", true), 403);
            assertFalse(day.processDay(f.room));
            f.tick();
            assertEquals(f.clock.instant().plusSeconds(voting), f.game().getDayState().getDeadline());
            assertFalse(f.read("/day", 3).path("allowEliminationSkip").asBoolean());
            f.write("/day/vote", 3, f.request("skip", true), 403);
            f.tick();
            assertEquals("NO_VOTES", f.read("/day/vote-result", 0).path("outcome").asText());
            assertEquals(f.clock.instant().plusSeconds(10), f.game().getDayState().getDeadline());
            f.tick();
            assertEquals(f.clock.instant().plusSeconds(night), f.night().getDeadline());
        }
    }

    @Test
    void customVotesRetainMajorityMayorWeightTieAndEarlyCompletion() throws Exception {
        var roles = List.of(SILENCER, MAFIOSO, DETECTIVE, MAYOR, CIVILIAN, CIVILIAN, CIVILIAN, CIVILIAN);
        var enabled = new Game(roles, custom(8, 300, 15, 45, false, true, true));
        enabled.start(null);
        enabled.choose(new Choice(0, "SILENCE", 3));
        enabled.tick();
        enabled.tick();
        var deadline = enabled.game().getDayState().getDeadline();
        for (int voter : List.of(3, 4, 5, 6)) {
            enabled.write("/day/discussion-skip", voter, enabled.request("skip", true), 200);
        }
        var discussion = enabled.read("/day", 3);
        assertTrue(discussion.path("silenced").asBoolean());
        assertTrue(discussion.path("allowDiscussionSkip").asBoolean());
        assertEquals(4, discussion.path("discussionSkipVoteCount").asInt());
        assertEquals(5, discussion.path("requiredDiscussionSkipVotes").asInt());
        enabled.write("/day/discussion-skip", 3, enabled.request("skip", false), 200);
        assertEquals(3, enabled.read("/day", 3).path("discussionSkipVoteCount").asInt());
        assertEquals(deadline, enabled.game().getDayState().getDeadline());
        enabled.write("/day/discussion-skip", 3, enabled.request("skip", true), 200);
        enabled.write("/day/discussion-skip", 7, enabled.request("skip", true), 200);
        assertEquals(VOTING, enabled.game().getPhase());
        assertEquals(enabled.clock.instant().plusSeconds(45), enabled.game().getDayState().getDeadline());
        enabled.vote(3, null);
        enabled.vote(4, 0);
        enabled.vote(5, 0);
        enabled.tick();
        var tied = enabled.read("/day/vote-result", 0);
        assertEquals(2, tied.path("skipVotes").asInt());
        assertEquals("TIE", tied.path("outcome").asText());

        var disabled = new Game(roles, custom(8, 60, 15, 60, false, false, false));
        disabled.start(null);
        disabled.tick();
        disabled.tick();
        disabled.tick();
        disabled.vote(3, 0);
        disabled.vote(4, 1);
        disabled.vote(5, 1);
        disabled.tick();
        var noSkipTie = disabled.read("/day/vote-result", 2);
        assertEquals("TIE", noSkipTie.path("outcome").asText());
        assertTrue(noSkipTie.path("eliminatedPlayer").isNull());
        disabled.tick();
        disabled.tick();
        disabled.tick();
        disabled.tick();
        for (int actor = 0; actor < roles.size(); actor++) {
            disabled.vote(actor, actor == 0 ? 1 : 0);
        }
        assertEquals(VOTE_RESULTS, disabled.game().getPhase());
        assertEquals(disabled.clock.instant().plusSeconds(10), disabled.game().getDayState().getDeadline());
        assertEquals(8, disabled.read("/day/vote-result", 2).path("candidates").get(0).path("votes").asInt());
    }

    @Test
    void customRevealUsesEachDeathEventAndKeepsRevivalAndPrivateReportsSeparate() throws Exception {
        var f = new Game(MIMICS, custom(10, 60, 15, 15, true, true, true));
        f.start(null);
        f.choose(new Choice(0, "MIMIC_TARGET", 4), new Choice(4, "INVESTIGATE", 1),
                new Choice(1, "MAFIA_KILL", 4), new Choice(7, "SHERIFF_ATTACK", 1));
        f.tick();
        var morning = f.read("/night/result", 2);
        var byId = new HashMap<String, String>();
        morning.path("eliminatedPlayers").forEach(player -> byId.put(player.path("id").asText(), player.path("role").asText()));
        assertEquals(Map.of(f.id(1).toString(), "MAFIOSO", f.id(4).toString(), "DETECTIVE"), byId);
        f.assertPublicRoom();
        f.rejectRead("/night/detective-reports", 2, 403);
        assertNull(morning.findValue("investigation"));
        assertNull(morning.findValue("executionerTargetId"));
        assertFalse(morning.has("revivedPlayers"));

        f.next(null);
        f.choose(new Choice(3, "REVIVE", 4));
        f.tick();
        var revival = f.read("/night/result", 2).path("revivedPlayers").get(0);
        assertEquals(f.id(4).toString(), revival.path("id").asText());
        assertFalse(revival.has("role"));
        f.next(null);
        f.choose(new Choice(2, "MAFIA_KILL", 4));
        f.tick();
        assertEquals("CIVILIAN", f.read("/night/result", 2).path("eliminatedPlayers").get(0).path("role").asText());
        f.tick();
        f.tick();
        f.vote(2, 0);
        f.tick();
        var vote = f.read("/day/vote-result", 2);
        assertEquals("DETECTIVE", vote.path("eliminatedPlayer").path("role").asText());
        assertFalse(vote.path("candidates").get(0).has("role"));
    }

    @Test
    void customRevealOffOmitsRoleAndLeavesExecutionerTargetPrivate() throws Exception {
        var f = new Game(EXEC, custom(8, 60, 15, 15, false, true, true));
        f.start(4);
        f.choose(new Choice(1, "MAFIA_KILL", 6));
        f.tick();
        var morning = f.read("/night/result", 1);
        assertFalse(morning.path("eliminatedPlayers").get(0).has("role"));
        assertNull(morning.findValue("executionerTargetId"));
        f.tick();
        f.tick();
        f.vote(2, 4);
        f.tick();
        var vote = f.read("/day/vote-result", 1);
        assertFalse(vote.path("eliminatedPlayer").has("role"));
        assertNull(vote.findValue("executionerTargetId"));
        assertEquals(f.id(4).toString(), f.read("/my-role", 0).path("executionerTargetId").asText());
    }

    private RoomSettings custom(int players, int discussion, int night, int voting,
                                boolean reveal, boolean discussionSkip, boolean eliminationSkip) {
        return new RoomSettings(players, discussion, GameMode.CUSTOM, new CustomRules(2,
                CustomRules.defaults().roleStatuses(), night, voting, reveal, discussionSkip, eliminationSkip));
    }

    @Test
    void standardGameRejectsThreePlayersAndAssignsFourThroughTheNormalStartEndpoint() throws Exception {
        var f = new Game(List.of(MAFIOSO, DETECTIVE, CIVILIAN, CIVILIAN));
        UUID last = f.id(3);
        f.room.removePlayer(last);
        f.write("/start", 0, Map.of(), 409);
        f.http().perform(post("/api/rooms/" + f.room.getCode() + "/join")
                .contentType("application/json").content("{\"nickname\":\"Fourth\"}"))
                .andExpect(status().isOk());
        f.write("/start", 0, Map.of(), 200);
        var assigned = f.room.getPlayers().stream()
                .map(player -> f.game().getInitialRole(player.getId())).toList();
        assertEquals(4, assigned.size());
        assertEquals(1, assigned.stream().filter(Role::isMafia).count());
        assertTrue(assigned.contains(CIVILIAN));
        assertTrue(assigned.stream().noneMatch(role -> role.getTeam() == Team.NEUTRAL));
        assertFalse(assigned.contains(SILENCER));
        assertFalse(assigned.contains(CLEANER));
        long specialists = assigned.stream().filter(role -> role != MAFIOSO && role != CIVILIAN).count();
        assertTrue(specialists >= 2 && specialists <= 3);
    }

    @Test
    void jesterWinsAtMafiaParityAndMayorHasSeparateVoteWeights() throws Exception {
        var f = new Game(JESTERS);
        f.start(null);
        f.choose(new Choice(1, "MAFIA_KILL", 5));
        f.tick();
        f.tick();
        f.write("/day/discussion-skip", 3, f.request("skip", true), 200);
        assertEquals(1, f.read("/day", 3).path("discussionSkipVoteCount").asInt());
        f.tick();
        f.vote(3, 6);
        f.vote(1, 7);
        f.vote(2, 7);
        f.tick();
        var tie = f.read("/day/vote-result", 3);
        assertEquals("TIE", tie.path("outcome").asText());
        assertEquals(2, tie.path("candidates").get(0).path("votes").asInt());
        f.tick();
        f.choose(new Choice(1, "MAFIA_KILL", 6));
        f.tick();
        f.tick();
        f.tick();
        f.vote(3, null);
        f.vote(1, 7);
        f.tick();
        assertEquals("SKIPPED", f.read("/day/vote-result", 3).path("outcome").asText());
        f.tick();

        for (var pair : List.of(List.of(7, 8), List.of(9, 0))) {
            f.choose(new Choice(1, "MAFIA_KILL", pair.get(0)));
            f.tick();
            f.next(pair.get(1));
        }
        f.winner("JESTER", Set.of(0));
        assertEquals(4, f.room.getPlayers().stream().filter(Player::isAlive).count());
    }

    @Test
    void survivingJesterAloneStillMeansTownVictoryInValidTenPlayerGame() throws Exception {
        var f = new Game(JESTERS);
        f.start(null);
        f.choose(new Choice(4, "SHERIFF_ATTACK", 2));
        for (var pair : List.of(List.of(5, 6), List.of(7, 8), List.of(3, 9))) {
            f.choose(new Choice(1, "MAFIA_KILL", pair.get(0)));
            f.tick();
            f.next(pair.get(1));
        }
        f.choose(new Choice(1, "MAFIA_KILL", 4), new Choice(4, "SHERIFF_ATTACK", 1));
        f.tick();
        f.morning(List.of(1, 4), List.of());
        f.tick();
        f.winner("TOWN", Set.of(3, 4, 5, 6, 7, 8, 9));
        assertEquals(List.of(f.player(0)), f.room.getPlayers().stream().filter(Player::isAlive).toList());
    }

    @Test
    void twentyPlayersRejectOverflowAndAcceptConcurrentChoicesThenRematch() throws Exception {
        var roster = new ArrayList<>(FULL);
        roster.addAll(Collections.nCopies(5, CIVILIAN));
        var f = new Game(roster);
        f.http().perform(post("/api/rooms/" + f.room.getCode() + "/join")
                .contentType("application/json").content("{\"nickname\":\"Extra\"}"))
                .andExpect(status().isConflict());
        f.start(null);
        int round = f.night().getMafiaVotingRound();
        var batch = new ArrayList<Callable<Integer>>();
        for (int mafia = 0; mafia < 6; mafia++) {
            int actor = mafia;
            batch.add(() -> f.chooseStatus(new Choice(actor, "MAFIA_KILL", 19), round));
        }
        for (int civil : List.of(6, 15, 16, 17, 18, 19)) {
            batch.add(() -> f.chooseStatus(new Choice(civil, "SUSPICION", 0), round));
        }
        try (var executor = Executors.newFixedThreadPool(8)) {
            for (Future<Integer> reply : executor.invokeAll(batch)) assertEquals(200, reply.get());
        }
        f.choose(new Choice(0, "MAFIA_KILL", 18));
        assertEquals(f.id(18).toString(), f.read("/night", 0).path("mafiaVotes").path(f.id(0).toString()).asText());
        f.tick();
        f.morning(List.of(19), List.of());
        assertEquals(409, f.chooseStatus(new Choice(0, "MAFIA_KILL", 18), round));
        assertEquals(0, f.read("/my-role", 15).path("mafiaTeammateIds").size());
        for (int target = 0; target < 6; target++) {
            f.next(target);
            if (f.game().getPhase() == NIGHT) f.tick();
        }
        assertEquals(GAME_OVER, f.game().getPhase());
        var identities = f.room.getPlayers().stream().map(Player::getId).toList();
        UUID oldGame = f.game().getGameId();
        f.reset();
        f.start(null);
        assertEquals(identities, f.room.getPlayers().stream().map(Player::getId).toList());
        f.write("/night/action", 0, Map.of("gameId", oldGame, "round", 1, "mafiaVotingRound", 1,
                "actionType", "MAFIA_KILL", "targetId", f.id(19)), 409);
    }

    @Test
    void threeRoomsKeepPhasesSessionsFindingsAndSocketNotificationsIsolated() throws Exception {
        var a = new Game(EXEC);
        var b = new Game(MIMICS);
        var c = new Game(List.of(MAFIOSO, DETECTIVE, CIVILIAN, CIVILIAN));
        a.start(4);
        b.start(null);
        c.start(null);
        var initialB = b.read("/night", 0).path("deadline").asText();
        var initialC = c.read("/night", 0).path("deadline").asText();
        for (var game : List.of(a, b, c)) {
            assertEquals(401, game.foreignSession(game == a ? b.player(0) : a.player(0)));
        }

        try (var socketA = new RoomSocket(a); var socketB = new RoomSocket(b); var socketC = new RoomSocket(c)) {
            for (var socket : List.of(socketA, socketB, socketC)) assertEquals("ROOM_UPDATED", socket.messages.poll(2, TimeUnit.SECONDS));
            a.tick();
            a.next(4);
            a.winner("EXECUTIONER", Set.of(0));
            a.reset();
            assertEquals("ROOM_UPDATED", socketA.messages.poll(2, TimeUnit.SECONDS));
            assertNull(socketB.messages.poll(250, TimeUnit.MILLISECONDS));
            assertNull(socketC.messages.poll(250, TimeUnit.MILLISECONDS));
            assertEquals(NIGHT, b.game().getPhase());
            assertEquals(NIGHT, c.game().getPhase());
            assertEquals(initialB, b.read("/night", 0).path("deadline").asText());
            assertEquals(initialC, c.read("/night", 0).path("deadline").asText());

            c.choose(new Choice(1, "INVESTIGATE", 0), new Choice(0, "MAFIA_KILL", 2));
            c.tick();
            assertTrue(c.read("/night/investigation", 1).path("mafia").asBoolean());
            assertEquals(0, b.read("/night/detective-reports", 4).path("reports").size());
            assertEquals(NIGHT, b.game().getPhase());
            c.next(0);
            c.winner("TOWN", Set.of(1, 2, 3));
            c.reset();
            c.start(null);
            assertEquals(0, c.read("/night/detective-reports", 1).path("reports").size());
        }
    }

    private final class RoomSocket implements WebSocket.Listener, AutoCloseable {
        private final LinkedBlockingQueue<String> messages = new LinkedBlockingQueue<>();
        private final StringBuilder message = new StringBuilder();
        private final HttpClient client = HttpClient.newHttpClient();
        private final WebSocket socket;

        RoomSocket(Game game) throws Exception {
            socket = client.newWebSocketBuilder().buildAsync(
                    URI.create("ws://127.0.0.1:" + port + "/ws/rooms?code=" + game.room.getCode()), this)
                    .get(5, TimeUnit.SECONDS);
        }

        @Override
        public CompletionStage<?> onText(WebSocket websocket, CharSequence data, boolean last) {
            message.append(data);
            if (last) {
                messages.add(message.toString());
                message.setLength(0);
            }
            websocket.request(1);
            return null;
        }

        @Override
        public void close() {
            socket.abort();
            client.close();
        }
    }

    private record Choice(int actor, String action, int target, Integer second) {
        Choice(int actor, String action, int target) { this(actor, action, target, null); }
    }

    private final class Game {
        final Room room;
        final List<Role> roles;
        final ParallelNightFixture clock = new ParallelNightFixture();
        final String url;
        final boolean reverse;

        Game(List<Role> roles) {
            this(roles, false);
        }

        Game(List<Role> roles, boolean reverse) {
            this(roles, reverse, new RoomSettings(roles.size(), 60, GameMode.EXTENDED));
        }

        Game(List<Role> roles, RoomSettings settings) {
            this(roles, false, settings);
        }

        private Game(List<Role> roles, boolean reverse, RoomSettings settings) {
            this.roles = List.copyOf(roles);
            this.reverse = reverse;
            assertTrue(roles.size() >= 4 && roles.size() <= 20);
            assertTrue(roles.stream().filter(role -> role.getTeam() == Team.NEUTRAL).count() <= 1);
            long mafia = roles.stream().filter(Role::isMafia).count();
            assertTrue(mafia >= 1 && mafia <= (roles.size() - 1) / 2);
            assertTrue(!roles.contains(SILENCER) || mafia >= 2);
            var special = EnumSet.noneOf(Role.class);
            for (var role : roles) assertTrue(role == MAFIOSO || role == CIVILIAN || special.add(role));
            room = new Room(Integer.toString(CODES.incrementAndGet()),
                    settings, new Player("P0", true), clock);
            for (int i = 1; i < roles.size(); i++) room.addPlayer(new Player("P" + i, false));
            assertTrue(repository.save(room));
            rooms.add(room);
            url = "/api/rooms/" + room.getCode() + "/game";
        }

        final MockMvc mvc = MockMvcBuilders.webAppContextSetup(context).build();

        MockMvc http() { return mvc; }
        GameState game() { return room.getGameState(); }
        ParallelNightState night() { return game().getParallelNightState(); }
        Player player(int index) { return room.getPlayers().get(index); }
        UUID id(int index) { return player(index).getId(); }
        int index(UUID id) { return room.getPlayers().stream().map(Player::getId).toList().indexOf(id); }
        Role role(int index) { return game().getPlayerRole(id(index)); }

        void start(Integer fixedTarget) throws Exception {
            room.startGame(roles, fixedTarget == null ? null : id(fixedTarget));
            assertEquals(clock.instant().plusSeconds(30), game().getRoleRevealDeadline());
            for (int i = 0; i < roles.size(); i++) {
                write("/ready", i, Map.of("gameId", game().getGameId()), 200);
                assertEquals(roles.get(i).name(), read("/session", i).path("privateRole").path("role").asText());
            }
            assertEquals(NIGHT, game().getPhase());
        }

        Map<String, Object> request(String key, Object value) {
            return new HashMap<>(Map.of("gameId", game().getGameId(), "round", game().getRound(), key, value));
        }

        void write(String path, int actor, Map<String, ?> body, int statusCode) throws Exception {
            assertEquals(statusCode, responseStatus(path, actor, body), path);
        }

        int responseStatus(String path, int actor, Map<String, ?> body) throws Exception {
            return http().perform(post(url + path).header("X-Session-Token", player(actor).getSessionToken())
                    .contentType("application/json").content(json.writeValueAsString(body)))
                    .andReturn().getResponse().getStatus();
        }

        JsonNode read(String path, int actor) throws Exception {
            var response = http().perform(get(url + path).header("X-Session-Token", player(actor).getSessionToken()))
                    .andExpect(status().isOk()).andExpect(header().string("Cache-Control", "no-store"))
                    .andReturn().getResponse();
            var result = json.readTree(response.getContentAsString());
            assertNoInternalFields(result);
            return result;
        }

        void rejectRead(String path, int actor, int code) throws Exception {
            http().perform(get(url + path).header("X-Session-Token", player(actor).getSessionToken()))
                    .andExpect(status().is(code));
        }

        void assertPublicRoom() throws Exception {
            var response = http().perform(get("/api/rooms/" + room.getCode()))
                    .andExpect(status().isOk()).andReturn().getResponse();
            var payload = json.readTree(response.getContentAsString());
            assertNoInternalFields(payload);
            assertFalse(payload.has("privateRole"));
            assertNull(payload.findValue("lifecycleNotice"));
            assertNull(payload.findValue("silencerTransformed"));
            for (var player : payload.path("players")) {
                assertEquals(Set.of("id", "nickname", "host", "alive"), player.properties().stream()
                        .map(Map.Entry::getKey).collect(java.util.stream.Collectors.toSet()));
            }
        }

        int foreignSession(Player outsider) throws Exception {
            return http().perform(get(url + "/session").header("X-Session-Token", outsider.getSessionToken()))
                    .andReturn().getResponse().getStatus();
        }

        void choose(Choice... selections) throws Exception {
            var sequence = Arrays.asList(selections);
            if (reverse) Collections.reverse(sequence);
            for (var choice : sequence) assertEquals(200, chooseStatus(choice, night().getMafiaVotingRound()), choice.toString());
        }

        int chooseStatus(Choice choice, int votingRound) throws Exception {
            var data = request("actionType", choice.action());
            data.put("mafiaVotingRound", votingRound);
            data.put("targetId", id(choice.target()));
            if (choice.second() != null) data.put("secondTargetId", id(choice.second()));
            return responseStatus("/night/action", choice.actor(), data);
        }

        void tick() {
            if (game().getPhase() == NIGHT) {
                clock.advanceTo(night().getDeadline());
                assertTrue(actions.processDeadline(room));
                if (night().isCompleted()) assertTrue(resolution.resolveNight(room));
            } else {
                clock.advanceTo(game().getDayState().getDeadline());
                assertTrue(day.processDay(room));
            }
        }

        void vote(int actor, Integer target) throws Exception {
            var ballot = request("skip", target == null);
            if (target != null) ballot.put("targetId", id(target));
            write("/day/vote", actor, ballot, 200);
        }

        void next(Integer target) throws Exception {
            assertEquals(DAY_RESULTS, game().getPhase());
            tick();
            if (game().getPhase() == GAME_OVER) return;
            tick();
            assertEquals(VOTING, game().getPhase());
            if (target != null) {
                int voter = room.getPlayers().stream().filter(Player::isAlive)
                        .filter(player -> !player.getId().equals(id(target))).map(Player::getId)
                        .mapToInt(this::index).findFirst().orElseThrow();
                vote(voter, target);
            }
            tick();
            tick();
        }

        void morning(List<Integer> dead, List<Integer> revived) throws Exception {
            var result = read("/night/result", 0);
            assertEquals(dead.stream().map(this::id).map(UUID::toString).collect(java.util.stream.Collectors.toSet()),
                    ids(result.path("eliminatedPlayers")));
            assertEquals(revived.stream().map(this::id).map(UUID::toString).collect(java.util.stream.Collectors.toSet()),
                    ids(result.path("revivedPlayers")));
        }

        void winner(String winner, Set<Integer> players) throws Exception {
            var result = read("/result", 0);
            assertEquals(winner, result.path("winner").asText());
            assertEquals(players.stream().map(this::id).map(UUID::toString).collect(java.util.stream.Collectors.toSet()),
                    ids(result.path("winners")));
            assertEquals(roles.size(), result.path("playerRoles").size());
            for (var row : result.path("playerRoles")) {
                assertEquals(Set.of("id", "nickname", "initialRole", "finalRole", "finalTeam", "finalStatus"), row.properties().stream()
                        .map(Map.Entry::getKey).collect(java.util.stream.Collectors.toSet()));
            }
        }

        void reset() throws Exception {
            assertTrue(room.markGameFinished());
            write("/reset", 0, Map.of("gameId", game().getGameId()), 200);
            assertEquals(RoomStatus.WAITING, room.getStatus());
        }
    }

    private static Set<String> ids(JsonNode entries) {
        var ids = new HashSet<String>();
        entries.forEach(entry -> ids.add(entry.path("id").asText()));
        return ids;
    }

    private static void assertNoInternalFields(JsonNode node) {
        if (node.isObject()) {
            for (String field : List.of("causes", "attackSource", "blockedActors", "jailedPlayer", "priestId", "lifeEvents",
                    "sessionToken")) assertFalse(node.has(field), field);
        }
        node.forEach(ExpandedReleaseIntegrationTest::assertNoInternalFields);
    }
}
