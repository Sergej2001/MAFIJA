package com.mafija.backend.service;

import com.mafija.backend.dto.ParallelNightActionRequest;
import com.mafija.backend.dto.RoomResponse;
import com.mafija.backend.model.*;
import com.mafija.backend.repository.RoomRepository;
import com.mafija.backend.support.ParallelNightFixture;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

import static com.mafija.backend.model.ParallelNightActionType.*;
import static com.mafija.backend.model.Role.*;
import static org.junit.jupiter.api.Assertions.*;

class ResurrectionAndMimicTest {

    @Test
    void teamAndAutomaticDistributionRemainValid() {
        assertEquals(Team.TOWN, PRIEST.getTeam());
        assertEquals(Team.NEUTRAL, MIMIC.getTeam());
        var assignment = new RoleAssignmentService();
        for (GameMode mode : GameMode.values()) {
            for (int count = 4; count <= 20; count++) {
                var roles = assignment.generateRoles(count, mode);
                assertFalse(roles.contains(PRIEST));
                assertFalse(roles.contains(MIMIC));
            }
        }
    }

    @Test
    void priestCannotTargetLivingPlayersOrSameNightCasualtiesThenCanSkipAndRevive() {
        var f = new Fixture(PRIEST, MAFIOSO, DOCTOR, CIVILIAN);
        f.reject(400, () -> f.act(PRIEST, REVIVE, PRIEST));
        f.reject(400, () -> f.act(PRIEST, REVIVE, DOCTOR));
        f.act(MAFIOSO, MAFIA_KILL, DOCTOR);
        f.finish();
        assertFalse(f.player(DOCTOR).isAlive());
        assertTrue(f.game().hasRevival(f.id(PRIEST)));
        assertTrue(f.game().getNightResult().revivedPlayerIds().isEmpty());

        f.next();
        f.act(PRIEST, REVIVE, DOCTOR);
        f.actions.submitAction(f.room, f.player(PRIEST), REVIVE, null, 2, 1);
        f.finish();
        assertFalse(f.player(DOCTOR).isAlive());
        assertTrue(f.game().hasRevival(f.id(PRIEST)));

        f.next();
        f.act(PRIEST, REVIVE, DOCTOR);
        f.finish();
        assertTrue(f.player(DOCTOR).isAlive());
        assertFalse(f.game().hasRevival(f.id(PRIEST)));
        assertEquals(List.of(f.id(DOCTOR)), f.game().getNightResult().revivedPlayerIds());
        assertEquals(2, f.game().getLifeEvents().size());
        assertTrue(f.game().getLifeEvents().getLast().revived());
        assertEquals(DOCTOR, f.game().getLifeEvents().getLast().role());
        f.discussion();
        var day = f.dayService.getDayState(f.room.getCode(), f.player(DOCTOR).getSessionToken());
        assertTrue(day.alive());
        assertTrue(day.canVoteToSkipDiscussion());
        f.clock.advanceTo(f.game().getDayState().getDeadline());
        f.game().startVoting();
        assertTrue(f.dayService.getDayState(f.room.getCode(), f.player(DOCTOR).getSessionToken()).canVote());

        f.completeEmptyVote();
        assertTrue(f.nightApi.getNightAction(f.room.getCode(), f.player(PRIEST).getSessionToken()).actions().isEmpty());
        f.act(MAFIOSO, MAFIA_KILL, DOCTOR);
        f.finish();
        assertFalse(f.player(DOCTOR).isAlive());
        assertEquals(3, f.game().getLifeEvents().size());
        assertEquals(4, f.game().getLifeEvents().getLast().round());
    }

    @Test
    void blockedRevivalCanBeRetriedAndANewlyDeadPriestStillRevives() {
        var f = new Fixture(PRIEST, HYPNOTIST, DOCTOR, CIVILIAN);
        f.act(HYPNOTIST, MAFIA_KILL, DOCTOR);
        f.finish();
        f.next();
        f.act(PRIEST, REVIVE, DOCTOR);
        f.act(HYPNOTIST, HYPNOTIZE, PRIEST);
        f.finish();
        assertTrue(f.game().hasRevival(f.id(PRIEST)));
        assertFalse(f.player(DOCTOR).isAlive());

        f.next();
        f.act(PRIEST, REVIVE, DOCTOR);
        f.act(HYPNOTIST, MAFIA_KILL, PRIEST);
        f.finish();
        assertFalse(f.player(PRIEST).isAlive());
        assertTrue(f.player(DOCTOR).isAlive());
        assertFalse(f.game().hasRevival(f.id(PRIEST)));
        assertTrue(f.privateRole(PRIEST).lifecycleNotice().revivedSomeone());
        assertTrue(f.privateRole(DOCTOR).lifecycleNotice().revived());
    }

