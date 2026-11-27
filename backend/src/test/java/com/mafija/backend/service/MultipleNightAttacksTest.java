package com.mafija.backend.service;

import com.mafija.backend.dto.ParallelNightActionRequest;
import com.mafija.backend.dto.RoomResponse;
import com.mafija.backend.model.*;
import com.mafija.backend.repository.RoomRepository;
import com.mafija.backend.support.ParallelNightFixture;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

import static com.mafija.backend.model.ParallelNightActionType.*;
import static com.mafija.backend.model.Role.*;
import static org.junit.jupiter.api.Assertions.*;

class MultipleNightAttacksTest {

    @Test
    void newRolesHaveTheirOwnActionsAndAreNotInAutomaticDistribution() {
        var rules = new ParallelNightRulesService();
        assertEquals(Team.TOWN, SHERIFF.getTeam());
        assertEquals(Team.NEUTRAL, SERIAL_KILLER.getTeam());
        assertEquals(List.of(SHERIFF_ATTACK), rules.getAvailableActions(SHERIFF));
        assertEquals(List.of(SERIAL_ATTACK), rules.getAvailableActions(SERIAL_KILLER));
        for (GameMode mode : GameMode.values()) {
            for (int count = 4; count <= 20; count++) {
                var roles = new RoleAssignmentService().generateRoles(count, mode);
                assertFalse(roles.contains(SHERIFF));
                assertFalse(roles.contains(SERIAL_KILLER));
            }
        }
    }

    @ParameterizedTest
    @EnumSource(value = Role.class, names = {"SHERIFF", "SERIAL_KILLER"})
    void bothAttackersRejectSelfDeadAndUnknownTargets(Role attacker) {
        var f = new Fixture();
        var action = attacker == SHERIFF ? SHERIFF_ATTACK : SERIAL_ATTACK;
        f.player(CIVILIAN).setAlive(false);
        f.reject(400, () -> f.submit(attacker, action, attacker));
        f.reject(400, () -> f.submit(attacker, action, CIVILIAN));
        f.reject(400, () -> f.actions.submitAction(f.room, f.player(attacker), action,
                java.util.UUID.randomUUID(), 1, 1));
        f.submit(attacker, action, MAFIOSO);
        assertEquals(f.id(MAFIOSO), f.night().getSelectedTarget(f.id(attacker), action));
    }

    @Test
    void sheriffUsesActualMafiaMembershipAndCanActOnConsecutiveNights() {
        var f = new Fixture();
        f.submit(CLEANER, CLEAN, MAFIOSO);
        f.submit(DETECTIVE, INVESTIGATE, MAFIOSO);
        f.submit(SHERIFF, SHERIFF_ATTACK, MAFIOSO);
        f.finish();
        assertFalse(f.game().getInvestigationResult(f.id(DETECTIVE)).mafia());
        f.eliminated(MAFIOSO);
        assertTrue(f.player(SHERIFF).isAlive());

        f.nextNight();
        f.submit(SHERIFF, SHERIFF_ATTACK, SILENCER);
        f.finish();
        f.eliminated(SILENCER);
        assertTrue(f.player(SHERIFF).isAlive());
    }

    @ParameterizedTest
    @EnumSource(value = Role.class, names = {"CIVILIAN", "SERIAL_KILLER"})
    void sheriffPenaltyIgnoresAllProtectionAndDoesNotAttackNonMafia(Role target) {
        var f = new Fixture();
        f.submit(SHERIFF, SHERIFF_ATTACK, target);
        if (target == CIVILIAN) f.submit(FRAMER, FRAME, CIVILIAN);
        f.submit(DOCTOR, HEAL, SHERIFF);
        f.submit(BODYGUARD, PROTECT, SHERIFF);

        f.finish();
        f.eliminated(SHERIFF);
        assertTrue(f.player(target).isAlive());
        assertTrue(f.player(BODYGUARD).isAlive());
        assertTrue(f.shield());
    }

