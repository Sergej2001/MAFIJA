package com.mafija.backend.service;

import com.mafija.backend.controller.DayGameController;
import com.mafija.backend.dto.ParallelNightActionRequest;
import com.mafija.backend.dto.ParallelNightResponse;
import com.mafija.backend.dto.RoomResponse;
import com.mafija.backend.model.*;
import com.mafija.backend.repository.RoomRepository;
import com.mafija.backend.support.ParallelNightFixture;
import com.mafija.backend.websocket.RoomWebSocketHandler;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.function.Executable;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.CsvSource;
import org.mockito.ArgumentCaptor;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import tools.jackson.databind.ObjectMapper;

import java.net.URI;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

import static com.mafija.backend.model.ParallelNightActionType.*;
import static com.mafija.backend.model.Role.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class NightBlockingTest {

    @Test
    void newRolesHaveTheExpectedTeamsAndAreNotAutomaticallyAssigned() {
        var f = new Fixture();
        assertEquals(Team.MAFIA, HYPNOTIST.getTeam());
        assertEquals(Team.TOWN, JAILOR.getTeam());
        assertEquals(List.of(MAFIA_KILL, HYPNOTIZE), f.rules.getAvailableActions(HYPNOTIST));
        assertEquals(List.of(JAIL), f.rules.getAvailableActions(JAILOR));
        var assignment = new RoleAssignmentService();
        for (GameMode mode : GameMode.values()) {
            for (int count = 4; count <= 20; count++) {
                var roles = assignment.generateRoles(count, mode);
                assertFalse(roles.contains(HYPNOTIST));
                assertFalse(roles.contains(JAILOR));
            }
        }
    }

    @Test
    void targetValidationUsesTeamLivingStatusAndSelfRestrictions() {
        var f = new Fixture();
        f.player(JESTER).setAlive(false);
        for (Role target : List.of(HYPNOTIST, SILENCER, JESTER)) {
            f.reject(400, () -> f.submit(HYPNOTIST, HYPNOTIZE, target));
        }
        for (Role target : List.of(JAILOR, JESTER)) {
            f.reject(400, () -> f.submit(JAILOR, JAIL, target));
        }
        f.submit(HYPNOTIST, HYPNOTIZE, MAYOR);
        f.submit(JAILOR, JAIL, SILENCER);
        assertEquals(f.id(MAYOR), f.night().getSelectedTarget(f.id(HYPNOTIST), HYPNOTIZE));
        assertEquals(f.id(SILENCER), f.night().getSelectedTarget(f.id(JAILOR), JAIL));
        f.reject(403, () -> f.submit(DETECTIVE, JAIL, CIVILIAN));
    }

    @ParameterizedTest
    @CsvSource({
            "JAILOR, HYPNOTIST, HYPNOTIST, false",
            "JAILOR, CIVILIAN, NONE, true",
            "DETECTIVE, HYPNOTIST, HYPNOTIST, false",
            "DETECTIVE, CIVILIAN, CIVILIAN, true",
            "CIVILIAN, CIVILIAN, CIVILIAN, true"
    })
    void conflictsAreResolvedIdenticallyInBothSubmissionOrders(
            Role hypnosisTarget, Role jailTarget, String jailed, boolean hypnosisSucceeds
    ) {
        for (boolean reverse : List.of(false, true)) {
            var f = new Fixture();
            if (reverse) f.submit(JAILOR, JAIL, jailTarget);
            f.submit(HYPNOTIST, HYPNOTIZE, hypnosisTarget);
            if (!reverse) f.submit(JAILOR, JAIL, jailTarget);

            f.finish();
            assertEquals(jailed.equals("NONE") ? null : f.id(Role.valueOf(jailed)), f.night().getJailedPlayer());
            for (Role role : f.players.keySet()) {
                boolean blocked = role.name().equals(jailed) || (hypnosisSucceeds && role == hypnosisTarget);
                assertEquals(blocked, f.night().isBlocked(f.id(role)), role.name());
            }
        }
    }

    @Test
    void successfulJailPreventsRepeatButAnEmptyOrFailedNightResetsIt() {
        var f = new Fixture();
        f.submit(JAILOR, JAIL, CIVILIAN);
        f.finish();
        f.nextNight();

        f.reject(400, () -> f.submit(JAILOR, JAIL, CIVILIAN));
        f.submit(JAILOR, JAIL, DETECTIVE);
        f.submit(HYPNOTIST, HYPNOTIZE, JAILOR);
        f.finish();
        assertNull(f.game().getPreviousJailTarget());

        f.nextNight();
        f.submit(JAILOR, JAIL, DETECTIVE);
        f.finish();
        assertEquals(f.id(DETECTIVE), f.game().getPreviousJailTarget());
        f.nextNight();
        assertFalse(f.night().isBlocked(f.id(DETECTIVE)));
        f.finish();
        f.nextNight();
        f.submit(JAILOR, JAIL, DETECTIVE);
    }

    @ParameterizedTest
    @EnumSource(value = Role.class, names = {"DOCTOR", "BODYGUARD", "DETECTIVE", "JOURNALIST"})
    void hypnosisStopsTownActions(Role role) {
        var f = new Fixture();
        f.submit(HYPNOTIST, HYPNOTIZE, role);
        switch (role) {
            case DOCTOR -> f.submit(DOCTOR, HEAL, CIVILIAN);
            case BODYGUARD -> f.submit(BODYGUARD, PROTECT, CIVILIAN);
            case DETECTIVE -> f.submit(DETECTIVE, INVESTIGATE, MAFIOSO);
            case JOURNALIST -> f.actions.submitAction(f.room, f.player(JOURNALIST), COMPARE_TEAMS,
                    f.id(MAFIOSO), 1, 1, f.id(CIVILIAN));
            default -> throw new AssertionError("Unexpected role");
        }
        f.submit(MAFIOSO, MAFIA_KILL, CIVILIAN);
        f.finish();
        assertEquals(List.of(f.id(CIVILIAN)), f.game().getNightResult().eliminatedPlayerIds());
        assertTrue(f.player(BODYGUARD).isAlive());
        assertNull(f.game().getInvestigationResult(f.id(DETECTIVE)));
        assertTrue(f.game().getJournalistReports(f.id(JOURNALIST)).isEmpty());
    }

    @ParameterizedTest
    @EnumSource(value = Role.class, names = {"CLEANER", "FRAMER", "INFORMANT", "SILENCER"})
    void jailStopsMafiaSpecialActions(Role role) {
        var f = new Fixture();
        f.submit(JAILOR, JAIL, role);
        switch (role) {
            case CLEANER -> f.submit(CLEANER, CLEAN, MAFIOSO);
            case FRAMER -> f.submit(FRAMER, FRAME, CIVILIAN);
            case INFORMANT -> f.submit(INFORMANT, INFORM, CIVILIAN);
            case SILENCER -> f.submit(SILENCER, SILENCE, CIVILIAN);
            default -> throw new AssertionError("Unexpected role");
        }
        f.submit(DETECTIVE, INVESTIGATE, role == FRAMER ? CIVILIAN : MAFIOSO);
        f.finish();
        assertEquals(role != FRAMER, f.game().getInvestigationResult(f.id(DETECTIVE)).mafia());
        assertTrue(f.game().getInformantReports(f.id(INFORMANT)).isEmpty());
        assertNull(f.game().getNightResult().silencedPlayerId());
    }

    @Test
    void jailStopsAttackBeforeBodyguardAndDoesNotStopDayElimination() {
        var f = new Fixture();
        f.submit(JAILOR, JAIL, CIVILIAN);
        f.submit(MAFIOSO, MAFIA_KILL, CIVILIAN);
        f.submit(BODYGUARD, PROTECT, CIVILIAN);
        f.finish();
        assertTrue(f.game().getNightResult().eliminatedPlayerIds().isEmpty());
        assertTrue(f.player(BODYGUARD).isAlive());

        f.game().startDiscussion(60);
        f.clock.advanceTo(f.game().getDayState().getDeadline());
        f.game().startVoting();
        var day = new DayPhaseService(new DayVotingService(), new WinConditionService());
        day.submitVote(f.room, f.player(MAFIOSO), 1, DayVote.forPlayer(f.id(CIVILIAN)));
        f.clock.advanceTo(f.game().getDayState().getDeadline());
        assertTrue(day.processDay(f.room));
        assertFalse(f.player(CIVILIAN).isAlive());
    }

    @Test
    void jailedMafiaDoesNotAffectCandidatesAndRunoffLocksBothBlockers() {
        var f = new Fixture();
        f.submit(JAILOR, JAIL, CLEANER);
        f.submit(HYPNOTIST, HYPNOTIZE, DETECTIVE);
        f.submit(CLEANER, MAFIA_KILL, CIVILIAN);
        f.submit(MAFIOSO, MAFIA_KILL, DOCTOR);
        f.submit(HYPNOTIST, MAFIA_KILL, BODYGUARD);
        assertTrue(f.deadline());

        assertEquals(2, f.night().getMafiaVotingRound());
        assertEquals(Set.of(f.id(DOCTOR), f.id(BODYGUARD)), f.night().getMafiaCandidates());
        f.reject(409, () -> f.submit(JAILOR, JAIL, MAFIOSO));
        f.reject(409, () -> f.submit(HYPNOTIST, HYPNOTIZE, DOCTOR));
        f.submit(CLEANER, MAFIA_KILL, DOCTOR);
        f.reject(409, () -> f.actions.submitAction(f.room, f.player(MAFIOSO), MAFIA_KILL, f.id(DOCTOR), 1, 1));

        var jail = f.view(JAILOR).actions().getFirst();
        assertTrue(jail.locked());
        assertEquals(f.id(CLEANER), jail.selectedTargetId());
        var cleaner = f.view(CLEANER);
        assertTrue(cleaner.canAct());
        var ballot = cleaner.actions().stream().filter(action -> action.actionType() == MAFIA_KILL)
                .findFirst().orElseThrow();
        assertEquals(Set.of(f.id(DOCTOR), f.id(BODYGUARD)),
                ballot.availableTargets().stream().map(target -> target.id()).collect(java.util.stream.Collectors.toSet()));
        assertEquals(f.id(DOCTOR), ballot.selectedTargetId());
        f.submit(CLEANER, MAFIA_KILL, BODYGUARD);
        assertEquals(f.id(BODYGUARD), f.view(MAFIOSO).mafiaVotes().get(f.id(CLEANER)));
        f.submit(MAFIOSO, MAFIA_KILL, DOCTOR);
        f.finish();
        assertEquals(f.id(CLEANER), f.game().getPreviousJailTarget());
        assertTrue(f.night().isBlocked(f.id(DETECTIVE)));
        assertEquals(List.of(f.id(DOCTOR)), f.game().getNightResult().eliminatedPlayerIds());
    }

    @Test
    void blockedRunoffVoteAloneIsStoredButCannotAttackAndIsOnlyNotifiedInMorning() {
        var f = new Fixture();
        f.submit(JAILOR, JAIL, CLEANER);
        f.submit(MAFIOSO, MAFIA_KILL, DOCTOR);
        f.submit(HYPNOTIST, MAFIA_KILL, BODYGUARD);
        assertTrue(f.deadline());

        f.submit(CLEANER, MAFIA_KILL, BODYGUARD);
        assertEquals(f.id(BODYGUARD), f.view(CLEANER).mafiaVotes().get(f.id(CLEANER)));
        assertNull(f.notice(CLEANER));
        f.finish();

        assertTrue(f.game().getNightResult().eliminatedPlayerIds().isEmpty());
        assertEquals(Boolean.TRUE, f.notice(CLEANER));
        assertNull(f.notice(MAFIOSO));
    }

    @ParameterizedTest
    @CsvSource({"false", "true"})
    void secondRunoffEndsWithUniqueTargetOrNoAttackAndResets(boolean tie) {
        var f = new Fixture(JAILOR, MAFIOSO, CLEANER, HYPNOTIST, DOCTOR, DETECTIVE, BODYGUARD, CIVILIAN);
        f.submit(JAILOR, JAIL, CLEANER);
        f.submit(DETECTIVE, INVESTIGATE, MAFIOSO);
        for (int votingRound = 1; votingRound <= 3; votingRound++) {
            assertEquals(votingRound, f.night().getMafiaVotingRound());
            f.submit(MAFIOSO, MAFIA_KILL, DOCTOR);
            f.submit(HYPNOTIST, MAFIA_KILL, votingRound == 3 && !tie ? DOCTOR : CIVILIAN);
            f.submit(CLEANER, MAFIA_KILL, CIVILIAN);
            if (votingRound > 1) {
                assertEquals(30, java.time.Duration.between(f.clock.instant(), f.night().getDeadline()).toSeconds());
                int staleRound = votingRound - 1;
                f.reject(409, () -> f.actions.submitAction(f.room, f.player(CLEANER), MAFIA_KILL,
                        f.id(DOCTOR), 1, staleRound));
                f.reject(409, () -> f.submit(DETECTIVE, INVESTIGATE, HYPNOTIST));
                assertEquals(f.id(MAFIOSO), f.view(DETECTIVE).actions().getFirst().selectedTargetId());
                assertNull(f.notice(CLEANER));
            }
            assertTrue(f.deadline());
        }
        assertTrue(f.night().isCompleted());
        assertEquals(3, f.night().getMafiaVotingRound());
        assertTrue(new ParallelNightResolutionService().resolveNight(f.room));
        assertEquals(tie ? List.of() : List.of(f.id(DOCTOR)), f.game().getNightResult().eliminatedPlayerIds());
        assertTrue(f.game().getInvestigationResult(f.id(DETECTIVE)).mafia());

        f.nextNight();
        assertEquals(1, f.night().getMafiaVotingRound());
        assertFalse(f.night().isBlocked(f.id(CLEANER)));
        f.finish();
        f.game().finishGame(new GameResult(Winner.TOWN, 2, List.of(f.id(DETECTIVE))));
        assertTrue(f.room.markGameFinished());
        f.room.resetGame();
        f.start();
        assertEquals(1, f.night().getMafiaVotingRound());
        assertTrue(f.view(CLEANER).mafiaVotes().isEmpty());
    }

    @Test
    void blockedBallotAtFinalDeadlineCannotChangeFrozenOutcome() throws Exception {
        var f = new Fixture(JAILOR, MAFIOSO, CLEANER, HYPNOTIST, DOCTOR, DETECTIVE, BODYGUARD, CIVILIAN);
        f.submit(JAILOR, JAIL, CLEANER);
        for (int votingRound = 1; votingRound <= 2; votingRound++) {
            f.submit(MAFIOSO, MAFIA_KILL, DOCTOR);
            f.submit(HYPNOTIST, MAFIA_KILL, CIVILIAN);
            assertTrue(f.deadline());
        }
        f.submit(MAFIOSO, MAFIA_KILL, DOCTOR);
        f.submit(CLEANER, MAFIA_KILL, CIVILIAN);
        f.clock.advanceTo(f.night().getDeadline());
        try (var executor = Executors.newFixedThreadPool(2)) {
            var close = executor.submit(() -> f.actions.processDeadline(f.room));
            var concurrentVote = executor.submit(() -> f.reject(409,
                    () -> f.actions.submitAction(f.room, f.player(CLEANER), MAFIA_KILL, f.id(DOCTOR), 1, 3)));
            assertTrue(close.get());
            concurrentVote.get();
        }
        assertEquals(f.id(DOCTOR), f.night().getMafiaTarget());
        assertEquals(f.id(CIVILIAN), f.night().getSelectedTarget(f.id(CLEANER), MAFIA_KILL));
    }

    @Test
    void aJailedOnlyMafiosoCannotAttackAndAnEmptyNightFinishes() {
        var f = new Fixture(JAILOR, MAFIOSO, CIVILIAN, DETECTIVE);
        f.submit(JAILOR, JAIL, MAFIOSO);
        f.submit(MAFIOSO, MAFIA_KILL, CIVILIAN);
        f.finish();
        assertNull(f.night().getMafiaTarget());
        assertTrue(f.game().getNightResult().eliminatedPlayerIds().isEmpty());

        f.nextNight();
        f.player(MAFIOSO).setAlive(false);
        f.player(CIVILIAN).setAlive(false);
        f.player(DETECTIVE).setAlive(false);
        assertFalse(f.view(JAILOR).canAct());
        f.finish();
        assertNull(f.game().getPreviousJailTarget());
    }

    @Test
    void successfullyJailingDoctorStillBlocksHealingWhenJailorDiesTheSameNight() {
        var f = new Fixture();
        f.submit(JAILOR, JAIL, DOCTOR);
        f.submit(DOCTOR, HEAL, JAILOR);
        f.submit(MAFIOSO, MAFIA_KILL, JAILOR);
        f.submit(DETECTIVE, INVESTIGATE, MAFIOSO);
        f.finish();
        assertFalse(f.player(JAILOR).isAlive());
        assertTrue(f.night().isBlocked(f.id(DOCTOR)));
        assertTrue(f.game().getInvestigationResult(f.id(DETECTIVE)).mafia());
    }

    @Test
    void choicesArePrivateAndRematchClearsHistoryAndRejectsStaleRequests() {
        var f = new Fixture();
        UUID previous = f.game().getGameId();
        f.submit(HYPNOTIST, HYPNOTIZE, DOCTOR);
        f.submit(JAILOR, JAIL, FRAMER);
        assertEquals(f.id(DOCTOR), f.view(HYPNOTIST).actions().get(1).selectedTargetId());
        assertEquals(f.id(FRAMER), f.view(JAILOR).actions().getFirst().selectedTargetId());
        assertTrue(f.view(MAFIOSO).actions().stream().noneMatch(action -> action.actionType().isBlockAction()));
        assertTrue(f.view(MAFIOSO).mafiaVotes().isEmpty());
        var publicRoom = new ObjectMapper().valueToTree(RoomResponse.from(f.room));
        for (String field : List.of("blockedActors", "jailedPlayer", "role", "actions", "hypnotist", "jailor")) {
            assertTrue(publicRoom.findValues(field).isEmpty());
        }

        f.finish();
        f.game().finishGame(new GameResult(Winner.TOWN, 1, List.of(f.id(JAILOR))));
        assertTrue(f.room.markGameFinished());
        f.room.resetGame();
        f.start();
        assertNull(f.game().getPreviousJailTarget());
        assertNull(f.view(JAILOR).actions().getFirst().selectedTargetId());
        f.reject(409, () -> f.api.submitNightAction(f.room.getCode(), f.player(JAILOR).getSessionToken(),
                new ParallelNightActionRequest(previous, JAIL, f.id(FRAMER), 1, 1)));
        f.reject(409, () -> f.actions.submitAction(f.room, f.player(JAILOR), JAIL, f.id(FRAMER), 2, 1));
        f.submit(JAILOR, JAIL, FRAMER);
    }

    @Test
    void concurrentProcessingFreezesAndResolvesTheNightOnlyOnce() throws Exception {
        var f = new Fixture();
        f.submit(JAILOR, JAIL, CLEANER);
        f.submit(HYPNOTIST, HYPNOTIZE, DOCTOR);
        f.clock.advanceTo(f.night().getDeadline());

        try (var pool = Executors.newFixedThreadPool(2)) {
            var results = pool.invokeAll(List.<Callable<Boolean>>of(
                    () -> f.actions.processDeadline(f.room), () -> f.actions.processDeadline(f.room)));
            assertNotEquals(results.get(0).get(), results.get(1).get());

            var resolution = new ParallelNightResolutionService();
            results = pool.invokeAll(List.<Callable<Boolean>>of(
                    () -> resolution.resolveNight(f.room), () -> resolution.resolveNight(f.room)));
            assertNotEquals(results.get(0).get(), results.get(1).get());
        }

        assertEquals(f.id(CLEANER), f.game().getPreviousJailTarget());
        assertTrue(f.night().isBlocked(f.id(DOCTOR)));
    }

    @Test
    void aConcurrentRequestAtTheDeadlineCannotReplaceTheFrozenChoice() throws Exception {
        var f = new Fixture();
        f.submit(JAILOR, JAIL, CLEANER);
        f.clock.advanceTo(f.night().getDeadline());

        try (var pool = Executors.newFixedThreadPool(2)) {
            var deadline = pool.submit(() -> f.actions.processDeadline(f.room));
            var action = pool.submit(() -> f.reject(409, () -> f.submit(JAILOR, JAIL, MAFIOSO)));
            assertTrue(deadline.get());
            action.get();
        }

        assertEquals(f.id(CLEANER), f.night().getJailedPlayer());
        assertFalse(f.night().isBlocked(f.id(MAFIOSO)));
    }

    @Test
    void morningNoticeIsPrivateAndReloadableEvenAfterElimination() throws Exception {
        var f = new Fixture();
        var websocket = new RoomWebSocketHandler();
        var session = mock(WebSocketSession.class);
        when(session.getId()).thenReturn("test");
        when(session.isOpen()).thenReturn(true);
        when(session.getUri()).thenReturn(URI.create("ws://localhost/ws?code=" + f.room.getCode()));
        websocket.afterConnectionEstablished(session);

        var mvc = MockMvcBuilders.standaloneSetup(new DayGameController(f.dayService, websocket)).build();
        String dayPath = "/api/rooms/" + f.room.getCode() + "/game/day";
        var detective = f.player(DETECTIVE);
        f.submit(DETECTIVE, INVESTIGATE, MAFIOSO);
        f.submit(HYPNOTIST, HYPNOTIZE, DETECTIVE);
        f.submit(MAFIOSO, MAFIA_KILL, DETECTIVE);
        mvc.perform(get(dayPath).header("X-Session-Token", detective.getSessionToken()))
                .andExpect(jsonPath("$.nightAbilityBlocked").doesNotExist());
        f.finish();
        websocket.notifyRoomUpdated(f.room.getCode());

        var messages = ArgumentCaptor.forClass(TextMessage.class);
        verify(session, times(2)).sendMessage(messages.capture());
        assertTrue(messages.getAllValues().stream().allMatch(message -> message.getPayload().equals("ROOM_UPDATED")));

        assertFalse(detective.isAlive());
        mvc.perform(get(dayPath)).andExpect(status().isUnauthorized());
        mvc.perform(get(dayPath).header("X-Session-Token", "invalid")).andExpect(status().isUnauthorized());
        for (Role other : f.players.keySet()) {
            if (other == DETECTIVE) continue;
            mvc.perform(get(dayPath).header("X-Session-Token", f.player(other).getSessionToken()))
                    .andExpect(jsonPath("$.nightAbilityBlocked").doesNotExist());
        }

        for (int fetch = 0; fetch < 2; fetch++) {
            mvc.perform(get(dayPath).header("X-Session-Token", detective.getSessionToken()))
                    .andExpect(status().isOk())
                    .andExpect(header().string("Cache-Control", "no-store"))
                    .andExpect(jsonPath("$.nightAbilityBlocked").value(true))
                    .andExpect(jsonPath("$.blockedBy").doesNotExist())
                    .andExpect(jsonPath("$.blockReason").doesNotExist());
        }
        var mapper = new ObjectMapper();
        assertTrue(mapper.valueToTree(RoomResponse.from(f.room)).findValues("nightAbilityBlocked").isEmpty());
        var publicResult = new NightGameService(f.repository).getNightResult(f.room.getCode(), detective.getSessionToken());
        assertTrue(mapper.valueToTree(publicResult).findValues("nightAbilityBlocked").isEmpty());

        f.game().startDiscussion(60);
        mvc.perform(get(dayPath).header("X-Session-Token", detective.getSessionToken()))
                .andExpect(jsonPath("$.nightAbilityBlocked").doesNotExist());
    }

    @Test
    void blockedPlayersWithoutAcceptedChoicesReceiveNoNotice() {
        var f = new Fixture();
        f.submit(JAILOR, JAIL, MAFIOSO);
        f.submit(HYPNOTIST, HYPNOTIZE, JOURNALIST);
        f.reject(400, () -> f.submit(MAFIOSO, MAFIA_KILL, CLEANER));
        f.reject(400, () -> f.submit(JOURNALIST, COMPARE_TEAMS, MAFIOSO));
        f.finish();
        assertTrue(f.night().isBlocked(f.id(MAFIOSO)));
        assertTrue(f.night().isBlocked(f.id(JOURNALIST)));
        assertNull(f.notice(MAFIOSO));
        assertNull(f.notice(JOURNALIST));
    }

    @Test
    void rejectedMafiaVoteNoticeSurvivesRunoffButIsHiddenUntilMorning() {
        var f = new Fixture();
        f.submit(JAILOR, JAIL, MAFIOSO);
        f.submit(MAFIOSO, MAFIA_KILL, CIVILIAN);
        f.submit(CLEANER, MAFIA_KILL, DETECTIVE);
        f.submit(FRAMER, MAFIA_KILL, DOCTOR);
        assertNull(f.notice(MAFIOSO));
        assertTrue(f.deadline());
        assertEquals(2, f.night().getMafiaVotingRound());
        assertNull(f.night().getSelectedTarget(f.id(MAFIOSO), MAFIA_KILL));
        assertNull(f.notice(MAFIOSO));
        f.submit(CLEANER, MAFIA_KILL, DOCTOR);
        f.finish();
        assertEquals(Boolean.TRUE, f.notice(MAFIOSO));
        assertNull(f.notice(CLEANER));
        assertNull(f.notice(JAILOR));
    }

    @Test
    void acceptedPairIsEligibleForNoticeWhichClearsInNextRoundAndRematch() {
        var f = new Fixture();
        f.submit(HYPNOTIST, HYPNOTIZE, JOURNALIST);
        f.actions.submitAction(f.room, f.player(JOURNALIST), COMPARE_TEAMS, f.id(MAFIOSO), 1, 1, f.id(CIVILIAN));
        f.finish();
        assertEquals(Boolean.TRUE, f.notice(JOURNALIST));

        f.nextNight();
        assertNull(f.notice(JOURNALIST));
        f.finish();
        assertNull(f.notice(JOURNALIST));
        f.nextNight();
        f.submit(HYPNOTIST, HYPNOTIZE, JOURNALIST);
        f.actions.submitAction(f.room, f.player(JOURNALIST), COMPARE_TEAMS, f.id(MAFIOSO), 3, 1, f.id(CIVILIAN));
        f.finish();
        assertEquals(Boolean.TRUE, f.notice(JOURNALIST));

        f.game().finishGame(new GameResult(Winner.TOWN, 3, List.of(f.id(JOURNALIST))));
        assertTrue(f.room.markGameFinished());
        f.room.resetGame();
        f.start();
        assertNull(f.notice(JOURNALIST));
        f.finish();
        assertNull(f.notice(JOURNALIST));
    }

    private static class Fixture {
        final ParallelNightFixture clock = new ParallelNightFixture();
        final ParallelNightRulesService rules = new ParallelNightRulesService();
        final ParallelNightActionService actions = new ParallelNightActionService(rules);
        final RoomRepository repository = new RoomRepository();
        final DayGameService dayService = new DayGameService(repository,
                new DayPhaseService(new DayVotingService(), new WinConditionService()));
        final ParallelNightGameService api = new ParallelNightGameService(repository, rules, actions);
        final Map<Role, Player> players = new EnumMap<>(Role.class);
        final Room room;
        final List<Role> roles;

        Fixture() {
            this(Role.values());
        }

        Fixture(Role... roster) {
            roles = List.of(roster);
            var host = new Player(roles.getFirst().name(), true);
            players.put(roles.getFirst(), host);
            room = new Room("638257", new RoomSettings(roles.size(), 60, GameMode.EXTENDED), host, clock);
            for (Role role : roles.subList(1, roles.size())) {
                var player = new Player(role.name(), false);
                players.put(role, player);
                room.addPlayer(player);
            }
            repository.save(room);
            start();
        }

        void start() {
            room.startGame(roles);
            room.getPlayers().forEach(player -> game().markPlayerReady(player.getId()));
        }

        Player player(Role role) {
            return players.get(role);
        }

        UUID id(Role role) {
            return player(role).getId();
        }

        GameState game() {
            return room.getGameState();
        }

        ParallelNightState night() {
            return game().getParallelNightState();
        }

        ParallelNightResponse view(Role role) {
            return api.getNightAction(room.getCode(), player(role).getSessionToken());
        }

        Boolean notice(Role role) {
            return dayService.getDayState(room.getCode(), player(role).getSessionToken()).nightAbilityBlocked();
        }

        void submit(Role role, ParallelNightActionType action, Role target) {
            actions.submitAction(room, player(role), action, id(target), game().getRound(), night().getMafiaVotingRound());
        }

        void reject(int status, Executable action) {
            assertEquals(status, assertThrows(ResponseStatusException.class, action).getStatusCode().value());
        }

        boolean deadline() {
            clock.advanceTo(night().getDeadline());
            return actions.processDeadline(room);
        }

        void finish() {
            clock.finish(room);
        }

        void nextNight() {
            game().startDiscussion(60);
            clock.advanceTo(game().getDayState().getDeadline());
            game().startVoting();
            game().completeVoting(new VoteResult(game().getRound(), VoteOutcome.NO_VOTES, null, Map.of(), 0, roles.size(), 0));
            clock.advanceTo(game().getDayState().getDeadline());
            game().startNextNight();
        }
    }
}