    @Test
    void revivedExecutionerIsCivilAndDoesNotRegainObjective() {
        var f = new Fixture(PRIEST, MAFIOSO, EXECUTIONER, CIVILIAN);
        assertNotNull(f.privateRole(EXECUTIONER).executionerTargetId());
        f.act(MAFIOSO, MAFIA_KILL, EXECUTIONER);
        f.finish();
        f.next();
        f.act(PRIEST, REVIVE, EXECUTIONER);
        f.finish();
        assertEquals(CIVILIAN, f.privateRole(EXECUTIONER).role());
        assertNull(f.privateRole(EXECUTIONER).executionerTargetId());
    }

    @Test
    void revivedSerialKillerKeepsSpentShield() {
        var f = new Fixture(PRIEST, MAFIOSO, SERIAL_KILLER, CIVILIAN);
        for (int round = 1; round <= 2; round++) {
            f.act(MAFIOSO, MAFIA_KILL, SERIAL_KILLER);
            f.finish();
            f.next();
        }
        assertFalse(f.player(SERIAL_KILLER).isAlive());
        f.act(PRIEST, REVIVE, SERIAL_KILLER);
        f.finish();
        assertTrue(f.player(SERIAL_KILLER).isAlive());
        assertEquals(Boolean.FALSE, f.privateRole(SERIAL_KILLER).shieldAvailable());
    }

    @Test
    void mimicCannotChooseSelfAndItsChoiceSurvivesBlocking() {
        var f = new Fixture(MIMIC, HYPNOTIST, DOCTOR, CIVILIAN);
        f.reject(400, () -> f.act(MIMIC, MIMIC_TARGET, MIMIC));
        f.act(MIMIC, MIMIC_TARGET, DOCTOR);
        f.act(HYPNOTIST, HYPNOTIZE, MIMIC);
        f.finish();
        assertEquals(Team.NEUTRAL, f.privateRole(MIMIC).team());
        assertEquals(f.id(DOCTOR), f.privateRole(MIMIC).mimicTargetId());
        assertNull(f.dayService.getDayState(f.room.getCode(), f.player(MIMIC).getSessionToken()).nightAbilityBlocked());
        assertNull(f.privateRole(DOCTOR).mimicTargetId());

        f.next();
        f.reject(403, () -> f.act(MIMIC, MIMIC_TARGET, CIVILIAN));
        assertEquals(f.id(DOCTOR), f.privateRole(MIMIC).mimicTargetId());
    }

    @Test
    void absentMimicChoicePicksAnEligiblePlayerAndConnectionDoesNotTransformIt() {
        var f = new Fixture(MIMIC, MAFIOSO, DOCTOR, CIVILIAN);
        f.finish();
        assertTrue(Set.of(f.id(MAFIOSO), f.id(DOCTOR), f.id(CIVILIAN)).contains(f.privateRole(MIMIC).mimicTargetId()));
        assertEquals(MIMIC, f.privateRole(MIMIC).role());
        assertEquals(MIMIC, f.privateRole(MIMIC).role());
        assertNull(f.privateRole(MIMIC).lifecycleNotice());
    }