    @Test
    void blockedSheriffDoesNotAttackOrSufferPenaltyAndReceivesNotice() {
        var f = new Fixture();
        f.submit(HYPNOTIST, HYPNOTIZE, SHERIFF);
        f.submit(SHERIFF, SHERIFF_ATTACK, CIVILIAN);
        f.finish();
        f.eliminated();

        var day = new DayGameService(f.repository, f.day);
        assertEquals(Boolean.TRUE, day.getDayState(f.room.getCode(), f.player(SHERIFF).getSessionToken())
                .nightAbilityBlocked());
    }

    @Test
    void sheriffCanClearAConfirmedChoiceWhileSerialKillerCanLeaveItEmpty() {
        var f = new Fixture();
        f.submit(SHERIFF, SHERIFF_ATTACK, CIVILIAN);
        f.actions.submitAction(f.room, f.player(SHERIFF), SHERIFF_ATTACK, null, 1, 1);
        f.reject(400, () -> f.actions.submitAction(f.room, f.player(SERIAL_KILLER), SERIAL_ATTACK, null, 1, 1));
        assertNull(f.night().getSelectedTarget(f.id(SHERIFF), SHERIFF_ATTACK));
        f.finish();
        f.eliminated();
    }

    @Test
    void sheriffAndSerialKillerAttackIndependentlyOfMafia() {
        var f = new Fixture();
        f.submit(SHERIFF, SHERIFF_ATTACK, MAFIOSO);
        f.submit(SERIAL_KILLER, SERIAL_ATTACK, DOCTOR);
        f.submit(MAFIOSO, MAFIA_KILL, CIVILIAN);
        f.finish();
        f.eliminated(MAFIOSO, CIVILIAN, DOCTOR);
        assertNull(f.game().getGameResult());
    }

    @ParameterizedTest
    @EnumSource(value = Role.class, names = {"DOCTOR", "JAILOR", "BODYGUARD"})
    void allOrdinaryAttacksAgainstOneTargetUseTheSameProtection(Role protection) {
        var f = new Fixture();
        f.submit(MAFIOSO, MAFIA_KILL, CIVILIAN);
        f.submit(SERIAL_KILLER, SERIAL_ATTACK, CIVILIAN);
        f.submit(BODYGUARD, PROTECT, CIVILIAN);
        if (protection == DOCTOR) f.submit(DOCTOR, HEAL, CIVILIAN);
        if (protection == JAILOR) f.submit(JAILOR, JAIL, CIVILIAN);
        if (protection == BODYGUARD) f.submit(DOCTOR, HEAL, BODYGUARD);
        f.finish();
        if (protection == BODYGUARD) f.eliminated(BODYGUARD);
        else f.eliminated();
        assertTrue(f.player(CIVILIAN).isAlive());
    }

    @Test
    void bodyguardProtectsHisTargetEvenWhenBothAreAttacked() {
        for (boolean reverse : List.of(false, true)) {
            var roles = new ArrayList<>(Fixture.ROLES);
            if (reverse) java.util.Collections.reverse(roles);
            var f = new Fixture(roles.toArray(Role[]::new));
            f.submit(BODYGUARD, PROTECT, CIVILIAN);
            f.submit(MAFIOSO, MAFIA_KILL, BODYGUARD);
            f.submit(SERIAL_KILLER, SERIAL_ATTACK, CIVILIAN);
            f.finish();
            f.eliminated(BODYGUARD);
        }
    }

