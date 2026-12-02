package com.mafija.backend.model;

import com.mafija.backend.dto.CinemaSnapshot;
import com.mafija.backend.dto.FinalPlayerStatus;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static com.mafija.backend.model.ParallelNightActionType.*;
import static org.junit.jupiter.api.Assertions.*;

class CinemaProjectionTest {
    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    void firstAndSecondNightStartWithFreshPrivateDeadlines(boolean revealTimeout) {
        var fixture = new Fixture(GameMode.CUSTOM, false, Role.DETECTIVE);
        var game = fixture.room.getGameState();
        assertNull(game.getParallelNightState());
        if (revealTimeout) {
            fixture.advance(30);
            assertTrue(game.processRoleRevealTimeout());
        } else {
            fixture.enterNight();
        }
        var first = game.getParallelNightState();
        assertEquals(fixture.clock.instant().plusSeconds(15), first.getDeadline());
        assertEquals(fixture.clock.instant().plusSeconds(15), fixture.read().state().deadline());

        fixture.morning(new NightResult(1, List.of(), null), null);
        game.startDiscussion(60);
        fixture.advance(60);
        game.startVoting();
        game.completeVoting(new VoteResult(1, VoteOutcome.NO_VOTES, null, Map.of(), 0, 4, 0));
        fixture.advance(10);
        game.startNextNight();
        var second = game.getParallelNightState();
        assertEquals(2, second.getRound());
        assertEquals(fixture.clock.instant().plusSeconds(15), second.getDeadline());
        assertTrue(second.getDeadline().isAfter(first.getDeadline()));
        assertEquals(fixture.clock.instant().plusSeconds(15), fixture.read().state().deadline());
    }

    @ParameterizedTest
    @EnumSource(Role.class)
    void privateActivityDoesNotChangeProjectionForAnyRole(Role role) {
        var fixture = new Fixture(GameMode.EXTENDED, false, role);
        var game = fixture.room.getGameState();
        var before = fixture.read();
        game.markPlayerReady(fixture.host.getId());
        unchanged(before, fixture.read());
        fixture.enterNight();
        var night = game.getParallelNightState();
        before = fixture.read();
        var actor = fixture.host.getId();
        var target = fixture.second.getId();
        if (role == Role.JOURNALIST) {
            night.submitComparison(actor, new ParallelNightState.TargetPair(target, fixture.third.getId()), 1, 1);
        } else {
            var action = switch (role) {
                case MAFIOSO -> MAFIA_KILL;
                case SILENCER -> SILENCE;
                case CLEANER -> CLEAN;
                case FRAMER -> FRAME;
                case INFORMANT -> INFORM;
                case HYPNOTIST -> HYPNOTIZE;
                case DOCTOR -> HEAL;
                case DETECTIVE -> INVESTIGATE;
                case JAILOR -> JAIL;
                case SHERIFF -> SHERIFF_ATTACK;
                case SERIAL_KILLER -> SERIAL_ATTACK;
                case PRIEST -> REVIVE;
                case MIMIC -> MIMIC_TARGET;
                case BODYGUARD -> PROTECT;
                default -> SUSPICION;
            };
            night.submitAction(actor, action, target, 1, 1);
            unchanged(before, fixture.read());
            if (action.isOptional()) night.clearOptionalAction(actor, action, 1, 1);
        }
        unchanged(before, fixture.read());
    }

    @Test
    void twoRunoffsKeepNightAndPublicCountersUnchanged() {
        var f = new Fixture(GameMode.EXTENDED, false, Role.SILENCER);
        f.enterNight();
        var night = f.room.getGameState().getParallelNightState();
        var before = f.read();
        for (int round = 1; round <= 2; round++) {
            night.submitAction(f.host.getId(), MAFIA_KILL, f.third.getId(), 1, round);
            night.submitAction(f.second.getId(), MAFIA_KILL, f.fourth.getId(), 1, round);
            f.advance(60);
            night.resolveDeadline(Set.of(f.host.getId(), f.second.getId()), Set.of(f.third.getId(), f.fourth.getId()));
            assertTrue(night.isMafiaRunoff());
            assertEquals(night.getInitialDeadline(), f.read().state().deadline());
            assertNotEquals(night.getDeadline(), f.read().state().deadline());
            unchanged(before, f.read());
        }
    }