    @Test
    void runoffRestoresEachOwnersLockedAction() {
        var f = new Fixture(PRIEST, MAFIOSO, CLEANER, DOCTOR, BODYGUARD, CIVILIAN, DETECTIVE);
        f.act(MAFIOSO, MAFIA_KILL, DETECTIVE);
        f.finish();
        f.next();
        f.act(MAFIOSO, MAFIA_KILL, CIVILIAN);
        f.act(CLEANER, MAFIA_KILL, DOCTOR);
        f.act(CLEANER, CLEAN, MAFIOSO);
        f.act(DOCTOR, HEAL, DOCTOR);
        f.act(BODYGUARD, PROTECT, CIVILIAN);
        f.act(PRIEST, REVIVE, DETECTIVE);
        f.clock.advanceTo(f.game().getParallelNightState().getDeadline());
        f.actions.processDeadline(f.room);

        var actors = Map.of(PRIEST, REVIVE, BODYGUARD, PROTECT, DOCTOR, HEAL, CLEANER, CLEAN);
        var targets = Map.of(PRIEST, DETECTIVE, BODYGUARD, CIVILIAN, DOCTOR, DOCTOR, CLEANER, MAFIOSO);
        actors.forEach((actor, kind) -> {
            var state = f.nightApi.getNightAction(f.room.getCode(), f.player(actor).getSessionToken());
            assertEquals(2, state.mafiaVotingRound());
            var locked = state.actions().stream().filter(action -> action.actionType() != MAFIA_KILL).toList();
            assertEquals(1, locked.size());
            assertEquals(kind, locked.getFirst().actionType());
            assertEquals(f.id(targets.get(actor)), locked.getFirst().selectedTargetId());
            assertEquals(Boolean.TRUE, locked.getFirst().locked());
            f.reject(409, () -> f.actions.submitAction(f.room, f.player(actor), kind, f.id(targets.get(actor)), 2, 2));
        });
    }

    @Test
    void revivedPlayerCanDieAgainWithASeparateCauseRecord() {
        var f = new Fixture(PRIEST, MAFIOSO, DOCTOR, CIVILIAN, DETECTIVE);
        f.act(MAFIOSO, MAFIA_KILL, CIVILIAN);
        f.finish();
        f.next();
        f.act(PRIEST, REVIVE, CIVILIAN);
        f.finish();
        f.next();
        f.act(MAFIOSO, MAFIA_KILL, CIVILIAN);
        f.finish();
        var events = f.game().getLifeEvents().stream().filter(event -> event.playerId().equals(f.id(CIVILIAN))).toList();
        assertEquals(List.of(1, 2, 3), events.stream().map(LifeEvent::round).toList());
        var mafia = Set.of(LifeEvent.DeathCause.MAFIA_ATTACK);
        assertEquals(List.of(mafia, Set.of(), mafia), events.stream().map(LifeEvent::causes).toList());
    }

    @Test
    void mimicCannotReplaceLockedFirstNightTargetDuringRunoff() {
        var f = new Fixture(MIMIC, MAFIOSO, CLEANER, DOCTOR, CIVILIAN);
        f.act(MIMIC, MIMIC_TARGET, DOCTOR);
        f.act(MAFIOSO, MAFIA_KILL, DOCTOR);
        f.act(CLEANER, MAFIA_KILL, CIVILIAN);
        var night = f.game().getParallelNightState();
        f.clock.advanceTo(night.getDeadline());
        assertTrue(f.actions.processDeadline(f.room));

        assertEquals(2, night.getMafiaVotingRound());
        assertEquals(f.id(DOCTOR), f.privateRole(MIMIC).mimicTargetId());
        f.reject(409, () -> f.actions.submitAction(f.room, f.player(MIMIC), MIMIC_TARGET, f.id(CIVILIAN), 1, 2));
        f.finish();
        assertEquals(f.id(DOCTOR), f.privateRole(MIMIC).mimicTargetId());
    }

    @Test
    void mimicWithoutAnyEligibleTargetRemainsUntransformed() {
        var f = new Fixture(MIMIC, MAFIOSO, DOCTOR, CIVILIAN);
        for (Role role : List.of(MAFIOSO, DOCTOR, CIVILIAN)) {
            f.game().recordDeath(f.player(role), Set.of(LifeEvent.DeathCause.MAFIA_ATTACK));
            f.player(role).setAlive(false);
        }
        f.finish();
        assertEquals(MIMIC, f.privateRole(MIMIC).role());
        assertNull(f.privateRole(MIMIC).mimicTargetId());
    }