    @Test
    void guardDeathRecordsBothDirectAttackAndSacrificeExactlyOnce() {
        var f = new Fixture(MAFIOSO, SERIAL_KILLER, BODYGUARD, CIVILIAN);
        f.submit(MAFIOSO, MAFIA_KILL, BODYGUARD);
        f.submit(SERIAL_KILLER, SERIAL_ATTACK, CIVILIAN);
        f.submit(BODYGUARD, PROTECT, CIVILIAN);
        f.finish();
        var events = f.game().getLifeEvents();
        assertEquals(1, events.size());
        assertEquals(f.id(BODYGUARD), events.getFirst().playerId());
        assertEquals(java.util.Set.of(LifeEvent.DeathCause.MAFIA_ATTACK, LifeEvent.DeathCause.BODYGUARD_SACRIFICE),
                events.getFirst().causes());
    }

    @Test
    void ordinaryProtectionCanStopAnAccurateSheriffAttack() {
        var f = new Fixture();
        f.submit(SHERIFF, SHERIFF_ATTACK, SILENCER);
        f.submit(DOCTOR, HEAL, SILENCER);
        f.finish();
        f.eliminated();
    }

    @Test
    void twoAttacksSpendShieldOnlyOnceBeforeSerialKillerBecomesVulnerable() {
        // A second Serial Killer is a synthetic attacker for this protection test.
        // The normal role-testing launcher rejects compositions with two neutral players.
        var f = new Fixture(SERIAL_KILLER, SERIAL_KILLER, MAFIOSO, CIVILIAN);
        var owner = f.room.getPlayers().get(0);
        var secondAttacker = f.room.getPlayers().get(1);
        f.actions.submitAction(f.room, secondAttacker, SERIAL_ATTACK, owner.getId(), 1, 1);
        f.submit(MAFIOSO, MAFIA_KILL, SERIAL_KILLER);
        f.finish();
        assertTrue(owner.isAlive());
        assertFalse(f.shield());
        var morning = new ObjectMapper().valueToTree(f.dayState(SERIAL_KILLER));
        assertTrue(morning.get("shieldSpentTonight").asBoolean());
        assertEquals(1, morning.findValues("shieldSpentTonight").size());

        f.nextNight();
        assertNull(f.dayState(SERIAL_KILLER).shieldSpentTonight());
        f.submit(SERIAL_KILLER, SERIAL_ATTACK, CIVILIAN);
        f.submit(MAFIOSO, MAFIA_KILL, SERIAL_KILLER);
        f.finish();
        f.eliminated(SERIAL_KILLER, CIVILIAN);
        assertNull(f.dayState(SERIAL_KILLER).shieldSpentTonight());
    }

    @ParameterizedTest
    @EnumSource(value = Role.class, names = {"DOCTOR", "JAILOR", "HYPNOTIST"})
    void earlyProtectionPreservesShieldAndBlockingDoesNotDisableIt(Role protector) {
        var f = new Fixture();
        f.submit(MAFIOSO, MAFIA_KILL, SERIAL_KILLER);
        if (protector == DOCTOR) f.submit(DOCTOR, HEAL, SERIAL_KILLER);
        if (protector == JAILOR) f.submit(JAILOR, JAIL, SERIAL_KILLER);
        if (protector == HYPNOTIST) f.submit(HYPNOTIST, HYPNOTIZE, SERIAL_KILLER);
        if (protector != DOCTOR) f.submit(SERIAL_KILLER, SERIAL_ATTACK, CIVILIAN);
        f.finish();
        f.eliminated();
        assertEquals(protector != HYPNOTIST, f.shield());
        assertEquals(protector == HYPNOTIST ? Boolean.TRUE : null, f.dayState(SERIAL_KILLER).shieldSpentTonight());
    }

    @Test
    void unusedShieldDoesNotPreventDayElimination() {
        var f = new Fixture();
        f.finish();
        f.game().startDiscussion(60);
        f.clock.advanceTo(f.game().getDayState().getDeadline());
        f.game().startVoting();
        f.day.submitVote(f.room, f.player(CIVILIAN), 1, DayVote.forPlayer(f.id(SERIAL_KILLER)));
        f.clock.advanceTo(f.game().getDayState().getDeadline());
        assertTrue(f.day.processDay(f.room));
        assertFalse(f.player(SERIAL_KILLER).isAlive());
        assertTrue(f.shield());
    }

