package com.mafija.backend.service;

import com.mafija.backend.dto.ParallelNightActionRequest;
import com.mafija.backend.dto.RoomResponse;
import com.mafija.backend.model.*;
import com.mafija.backend.repository.RoomRepository;
import com.mafija.backend.support.ParallelNightFixture;
import com.mafija.backend.websocket.RoomWebSocketHandler;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.mockito.ArgumentCaptor;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import tools.jackson.databind.ObjectMapper;

import java.net.URI;
import java.util.List;
import java.util.UUID;

import static com.mafija.backend.model.ParallelNightActionType.*;
import static com.mafija.backend.model.Role.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ExecutionerRoleTest {

    @Test
    void randomTargetIsTownAndRoleHasNoNightActions() {
        var f = new Fixture();
        assertEquals(Team.NEUTRAL, EXECUTIONER.getTeam());
        assertTrue(f.rules.getAvailableActions(EXECUTIONER).isEmpty());
        for (int i = 0; i < 30; i++) {
            var game = new GameState(f.players(), Fixture.ROLES, f.clock);
            var target = game.getExecutionerTarget(f.owner().getId());
            assertNotNull(target);
            assertEquals(Team.TOWN, game.getPlayerRole(target).getTeam());
            assertNotEquals(f.owner().getId(), target);
        }
        for (GameMode mode : GameMode.values()) {
            for (int count = 4; count <= 20; count++) {
                assertFalse(new RoleAssignmentService().generateRoles(count, mode).contains(EXECUTIONER));
            }
        }
    }

    @Test
    void invalidFixedTargetOrRosterWithoutTownIsRejected() {
        var f = new Fixture();
        for (UUID target : List.of(f.owner().getId(), f.player(MAFIOSO).getId(), UUID.randomUUID())) {
            assertThrows(IllegalArgumentException.class, () ->
                    new GameState(f.players(), Fixture.ROLES, f.clock, target));
        }
        assertThrows(IllegalArgumentException.class, () -> new GameState(f.players(),
                List.of(EXECUTIONER, MAFIOSO, SERIAL_KILLER, MAFIOSO), f.clock));
    }

    @Test
    void onlyOwnerReceivesTargetIdentityAndReconnectRestoresIt() {
        var f = new Fixture();
        var mapper = new ObjectMapper();
        for (int fetch = 0; fetch < 2; fetch++) {
            var own = mapper.valueToTree(f.snapshot(EXECUTIONER));
            assertEquals(f.target().getId().toString(), own.get("privateRole").get("executionerTargetId").asText());
            assertTrue(own.findValues("executionerTargetRole").isEmpty());
            assertTrue(own.get("room").findValues("role").isEmpty());
        }
        for (Role role : List.of(MAFIOSO, CIVILIAN, DOCTOR)) {
            assertTrue(mapper.valueToTree(f.snapshot(role)).findValues("executionerTargetId").isEmpty());
        }
        assertTrue(mapper.valueToTree(RoomResponse.from(f.room)).findValues("executionerTargetId").isEmpty());
        assertFalse(f.nightApi.getNightAction(f.room.getCode(), f.owner().getSessionToken()).canAct());
        assertNull(f.dayService.getDayState(f.room.getCode(), f.owner().getSessionToken()).executionerBecameJester());
    }

    @Test
    void websocketUpdatesCarryNeitherPrivateGoalNorTransformation() throws Exception {
        var f = new Fixture();
        var handler = new RoomWebSocketHandler();
        var socket = mock(WebSocketSession.class);
        when(socket.getId()).thenReturn("executioner-test");
        when(socket.getUri()).thenReturn(URI.create("ws://localhost/ws?code=" + f.room.getCode()));
        when(socket.isOpen()).thenReturn(true);
        handler.afterConnectionEstablished(socket);

        f.act(MAFIOSO, MAFIA_KILL, CIVILIAN);
        f.finishNight();
        handler.notifyRoomUpdated(f.room.getCode());

        var messages = ArgumentCaptor.forClass(TextMessage.class);
        verify(socket, times(2)).sendMessage(messages.capture());
        assertTrue(messages.getAllValues().stream().allMatch(message -> message.getPayload().equals("ROOM_UPDATED")));
    }

    @Test
    void ordinaryTeamVictoryDoesNotIncludeAnExecutionerWhoHasNotWon() {
        var f = new Fixture();
        f.player(MAFIOSO).setAlive(false);
        var result = new WinConditionService().checkWinner(f.game(), f.players(), null).orElseThrow();
        assertEquals(Winner.TOWN, result.winner());
        assertFalse(result.winnerPlayerIds().contains(f.owner().getId()));
    }

    @Test
    void anotherPlayersVoteWinsForLivingExecutionerBeforeMafiaParity() {
        var f = new Fixture();
        f.finishNight();
        f.startVote();
        f.vote(MAFIOSO, CIVILIAN);
        f.resolveVote();

        assertEquals(GamePhase.VOTE_RESULTS, f.game().getPhase());
        assertNull(f.game().getGameResult());
        f.finishVoteResults();
        assertEquals(Winner.EXECUTIONER, f.game().getGameResult().winner());
        assertEquals(List.of(f.owner().getId()), f.game().getGameResult().winnerPlayerIds());
    }

    @ParameterizedTest
    @EnumSource(value = VoteOutcome.class, names = {"TIE", "SKIPPED", "NO_VOTES"})
    void noActualEliminationDoesNotTriggerSpecialVictory(VoteOutcome expected) {
        var f = new Fixture();
        f.finishNight();
        f.startVote();
        switch (expected) {
            case TIE -> {
                f.vote(MAFIOSO, CIVILIAN);
                f.vote(DOCTOR, MAFIOSO);
            }
            case SKIPPED -> f.day.submitVote(f.room, f.player(MAFIOSO), 1, DayVote.skipVote());
            default -> { }
        }
        f.resolveVote();

        assertEquals(expected, f.game().getDayState().getVoteResult().outcome());
        f.finishVoteResults();
        assertNull(f.game().getGameResult());
        assertEquals(f.target().getId(), f.game().getExecutionerTarget(f.owner().getId()));
    }

    @Test
    void jesterHasPriorityWhenBothSpecialWinsArePossible() {
        var target = new Player("Target", false);
        target.setAlive(false);
        var executioner = new Player("Executioner", false);
        var game = mock(GameState.class);
        when(game.getRound()).thenReturn(1);
        when(game.getPlayerRole(target.getId())).thenReturn(CIVILIAN);
        when(game.getLastDeath(target.getId())).thenReturn(new com.mafija.backend.model.LifeEvent(
                target.getId(), 1, GamePhase.VOTING, JESTER, false,
                java.util.Set.of(com.mafija.backend.model.LifeEvent.DeathCause.DAY_ELIMINATION)));
        when(game.getExecutionerTarget(executioner.getId())).thenReturn(target.getId());
        var result = new WinConditionService().checkWinner(game, List.of(executioner, target), target.getId());
        assertEquals(Winner.JESTER, result.orElseThrow().winner());
        assertEquals(List.of(target.getId()), result.orElseThrow().winnerPlayerIds());
    }

    @Test
    void nightTargetDeathChangesRoleAndPrivateNoticeThenJesterCanWin() {
        var f = new Fixture();
        f.act(MAFIOSO, MAFIA_KILL, CIVILIAN);
        assertNull(f.dayService.getDayState(f.room.getCode(), f.owner().getSessionToken()).executionerBecameJester());
        f.finishNight();

        assertEquals(GamePhase.DAY_RESULTS, f.game().getPhase());
        assertNull(f.game().getGameResult());
        for (int fetch = 0; fetch < 2; fetch++) {
            assertEquals(JESTER, f.snapshot(EXECUTIONER).privateRole().role());
            assertNull(f.snapshot(EXECUTIONER).privateRole().executionerTargetId());
            assertEquals(Boolean.TRUE, f.dayService.getDayState(f.room.getCode(), f.owner().getSessionToken())
                    .executionerBecameJester());
        }
        assertNull(f.dayService.getDayState(f.room.getCode(), f.player(DOCTOR).getSessionToken())
                .executionerBecameJester());
        var publicResult = new NightGameService(f.repository).getNightResult(f.room.getCode(), f.owner().getSessionToken());
        assertTrue(new ObjectMapper().valueToTree(publicResult).findValues("executionerBecameJester").isEmpty());

        f.startVote();
        assertNull(f.dayService.getDayState(f.room.getCode(), f.owner().getSessionToken()).executionerBecameJester());
        f.vote(MAFIOSO, EXECUTIONER);
        f.resolveVote();
        f.finishVoteResults();
        assertEquals(Winner.JESTER, f.game().getGameResult().winner());
        var finished = f.dayService.getGameResult(f.room.getCode(), f.player(MAFIOSO).getSessionToken());
        assertEquals(f.players().size(), finished.playerRoles().size());
        var owner = finished.playerRoles().stream().filter(row -> row.id().equals(f.owner().getId()))
                .findFirst().orElseThrow();
        assertEquals(EXECUTIONER, owner.initialRole());
        assertEquals(JESTER, owner.finalRole());
        assertTrue(new ObjectMapper().valueToTree(finished).findValues("executionerTargetId").isEmpty());
    }

    @Test
    void deadExecutionerPermanentlyLosesTargetAndCannotWinOnLaterVote() {
        var f = new Fixture();
        f.act(MAFIOSO, MAFIA_KILL, EXECUTIONER);
        f.finishNight();
        assertNull(f.snapshot(EXECUTIONER).privateRole().executionerTargetId());
        f.startVote();
        f.vote(MAFIOSO, CIVILIAN);
        f.resolveVote();
        f.finishVoteResults();
        assertEquals(Winner.MAFIA, f.game().getGameResult().winner());

        // A future resurrection cannot restore the cleared objective.
        f.owner().setAlive(true);
        assertNull(f.game().getExecutionerTarget(f.owner().getId()));
    }

    @Test
    void simultaneousDeathsDoNotTransformExecutioner() {
        var f = new Fixture(MAFIOSO, EXECUTIONER, SHERIFF, CIVILIAN);
        f.startWithTarget(SHERIFF);
        f.act(MAFIOSO, MAFIA_KILL, EXECUTIONER);
        f.act(SHERIFF, SHERIFF_ATTACK, CIVILIAN);
        f.finishNight();

        assertFalse(f.owner().isAlive());
        assertFalse(f.player(SHERIFF).isAlive());
        assertEquals(EXECUTIONER, f.snapshot(EXECUTIONER).privateRole().role());
        assertNull(f.snapshot(EXECUTIONER).privateRole().executionerTargetId());
        assertNull(f.dayService.getDayState(f.room.getCode(), f.owner().getSessionToken()).executionerBecameJester());
    }

    @Test
    void hypnosisDoesNotBlockPassiveTransformation() {
        var f = new Fixture(HYPNOTIST, EXECUTIONER, CIVILIAN, DOCTOR);
        f.act(HYPNOTIST, HYPNOTIZE, EXECUTIONER);
        f.act(HYPNOTIST, MAFIA_KILL, CIVILIAN);
        f.finishNight();
        assertTrue(f.game().getParallelNightState().isBlocked(f.owner().getId()));
        assertEquals(JESTER, f.snapshot(EXECUTIONER).privateRole().role());
        assertNull(f.dayService.getDayState(f.room.getCode(), f.owner().getSessionToken()).nightAbilityBlocked());
    }

    @Test
    void jailDoesNotBlockPassiveObjectiveAtNightOrDaytimeWin() {
        var f = new Fixture(MAFIOSO, EXECUTIONER, CIVILIAN, JAILOR);
        f.act(JAILOR, JAIL, EXECUTIONER);
        f.finishNight();
        assertTrue(f.game().getParallelNightState().isBlocked(f.owner().getId()));
        f.startVote();
        f.vote(MAFIOSO, CIVILIAN);
        f.resolveVote();
        f.finishVoteResults();
        assertEquals(Winner.EXECUTIONER, f.game().getGameResult().winner());
    }

    @Test
    void rematchReplacesTargetAndRejectsPreviousGameRequests() {
        var f = new Fixture();
        UUID firstGame = f.game().getGameId();
        f.act(MAFIOSO, MAFIA_KILL, CIVILIAN);
        f.finishNight();
        f.game().finishGame(new GameResult(Winner.TOWN, 1, List.of(f.player(DOCTOR).getId())));
        assertTrue(f.room.markGameFinished());
        f.room.resetGame();
        f.startWithTarget(DOCTOR);
        assertNotEquals(firstGame, f.game().getGameId());
        assertEquals(f.player(DOCTOR).getId(), f.snapshot(EXECUTIONER).privateRole().executionerTargetId());
        assertNull(f.dayService.getDayState(f.room.getCode(), f.owner().getSessionToken()).executionerBecameJester());
        var stale = new ParallelNightActionRequest(firstGame, MAFIA_KILL, f.player(DOCTOR).getId(), 1, 1);
        assertEquals(409, assertThrows(ResponseStatusException.class, () ->
                f.nightApi.submitNightAction(f.room.getCode(), f.player(MAFIOSO).getSessionToken(), stale))
                .getStatusCode().value());
    }

    private static class Fixture {
        static final List<Role> ROLES = List.of(MAFIOSO, EXECUTIONER, CIVILIAN, DOCTOR);
        final List<Role> roles;
        final ParallelNightFixture clock = new ParallelNightFixture();
        final RoomRepository repository = new RoomRepository();
        final ParallelNightRulesService rules = new ParallelNightRulesService();
        final ParallelNightActionService actions = new ParallelNightActionService(rules);
        final ParallelNightGameService nightApi = new ParallelNightGameService(repository, rules, actions);
        final DayPhaseService day = new DayPhaseService(new DayVotingService(), new WinConditionService());
        final DayGameService dayService = new DayGameService(repository, day);
        final Room room;

        Fixture(Role... roles) {
            this.roles = roles.length == 0 ? ROLES : List.of(roles);
            room = new Room("846592", new RoomSettings(4, 60, GameMode.CLASSIC), new Player(this.roles.getFirst().name(), true), clock);
            this.roles.stream().skip(1).forEach(role -> room.addPlayer(new Player(role.name(), false)));
            repository.save(room);
            if (!this.roles.contains(SHERIFF)) {
                startWithTarget(CIVILIAN);
            }
        }

        List<Player> players() { return room.getPlayers(); }
        Player player(Role role) { return players().get(roles.indexOf(role)); }
        Player owner() { return player(EXECUTIONER); }
        Player target() { return player(CIVILIAN); }
        GameState game() { return room.getGameState(); }

        com.mafija.backend.dto.SessionSnapshotResponse snapshot(Role role) {
            return new GameService(repository, new RoleAssignmentService(), null)
                    .getSessionSnapshot(room.getCode(), player(role).getSessionToken());
        }

        void startWithTarget(Role target) {
            room.startGame(roles, player(target).getId());
            reveal();
        }
        void reveal() { players().forEach(player -> game().markPlayerReady(player.getId())); }
        void finishNight() { clock.finish(room); }
        void act(Role actor, ParallelNightActionType action, Role target) {
            actions.submitAction(room, player(actor), action, player(target).getId(), 1, 1);
        }
        void startVote() {
            game().startDiscussion(60);
            clock.advanceTo(game().getDayState().getDeadline());
            game().startVoting();
        }
        void vote(Role voter, Role target) {
            day.submitVote(room, player(voter), 1, DayVote.forPlayer(player(target).getId()));
        }
        void resolveVote() {
            clock.advanceTo(game().getDayState().getDeadline());
            assertTrue(day.processDay(room));
        }
        void finishVoteResults() {
            clock.advanceTo(game().getDayState().getDeadline());
            assertTrue(day.processDay(room));
        }
    }
}