    @ParameterizedTest
    @EnumSource(GameMode.class)
    void traversesPublishedPhasesAndRematchWithoutChangingAuthorization(GameMode mode) {
        var f = new Fixture(mode, false, Role.DETECTIVE);
        assertEquals(mode, f.read().state().mode());
        var game = f.room.getGameState();
        var reveal = f.read();
        assertEquals(CinemaSnapshot.Phase.ROLE_REVEAL, reveal.state().phase());
        assertNotNull(reveal.state().deadline());
        f.enterNight();
        assertEquals(CinemaSnapshot.Phase.NIGHT, f.read().state().phase());
        f.morning(new NightResult(1, List.of(), f.second.getId()),
                new InvestigationResult(1, f.host.getId(), f.second.getId(), true));
        var morning = f.read();
        assertEquals(CinemaSnapshot.Phase.DAY_RESULTS, morning.state().phase());
        assertEquals(new CinemaSnapshot.Morning(List.of(), List.of()), morning.state().morning());
        game.getDayState().confirmResults(f.host.getId());
        unchanged(morning, f.read());
        game.startDiscussion(60);
        assertEquals(CinemaSnapshot.Phase.DISCUSSION, f.read().state().phase());
        f.advance(60);
        game.startVoting();
        var voting = f.read();
        assertEquals(CinemaSnapshot.Phase.VOTING, voting.state().phase());
        assertNull(voting.state().ballot());
        game.getDayState().submitVote(f.host.getId(), DayVote.forPlayer(f.second.getId()));
        unchanged(voting, f.read());
        game.completeVoting(new VoteResult(1, VoteOutcome.TIE, null, Map.of(f.second.getId(), 1), 0, 4, 1));
        assertEquals(VoteOutcome.TIE, f.read().state().ballot().outcome());
        f.advance(10);
        game.finishGame(new GameResult(Winner.DRAW, 1, List.of()));
        var finished = f.read();
        f.room.resetGame();
        var lobby = f.read();
        assertEquals(CinemaSnapshot.Phase.WAITING, lobby.state().phase());
        assertEquals(finished.cinemaGeneration(), lobby.cinemaGeneration());
        assertTrue(lobby.publicRevision() > finished.publicRevision());
        assertTrue(lobby.audioSequence() > finished.audioSequence());
        assertNull(lobby.state().gameId());
        assertNull(lobby.state().finalDossiers());
        assertEquals(4, finished.state().finalDossiers().size());
        assertEquals(RoomCinema.State.CONNECTED, f.room.cinema().readSession(f.credential, true));
    }

    @ParameterizedTest
    @EnumSource(Winner.class)
    void publishesWinnerAndFinalDossiersOnlyAtGameOver(Winner winner) {
        var f = new Fixture(GameMode.CLASSIC, false, Role.DETECTIVE);
        f.room.getGameState().finishAtDepartureBoundary(new GameResult(winner, 1, List.of()));
        var state = f.read().state();
        assertEquals(CinemaSnapshot.Phase.GAME_OVER, state.phase());
        assertEquals(winner, state.winner());
        assertNull(state.deadline());
        assertNull(state.morning());
        assertNull(state.ballot());
        assertEquals(4, state.finalDossiers().size());
    }

    @ParameterizedTest
    @EnumSource(Role.class)
    void publishesFinalRoleAndTeamForEveryRole(Role role) {
        var f = new Fixture(GameMode.EXTENDED, false, role);
        assertNull(f.read().state().finalDossiers());
        f.room.getGameState().finishAtDepartureBoundary(new GameResult(Winner.DRAW, 1, List.of()));
        assertEquals(new CinemaSnapshot.FinalDossier("Host", role, role.getTeam(), FinalPlayerStatus.SURVIVED),
                f.read().state().finalDossiers().getFirst());
    }