    @Test
    void rivalAttackersCanKillEachOtherAndDuplicateAttacksDoNotDuplicateDeaths() {
        var mutual = new Fixture();
        mutual.submit(MAFIOSO, MAFIA_KILL, SHERIFF);
        mutual.submit(SHERIFF, SHERIFF_ATTACK, MAFIOSO);
        mutual.finish();
        mutual.eliminated(MAFIOSO, SHERIFF);

        var shared = new Fixture();
        shared.submit(MAFIOSO, MAFIA_KILL, CIVILIAN);
        shared.submit(SERIAL_KILLER, SERIAL_ATTACK, CIVILIAN);
        shared.finish();
        shared.eliminated(CIVILIAN);
    }

    @Test
    void liveSerialKillerDefersTeamVictoriesAndWinsAlone() {
        var f = new Fixture(MAFIOSO, SERIAL_KILLER, SHERIFF, CIVILIAN);
        f.player(CIVILIAN).setAlive(false);
        f.player(SHERIFF).setAlive(false);
        assertTrue(f.winner().isEmpty());
        f.player(MAFIOSO).setAlive(false);
        f.player(SHERIFF).setAlive(true);
        assertTrue(f.winner().isEmpty());
        f.player(SHERIFF).setAlive(false);
        var victory = f.winner().orElseThrow();
        assertEquals(Winner.SERIAL_KILLER, victory.winner());
        assertEquals(List.of(f.id(SERIAL_KILLER)), victory.winnerPlayerIds());
        f.player(SERIAL_KILLER).setAlive(false);
        assertEquals(Winner.DRAW, f.winner().orElseThrow().winner());
        f.player(SHERIFF).setAlive(true);
        var town = f.winner().orElseThrow();
        assertEquals(Winner.TOWN, town.winner());
        assertFalse(town.winnerPlayerIds().contains(f.id(SERIAL_KILLER)));
        f.player(MAFIOSO).setAlive(true);
        var mafia = f.winner().orElseThrow();
        assertEquals(Winner.MAFIA, mafia.winner());
        assertFalse(mafia.winnerPlayerIds().contains(f.id(SERIAL_KILLER)));
    }

    @Test
    void jesterDayVictoryStillHasPriorityEvenIfNoOneIsAlive() {
        var f = new Fixture(MAFIOSO, JESTER, SHERIFF, CIVILIAN);
        f.room.getPlayers().forEach(player -> player.setAlive(false));
        assertEquals(Winner.JESTER,
                f.wins.checkWinner(f.game(), f.room.getPlayers(), f.id(JESTER)).orElseThrow().winner());
    }

    @Test
    void shieldNoticeEndsWithMorningWhileThePrivateCardRemainsSpent() {
        var f = new Fixture();
        f.submit(MAFIOSO, MAFIA_KILL, SERIAL_KILLER);
        f.finish();

        assertEquals(Boolean.TRUE, f.dayState(SERIAL_KILLER).shieldSpentTonight());
        f.game().startDiscussion(60);

        assertNull(f.dayState(SERIAL_KILLER).shieldSpentTonight());
        assertEquals(Boolean.FALSE, f.privateRole(SERIAL_KILLER).shieldAvailable());
    }