    @Test
    void mimicDayTransformationPreventsPrematureTownVictory() {
        var f = new Fixture(MIMIC, MAFIOSO, PRIEST, CIVILIAN);
        f.act(MIMIC, MIMIC_TARGET, MAFIOSO);
        f.finish();
        f.discussion();
        f.clock.advanceTo(f.game().getDayState().getDeadline());
        f.game().startVoting();
        f.day.submitVote(f.room, f.player(CIVILIAN), 1, DayVote.forPlayer(f.id(MAFIOSO)));
        f.clock.advanceTo(f.game().getDayState().getDeadline());
        assertTrue(f.day.processDay(f.room));
        var snapshot = f.privateRole(MIMIC);
        assertEquals(MAFIOSO, snapshot.role());
        assertEquals(Team.MAFIA, snapshot.team());
        assertNull(snapshot.mimicTargetId());
        assertTrue(snapshot.lifecycleNotice().transformed());
        assertEquals(GamePhase.VOTE_RESULTS, snapshot.lifecycleNotice().phase());
        assertTrue(new WinConditionService().checkWinner(f.game(), f.room.getPlayers(), f.id(MAFIOSO)).isEmpty());
    }

    @Test
    void deadMimicDoesNotTransformWhenTheTargetDiesSimultaneously() {
        var f = new Fixture(MIMIC, MAFIOSO, SHERIFF, CIVILIAN);
        f.act(MIMIC, MIMIC_TARGET, MAFIOSO);
        f.act(MAFIOSO, MAFIA_KILL, MIMIC);
        f.act(SHERIFF, SHERIFF_ATTACK, MAFIOSO);
        f.finish();
        assertFalse(f.player(MIMIC).isAlive());
        assertEquals(MIMIC, f.privateRole(MIMIC).role());
        assertNull(f.privateRole(MIMIC).lifecycleNotice());
    }

    @Test
    void mimicCanReviveOriginalPriestAsCivilAndCannotUseTheAbilityTwice() {
        var f = new Fixture(MIMIC, MAFIOSO, PRIEST, CIVILIAN);
        f.act(MIMIC, MIMIC_TARGET, PRIEST);
        f.act(MAFIOSO, MAFIA_KILL, PRIEST);
        f.finish();
        assertEquals(PRIEST, f.privateRole(MIMIC).role());
        assertEquals(Boolean.TRUE, f.privateRole(MIMIC).revivalAvailable());
        assertEquals(MIMIC, f.game().getInitialRole(f.id(MIMIC)));
        assertTrue(f.privateRole(MIMIC).lifecycleNotice().transformed());

        f.next();
        f.act(MIMIC, REVIVE, PRIEST);
        f.finish();
        assertEquals(CIVILIAN, f.privateRole(PRIEST).role());
        assertEquals(Boolean.FALSE, f.privateRole(MIMIC).revivalAvailable());
    }

    @Test
    void mimicInheritsPriestAbilityConsumedInTheSameNightAsThePriestDies() {
        var f = new Fixture(MIMIC, MAFIOSO, PRIEST, CIVILIAN, DOCTOR);
        f.act(MIMIC, MIMIC_TARGET, PRIEST);
        f.act(MAFIOSO, MAFIA_KILL, CIVILIAN);
        f.finish();
        f.next();
        f.act(PRIEST, REVIVE, CIVILIAN);
        f.act(MAFIOSO, MAFIA_KILL, PRIEST);
        f.finish();

        assertTrue(f.player(CIVILIAN).isAlive());
        assertEquals(PRIEST, f.privateRole(MIMIC).role());
        assertEquals(Boolean.FALSE, f.privateRole(MIMIC).revivalAvailable());
    }

    @Test
    void mimicInheritsSilencerPartnerAndConvertsIfThatPartnerIsDead() {
        for (boolean partnerDies : List.of(false, true)) {
            var f = new Fixture(MIMIC, MAFIOSO, SILENCER, SHERIFF);
            f.act(MIMIC, MIMIC_TARGET, SILENCER);
            f.act(SHERIFF, SHERIFF_ATTACK, SILENCER);
            if (partnerDies) {
                f.game().recordDeath(f.player(MAFIOSO), Set.of(LifeEvent.DeathCause.SHERIFF_ATTACK));
                f.player(MAFIOSO).setAlive(false);
            }
            f.finish();
            if (partnerDies) {
                assertEquals(MAFIOSO, f.privateRole(MIMIC).role());
                assertNull(f.privateRole(MIMIC).partnerId());
            } else {
                assertEquals(SILENCER, f.privateRole(MIMIC).role());
                assertEquals(f.id(MAFIOSO), f.privateRole(MIMIC).partnerId());
                assertTrue(f.privateRole(MIMIC).mafiaTeammateIds().contains(f.id(MAFIOSO)));
            }
        }
    }