    @ParameterizedTest
    @EnumSource(VoteOutcome.class)
    void publishesOnlyAggregatedTotalsAfterEachBallotOutcome(VoteOutcome outcome) {
        var f = new Fixture(GameMode.CUSTOM, true, Role.DETECTIVE);
        var game = f.room.getGameState();
        f.enterNight();
        f.morning(new NightResult(1, List.of(), null), null);
        game.startDiscussion(60);
        f.advance(60);
        game.startVoting();
        boolean eliminated = outcome == VoteOutcome.ELIMINATED;
        if (eliminated) game.recordDeath(f.second, Set.of(LifeEvent.DeathCause.DAY_ELIMINATION));
        game.completeVoting(new VoteResult(1, outcome, eliminated ? f.second.getId() : null,
                Map.of(f.second.getId(), 1), 0, 4, 1));
        var ballot = f.read().state().ballot();
        assertEquals(outcome, ballot.outcome());
        assertEquals(List.of(new CinemaSnapshot.VoteTotal("Second", 1)), ballot.totals());
        assertEquals(0, ballot.skipVotes());
        assertEquals(eliminated ? new CinemaSnapshot.Elimination("Second", Role.MAFIOSO) : null, ballot.eliminated());
    }

    @Test
    void publishesMorningDeathsAndRevivalWithExistingRoleVisibilityOnly() {
        for (boolean reveal : List.of(false, true)) {
            var f = new Fixture(GameMode.CUSTOM, reveal, Role.MIMIC);
            f.enterNight();
            var game = f.room.getGameState();
            var night = game.getParallelNightState();
            night.submitAction(f.host.getId(), MIMIC_TARGET, f.third.getId(), 1, 1);
            game.lockMimicTarget(f.room.getPlayers());
            var before = f.read();
            game.recordDeath(f.third, Set.of(LifeEvent.DeathCause.MAFIA_ATTACK));
            game.updateMimic(f.room.getPlayers(), Set.of(f.third.getId()));
            assertEquals(Role.BODYGUARD, game.getPlayerRole(f.host.getId()));
            unchanged(before, f.read());
            f.third.setAlive(false);
            f.morning(new NightResult(1, List.of(f.third.getId()), f.second.getId(), List.of(f.fourth.getId())), null);
            var morning = f.read().state().morning();
            assertEquals(List.of(new CinemaSnapshot.Elimination("Third", reveal ? Role.BODYGUARD : null)),
                    morning.eliminated());
            assertEquals(List.of("Fourth"), morning.revived());
            assertNull(f.read().state().finalDossiers());
            game.finishGame(new GameResult(Winner.TOWN, 1, List.of()));
            var dossier = f.read().state().finalDossiers();
            assertEquals(new CinemaSnapshot.FinalDossier("Host", Role.BODYGUARD, Team.TOWN, FinalPlayerStatus.SURVIVED),
                    dossier.getFirst());
            assertEquals(FinalPlayerStatus.ELIMINATED, dossier.get(2).finalStatus());
        }
    }

    @Test
    void realRevivalIsPublishedWithoutIdentifyingThePriest() {
        var f = new Fixture(GameMode.EXTENDED, false, Role.PRIEST);
        var game = f.room.getGameState();
        f.enterNight();
        f.morning(new NightResult(1, List.of(), null), null);
        game.startDiscussion(60);
        f.advance(60);
        game.startVoting();
        game.recordDeath(f.fourth, Set.of(LifeEvent.DeathCause.DAY_ELIMINATION));
        f.fourth.setAlive(false);
        game.completeVoting(new VoteResult(1, VoteOutcome.ELIMINATED, f.fourth.getId(), Map.of(), 0, 4, 0));
        f.advance(10);
        game.startNextNight();
        synchronized (f.room) {
            assertTrue(game.revive(f.host.getId(), f.fourth));
            f.morning(new NightResult(2, List.of(), null, List.of(f.fourth.getId())), null);
        }
        var snapshot = f.read();
        assertEquals(new CinemaSnapshot.Morning(List.of(), List.of("Fourth")), snapshot.state().morning());
        assertTrue(snapshot.state().roster().getLast().alive());
    }