    @Test
    void shieldIsPrivateRestorableAndFreshOnRematchWithStaleRequestsRejected() {
        var f = new Fixture();
        var previousId = f.game().getGameId();
        f.submit(MAFIOSO, MAFIA_KILL, SERIAL_KILLER);
        f.submit(SERIAL_KILLER, SERIAL_ATTACK, CIVILIAN);
        assertNull(f.dayState(SERIAL_KILLER).shieldSpentTonight());
        var current = f.nightApi.getNightAction(f.room.getCode(), f.player(SERIAL_KILLER).getSessionToken());
        assertEquals(f.id(CIVILIAN), current.actions().getFirst().selectedTargetId());
        f.finish();
        assertEquals(Boolean.FALSE, f.privateRole(SERIAL_KILLER).shieldAvailable());
        assertEquals(Boolean.FALSE, f.privateRole(SERIAL_KILLER).shieldAvailable());
        assertNull(f.privateRole(MAFIOSO).shieldAvailable());
        assertEquals(Boolean.TRUE, f.dayState(SERIAL_KILLER).shieldSpentTonight());
        assertEquals(Boolean.TRUE, f.dayState(SERIAL_KILLER).shieldSpentTonight());
        assertNull(f.dayState(MAFIOSO).shieldSpentTonight());

        var mapper = new ObjectMapper();
        var publicRoom = mapper.valueToTree(RoomResponse.from(f.room));
        assertTrue(publicRoom.findValues("shieldAvailable").isEmpty());
        assertTrue(publicRoom.findValues("shieldSpentTonight").isEmpty());
        for (Role role : List.of(SERIAL_KILLER, MAFIOSO)) {
            var dayJson = mapper.valueToTree(f.dayState(role));
            assertTrue(dayJson.findValues("shieldAvailable").isEmpty());
            assertTrue(dayJson.findValues("attacker").isEmpty());
            assertTrue(dayJson.findValues("attackCount").isEmpty());
        }
        assertTrue(mapper.valueToTree(f.dayState(MAFIOSO)).findValues("shieldSpentTonight").isEmpty());
        var result = new NightGameService(f.repository).getNightResult(f.room.getCode(), f.player(MAFIOSO).getSessionToken());
        var json = mapper.valueToTree(result);
        for (String field : List.of("shieldAvailable", "shieldSpentTonight", "attack", "attacker", "cause", "targetId")) {
            assertTrue(json.findValues(field).isEmpty());
        }

        f.game().finishGame(new GameResult(Winner.TOWN, 1, List.of(f.id(SHERIFF))));
        assertTrue(f.room.markGameFinished());
        f.room.resetGame();
        f.start();
        assertEquals(Boolean.TRUE, f.privateRole(SERIAL_KILLER).shieldAvailable());
        assertNull(f.dayState(SERIAL_KILLER).shieldSpentTonight());
        f.reject(409, () -> f.nightApi.submitNightAction(f.room.getCode(), f.player(SERIAL_KILLER).getSessionToken(),
                new ParallelNightActionRequest(previousId, SERIAL_ATTACK, f.id(CIVILIAN), 1, 1)));
        assertNull(f.night().getSelectedTarget(f.id(SERIAL_KILLER), SERIAL_ATTACK));
        f.finish();
        assertNull(f.dayState(SERIAL_KILLER).shieldSpentTonight());
    }

    @Test
    void runoffLocksIndependentAttacksAndRejectsConcurrentLateUpdates() throws Exception {
        var f = new Fixture();
        f.submit(SERIAL_KILLER, SERIAL_ATTACK, DOCTOR);
        f.submit(SHERIFF, SHERIFF_ATTACK, MAFIOSO);
        f.submit(MAFIOSO, MAFIA_KILL, CIVILIAN);
        f.submit(HYPNOTIST, MAFIA_KILL, BODYGUARD);
        f.clock.advanceTo(f.night().getDeadline());
        try (var pool = Executors.newFixedThreadPool(2)) {
            var tasks = pool.invokeAll(List.<Callable<Boolean>>of(
                    () -> f.actions.processDeadline(f.room),
                    () -> {
                        f.reject(409, () -> f.actions.submitAction(f.room, f.player(SERIAL_KILLER),
                                SERIAL_ATTACK, f.id(CIVILIAN), 1, 1));
                        return true;
                    }));
            for (var task : tasks) assertTrue(task.get());
        }
        assertEquals(2, f.night().getMafiaVotingRound());
        assertNull(f.dayState(SERIAL_KILLER).shieldSpentTonight());
        f.reject(409, () -> f.submit(SERIAL_KILLER, SERIAL_ATTACK, CIVILIAN));
        f.reject(409, () -> f.actions.submitAction(f.room, f.player(SHERIFF), SHERIFF_ATTACK, null, 1, 2));
        var serial = f.nightApi.getNightAction(f.room.getCode(), f.player(SERIAL_KILLER).getSessionToken());
        assertTrue(serial.actions().getFirst().locked());
        assertEquals(f.id(DOCTOR), serial.actions().getFirst().selectedTargetId());
        f.submit(MAFIOSO, MAFIA_KILL, CIVILIAN);
        f.finish();
        f.eliminated(MAFIOSO, CIVILIAN, DOCTOR);
    }