    @Test
    void mimicInheritsRelationshipAtDeathEvenWhenOriginalRoleAlreadyChanged() {
        var f = new Fixture(MIMIC, MAFIOSO, SILENCER, SHERIFF, CIVILIAN);
        f.act(MIMIC, MIMIC_TARGET, SILENCER);
        f.act(SHERIFF, SHERIFF_ATTACK, MAFIOSO);
        f.finish();
        assertEquals(MAFIOSO, f.privateRole(SILENCER).role());
        f.next();
        f.act(SHERIFF, SHERIFF_ATTACK, SILENCER);
        f.finish();

        assertEquals(MAFIOSO, f.privateRole(MIMIC).role());
        assertNull(f.privateRole(MIMIC).partnerId());
        assertEquals(MAFIOSO, f.game().getLifeEvents().getLast().role());
    }

    @Test
    void revivedPartnerDoesNotUndoCompletedSilencerConversion() {
        var f = new Fixture(PRIEST, MAFIOSO, SILENCER, SHERIFF, CIVILIAN);
        f.act(SHERIFF, SHERIFF_ATTACK, MAFIOSO);
        f.finish();
        assertEquals(MAFIOSO, f.privateRole(SILENCER).role());
        f.next();
        f.act(PRIEST, REVIVE, MAFIOSO);
        f.act(SHERIFF, SHERIFF_ATTACK, SILENCER);
        f.finish();

        assertEquals(MAFIOSO, f.privateRole(SILENCER).role());
        assertTrue(new WinConditionService().checkWinner(f.game(), f.room.getPlayers(), null).isEmpty());
    }

    @Test
    void mimicInheritsJailorRestrictionAndCanUseOtherTargets() {
        var f = new Fixture(MIMIC, MAFIOSO, JAILOR, CIVILIAN);
        f.act(MIMIC, MIMIC_TARGET, JAILOR);
        f.act(JAILOR, JAIL, CIVILIAN);
        f.act(MAFIOSO, MAFIA_KILL, JAILOR);
        f.finish();
        f.next();
        assertEquals(JAILOR, f.privateRole(MIMIC).role());
        f.reject(400, () -> f.act(MIMIC, JAIL, CIVILIAN));
        f.act(MIMIC, JAIL, MAFIOSO);
    }

    @Test
    void detectiveReportsStayWithTheirOriginalOwnerAndDoNotTransfer() {
        var f = new Fixture(MIMIC, MAFIOSO, DETECTIVE, CIVILIAN, PRIEST);
        f.act(MIMIC, MIMIC_TARGET, DETECTIVE);
        f.act(DETECTIVE, INVESTIGATE, MAFIOSO);
        f.act(MAFIOSO, MAFIA_KILL, DETECTIVE);
        f.finish();
        assertEquals(DETECTIVE, f.privateRole(MIMIC).role());
        var nightService = new NightGameService(f.repository);
        assertTrue(nightService.getDetectiveReports(f.room.getCode(), f.player(MIMIC).getSessionToken()).reports().isEmpty());
        assertEquals(1, nightService.getDetectiveReports(f.room.getCode(), f.player(DETECTIVE).getSessionToken()).reports().size());
        f.next();
        f.act(PRIEST, REVIVE, DETECTIVE);
        f.finish();
        assertEquals(CIVILIAN, f.privateRole(DETECTIVE).role());
        assertTrue(f.privateRole(DETECTIVE).reportRoles().contains(DETECTIVE));
        assertEquals(1, nightService.getDetectiveReports(f.room.getCode(), f.player(DETECTIVE).getSessionToken()).reports().size());
    }

    @Test
    void untransformedMimicLosesAndNoticesDoNotLeakOrSurviveRematch() {
        var f = new Fixture(MIMIC, MAFIOSO, PRIEST, CIVILIAN);
        UUID previous = f.game().getGameId();
        f.act(MIMIC, MIMIC_TARGET, PRIEST);
        f.finish();
        f.player(MAFIOSO).setAlive(false);
        var winner = new WinConditionService().checkWinner(f.game(), f.room.getPlayers(), null).orElseThrow();
        assertEquals(Winner.TOWN, winner.winner());
        assertFalse(winner.winnerPlayerIds().contains(f.id(MIMIC)));
        var publicData = new ObjectMapper().valueToTree(RoomResponse.from(f.room));
        for (String field : List.of("lifeEvents", "mimicTargetId", "lifecycleNotice", "revivalAvailable")) {
            assertTrue(publicData.findValues(field).isEmpty());
        }
        f.game().finishGame(winner);
        assertTrue(f.room.markGameFinished());
        f.room.resetGame();
        f.start();
        assertNull(f.privateRole(MIMIC).mimicTargetId());
        assertNull(f.privateRole(MIMIC).lifecycleNotice());
        assertTrue(f.game().getLifeEvents().isEmpty());
        assertNotEquals(previous, f.game().getGameId());
        f.reject(409, () -> f.nightApi.submitNightAction(f.room.getCode(), f.player(MIMIC).getSessionToken(),
                new ParallelNightActionRequest(previous, MIMIC_TARGET, f.id(PRIEST), 1, 1)));
    }