    @Test
    void hostDepartureChangesPublicRosterButDoesNotBecomeAnEliminationOrAudioEvent() {
        var f = new Fixture(GameMode.CLASSIC, false, Role.CIVILIAN);
        f.enterNight();
        var before = f.read();
        assertTrue(f.room.requestDeparture(f.host));
        var transferring = f.read();
        assertEquals(before.cinemaGeneration(), transferring.cinemaGeneration());
        assertEquals(before.audioSequence(), transferring.audioSequence());
        assertTrue(transferring.publicRevision() > before.publicRevision());
        assertEquals(RoomCinema.State.CONNECTED, f.room.cinema().readSession(f.credential, true));
        f.room.finalizeDepartures();
        f.morning(new NightResult(1, List.of(), null), null);
        var after = f.read();
        assertTrue(after.state().roster().getFirst().departed());
        assertEquals(List.of(), after.state().morning().eliminated());
        assertNull(after.state().finalDossiers());
        f.room.getGameState().finishGame(new GameResult(Winner.DRAW, 1, List.of()));
        assertEquals(FinalPlayerStatus.DEPARTED, f.read().state().finalDossiers().getFirst().finalStatus());
    }

    private static void unchanged(CinemaSnapshot before, CinemaSnapshot after) {
        assertEquals(before.state(), after.state());
        assertEquals(before.publicRevision(), after.publicRevision());
        assertEquals(before.audioSequence(), after.audioSequence());
    }

    private static final class Fixture {
        final TestClock clock = new TestClock();
        final Player host = new Player("Host", true);
        final Player second = new Player("Second", false);
        final Player third = new Player("Third", false);
        final Player fourth = new Player("Fourth", false);
        final Room room;
        final String credential;

        Fixture(GameMode mode, boolean reveal, Role role) {
            var defaults = CustomRules.defaults();
            var rules = mode == GameMode.CUSTOM
                    ? new CustomRules(1, defaults.roleStatuses(), 15, 15, reveal, true, true) : null;
            room = new Room("123456", new RoomSettings(4, 60, mode, rules), host, clock);
            List.of(second, third, fourth).forEach(room::addPlayer);
            var cinema = room.cinema();
            cinema.command(RoomCinema.Action.ENABLE, null);
            credential = cinema.beginPairing(cinema.command(RoomCinema.Action.ISSUE, null).code());
            cinema.command(RoomCinema.Action.APPROVE, cinema.status().attemptId());
            assertEquals(CinemaSnapshot.Phase.WAITING, read().state().phase());
            room.startGame(List.of(role, Role.MAFIOSO, Role.BODYGUARD, Role.CIVILIAN), null);
        }

        CinemaSnapshot read() {
            synchronized (room) { return room.cinema().snapshot(); }
        }

        void enterNight() {
            room.getPlayers().forEach(player -> room.getGameState().markPlayerReady(player.getId()));
        }

        void morning(NightResult result, InvestigationResult investigation) {
            advance(60);
            var game = room.getGameState();
            game.getParallelNightState().resolveDeadline(Set.of(), Set.of());
            game.completeParallelNight(result, investigation);
        }

        void advance(long seconds) { clock.now = clock.now.plus(Duration.ofSeconds(seconds)); }
    }

    private static final class TestClock extends Clock {
        private Instant now = Instant.parse("2026-12-01T00:00:00Z");
        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return Clock.fixed(now, zone); }
        @Override public Instant instant() { return now; }
    }
}