    private static class Fixture {
        static final List<Role> ROLES = List.of(MAFIOSO, SILENCER, HYPNOTIST, CLEANER, FRAMER, SHERIFF,
                SERIAL_KILLER, CIVILIAN, DOCTOR, BODYGUARD, JAILOR, DETECTIVE);
        final ParallelNightFixture clock = new ParallelNightFixture();
        final RoomRepository repository = new RoomRepository();
        final ParallelNightRulesService rules = new ParallelNightRulesService();
        final ParallelNightActionService actions = new ParallelNightActionService(rules);
        final ParallelNightGameService nightApi = new ParallelNightGameService(repository, rules, actions);
        final WinConditionService wins = new WinConditionService();
        final DayPhaseService day = new DayPhaseService(new DayVotingService(), wins);
        final List<Role> roles;
        final Room room;

        Fixture() {
            this(ROLES.toArray(Role[]::new));
        }

        Fixture(Role... roles) {
            this.roles = List.of(roles);
            var first = new Player(roles[0].name(), true);
            room = new Room("983645", new RoomSettings(roles.length, 60, GameMode.EXTENDED), first, clock);
            for (int i = 1; i < roles.length; i++) room.addPlayer(new Player(roles[i].name() + i, false));
            repository.save(room);
            start();
        }

        void start() {
            room.startGame(roles);
            room.getPlayers().forEach(player -> game().markPlayerReady(player.getId()));
        }

        GameState game() { return room.getGameState(); }
        ParallelNightState night() { return game().getParallelNightState(); }
        Player player(Role role) { return room.getPlayers().get(roles.indexOf(role)); }
        java.util.UUID id(Role role) { return player(role).getId(); }
        boolean shield() { return game().hasSerialKillerShield(id(SERIAL_KILLER)); }
        void finish() { clock.finish(room); }
        java.util.Optional<GameResult> winner() { return wins.checkWinner(game(), room.getPlayers(), null); }

        com.mafija.backend.dto.DayActionResponse dayState(Role role) {
            return new DayGameService(repository, day).getDayState(room.getCode(), player(role).getSessionToken());
        }

        com.mafija.backend.dto.PrivateRoleResponse privateRole(Role role) {
            return new GameService(repository, new RoleAssignmentService(), null)
                    .getSessionSnapshot(room.getCode(), player(role).getSessionToken()).privateRole();
        }

        void submit(Role actor, ParallelNightActionType action, Role target) {
            actions.submitAction(room, player(actor), action, id(target), game().getRound(), night().getMafiaVotingRound());
        }

        void reject(int status, Runnable work) {
            assertEquals(status, assertThrows(ResponseStatusException.class, work::run).getStatusCode().value());
        }

        void eliminated(Role... expected) {
            var ids = java.util.Arrays.stream(expected).map(this::id).toList();
            var result = game().getNightResult().eliminatedPlayerIds();
            assertEquals(ids.size(), result.size());
            assertEquals(Set.copyOf(ids), Set.copyOf(result));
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
