package com.mafija.backend;

import com.mafija.backend.model.*;
import com.mafija.backend.repository.RoomRepository;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
class GameSessionProtectionTest {

    @Autowired
    private RoomRepository rooms;

    @Autowired
    private WebApplicationContext context;

    private enum Action {
        READY("/ready"),
        NIGHT("/night/action"),
        CONFIRM("/day/confirm"),
        VOTE("/day/vote");

        private final String path;

        Action(String path) {
            this.path = path;
        }
    }

    @ParameterizedTest
    @EnumSource(Action.class)
    void rejectsPreviousGameAtTheSamePhaseAndRound(Action action) throws Exception {
        Player host = new Player("Host", true);
        Player target = new Player("Target", false);
        List<Player> players = List.of(host, target, new Player("Third", false), new Player("Fourth", false));
        List<Role> roles = List.of(Role.MAFIOSO, Role.CIVILIAN, Role.CIVILIAN, Role.DETECTIVE);
        Room room = new Room("907531", new RoomSettings(6, 60, GameMode.CLASSIC), host);
        players.stream().skip(1).forEach(room::addPlayer);
        assertTrue(rooms.save(room));

        try {
            room.startGame(roles);
            GameState previous = room.getGameState();
            advanceTo(previous, players, action);
            var expectedPhase = previous.getPhase();
            var expectedRound = previous.getRound();

            if (previous.getPhase() == GamePhase.ROLE_REVEAL) {
                players.forEach(player -> previous.markPlayerReady(player.getId()));
            }
            if (previous.getPhase() == GamePhase.NIGHT) {
                completeNight(previous);
            }
            if (previous.getPhase() == GamePhase.VOTING) {
                previous.completeVoting(new VoteResult(
                        expectedRound, VoteOutcome.ELIMINATED, target.getId(), Map.of(), 0, players.size(), 0
                ));
            }
            previous.finishGame(new GameResult(Winner.MAFIA, expectedRound, List.of(host.getId())));
            assertTrue(room.markGameFinished());

            MockMvc mvc = MockMvcBuilders.webAppContextSetup(context).build();
            String gamePath = "/api/rooms/" + room.getCode() + "/game";
            String token = host.getSessionToken();
            send(mvc, gamePath + "/reset", token, "{\"gameId\":\"" + previous.getGameId() + "\"}", 200);
            room.startGame(roles);

            GameState current = room.getGameState();
            advanceTo(current, players, action);
            assertEquals(expectedPhase, current.getPhase());
            assertEquals(expectedRound, current.getRound());
            assertNotEquals(previous.getGameId(), current.getGameId());

            String actionFields = switch (action) {
                case READY -> "";
                case NIGHT -> """
                        "actionType":"MAFIA_KILL","targetId":"%s","round":1,"mafiaVotingRound":1
                        """.formatted(target.getId()).strip();
                case CONFIRM -> "\"round\":1";
                case VOTE -> "\"round\":1,\"skip\":false,\"targetId\":\"" + target.getId() + "\"";
            };

            String path = gamePath + action.path;
            String suffix = actionFields.isEmpty() ? "" : "," + actionFields;

            send(mvc, path, token, "{" + actionFields + "}", 400);
            send(mvc, path, token, "{\"gameId\":\"invalid\"" + suffix + "}", 400);
            send(mvc, path, token, "{\"gameId\":\"" + previous.getGameId() + "\"" + suffix + "}", 409);
            assertUnchanged(current, host, action);
            send(mvc, path, token, "{\"gameId\":\"" + current.getGameId() + "\"" + suffix + "}", 200);
        } finally {
            rooms.deleteByCode(room.getCode());
        }
    }

    private void send(MockMvc mvc, String path, String token, String body, int statusCode) throws Exception {
        mvc.perform(post(path)
                        .header("X-Session-Token", token)
                        .contentType("application/json")
                        .content(body))
                .andExpect(status().is(statusCode));
    }

    private void advanceTo(GameState game, List<Player> players, Action action) {
        if (action == Action.READY) return;
        players.forEach(player -> game.markPlayerReady(player.getId()));
        if (action == Action.NIGHT) return;

        completeNight(game);
        if (action == Action.CONFIRM) return;

        game.startDiscussion(60);
        var alive = Set.of(players.get(0).getId(), players.get(1).getId(),
                players.get(2).getId(), players.get(3).getId());
        alive.forEach(id -> game.getDayState().setDiscussionSkipVote(id, true));
        game.startVotingAfterDiscussionSkip(alive);
    }

    private void completeNight(GameState game) {
        ParallelNightState night = game.getParallelNightState();
        ReflectionTestUtils.setField(night, "deadline", Instant.EPOCH);
        assertTrue(night.resolveDeadline(Set.of(), Set.of()));
        game.completeParallelNight(new NightResult(game.getRound(), List.of(), null), null);
    }

    private void assertUnchanged(GameState game, Player actor, Action action) {
        switch (action) {
            case READY -> assertEquals(0, game.getReadyPlayerCount());
            case NIGHT -> assertNull(game.getParallelNightState().getSelectedTarget(
                    actor.getId(), ParallelNightActionType.MAFIA_KILL));
            case CONFIRM -> assertEquals(0, game.getDayState().getConfirmedPlayerCount());
            case VOTE -> assertNull(game.getDayState().getVotes().get(actor.getId()));
        }
    }
}