    @Test
    void concurrentDeadlineAndResolutionRecordNoDuplicateLifeEvents() throws Exception {
        var f = new Fixture(MIMIC, MAFIOSO, DOCTOR, CIVILIAN);
        f.act(MIMIC, MIMIC_TARGET, DOCTOR);
        f.act(MAFIOSO, MAFIA_KILL, DOCTOR);
        f.clock.advanceTo(f.game().getParallelNightState().getDeadline());
        try (var threads = Executors.newFixedThreadPool(2)) {
            var calls = threads.invokeAll(List.<Callable<Boolean>>of(
                    () -> f.actions.processDeadline(f.room), () -> f.actions.processDeadline(f.room)));
            assertNotEquals(calls.get(0).get(), calls.get(1).get());
            var resolver = new ParallelNightResolutionService();
            calls = threads.invokeAll(List.<Callable<Boolean>>of(
                    () -> resolver.resolveNight(f.room), () -> resolver.resolveNight(f.room)));
            assertNotEquals(calls.get(0).get(), calls.get(1).get());
        }
        assertEquals(1, f.game().getLifeEvents().size());
        assertTrue(f.privateRole(MIMIC).lifecycleNotice().transformed());
    }

    private static class Fixture {
        final ParallelNightFixture clock = new ParallelNightFixture();
        final RoomRepository repository = new RoomRepository();
        final ParallelNightRulesService rules = new ParallelNightRulesService();
        final ParallelNightActionService actions = new ParallelNightActionService(rules);
        final ParallelNightGameService nightApi = new ParallelNightGameService(repository, rules, actions);
        final DayPhaseService day = new DayPhaseService(new DayVotingService(), new WinConditionService());
        final DayGameService dayService = new DayGameService(repository, day);
        final List<Role> roster;
        final Room room;

        Fixture(Role... roles) {
            roster = List.of(roles);
            room = new Room("657182", new RoomSettings(roles.length, 60, GameMode.EXTENDED),
                    new Player(roster.getFirst().name(), true), clock);
            roster.stream().skip(1).forEach(role -> room.addPlayer(new Player(role.name(), false)));
            repository.save(room);
            start();
        }
        void start() {
            room.startGame(roster);
            room.getPlayers().forEach(player -> game().markPlayerReady(player.getId()));
        }
        GameState game() { return room.getGameState(); }
        Player player(Role role) { return room.getPlayers().get(roster.indexOf(role)); }
        UUID id(Role role) { return player(role).getId(); }
        void act(Role actor, ParallelNightActionType action, Role target) {
            actions.submitAction(room, player(actor), action, id(target), game().getRound(), 1);
        }
        void finish() { clock.finish(room); }
        void reject(int status, Runnable action) {
            assertEquals(status, assertThrows(ResponseStatusException.class, action::run).getStatusCode().value());
        }
        com.mafija.backend.dto.PrivateRoleResponse privateRole(Role role) {
            return new GameService(repository, new RoleAssignmentService(), null)
                    .getSessionSnapshot(room.getCode(), player(role).getSessionToken()).privateRole();
        }
        void discussion() { game().startDiscussion(60); }
        void completeEmptyVote() {
            game().completeVoting(new VoteResult(game().getRound(), VoteOutcome.NO_VOTES, null,
                    Map.of(), 0, roster.size(), 0));
            clock.advanceTo(game().getDayState().getDeadline());
            game().startNextNight();
        }
        void next() {
            discussion();
            clock.advanceTo(game().getDayState().getDeadline());
            game().startVoting();
            completeEmptyVote();
        }
    }
}
