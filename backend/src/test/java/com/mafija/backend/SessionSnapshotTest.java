package com.mafija.backend;

import com.mafija.backend.support.ParallelNightFixture;
import com.mafija.backend.model.*;
import com.mafija.backend.repository.RoomRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
class SessionSnapshotTest {

    private final ParallelNightFixture nightFixture = new ParallelNightFixture();

    private static final String CODE = "908242";
    private static final String PATH = "/api/rooms/" + CODE + "/game/session";
    private static final List<Role> FIRST_ROLES =
            List.of(Role.MAFIOSO, Role.DETECTIVE, Role.CIVILIAN, Role.CIVILIAN);

    @Autowired
    private RoomRepository repository;

    @Autowired
    private WebApplicationContext context;

    private final Player host = new Player("Host", true);
    private final Player detective = new Player("Detective", false);
    private final Room room = new Room(CODE, new RoomSettings(6, 60, GameMode.CLASSIC), host, nightFixture);
    private MockMvc mvc;

    @BeforeEach
    void prepareRoom() {
        room.addPlayer(detective);
        room.addPlayer(new Player("Third", false));
        room.addPlayer(new Player("Fourth", false));
        assertTrue(repository.save(room));
        mvc = MockMvcBuilders.webAppContextSetup(context).build();
    }

    @AfterEach
    void removeRoom() {
        repository.deleteByCode(CODE);
    }

    @Test
    void snapshotAuthenticatesEvenInLobbyAndDoesNotReturnCredentials() throws Exception {
        snapshot(detective)
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.room.status").value("WAITING"))
                .andExpect(jsonPath("$.playerId").value(detective.getId().toString()))
                .andExpect(jsonPath("$.game").doesNotExist())
                .andExpect(jsonPath("$.privateRole").doesNotExist())
                .andExpect(jsonPath("$.sessionToken").doesNotExist());

        mvc.perform(get(PATH)).andExpect(status().isUnauthorized());
        mvc.perform(get(PATH).header("X-Session-Token", "invalid")).andExpect(status().isUnauthorized());

        repository.deleteByCode(CODE);
        snapshot(detective).andExpect(status().isNotFound());
    }

    @Test
    void privateRoleAtSameUrlIsScopedToSessionAndNeverCached() throws Exception {
        room.startGame(FIRST_ROLES);
        String path = "/api/rooms/" + CODE + "/game/my-role";
        mvc.perform(get(path).header("X-Session-Token", host.getSessionToken()))
                .andExpect(status().isOk()).andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.role").value("MAFIOSO"));
        mvc.perform(get(path).header("X-Session-Token", detective.getSessionToken()))
                .andExpect(status().isOk()).andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.role").value("DETECTIVE"))
                .andExpect(jsonPath("$.mafiaTeammateIds").isEmpty());
        mvc.perform(get(path)).andExpect(status().isUnauthorized());
        mvc.perform(get(path).header("X-Session-Token", "invalid")).andExpect(status().isUnauthorized());
    }

    @Test
    void returningPlayerKeepsIdentityRoleAndEliminatedStatus() throws Exception {
        room.startGame(FIRST_ROLES);
        GameState game = room.getGameState();
        room.getPlayers().forEach(player -> game.markPlayerReady(player.getId()));
        detective.setAlive(false);
        String gameId = game.getGameId().toString();

        snapshot(detective)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.playerId").value(detective.getId().toString()))
                .andExpect(jsonPath("$.room.players[1].nickname").value("Detective"))
                .andExpect(jsonPath("$.room.players[1].alive").value(false))
                .andExpect(jsonPath("$.room.gameId").value(gameId))
                .andExpect(jsonPath("$.game.gameId").value(gameId))
                .andExpect(jsonPath("$.game.phase").value("NIGHT"))
                .andExpect(jsonPath("$.game.serverTime").isNotEmpty())
                .andExpect(jsonPath("$.privateRole.gameId").value(gameId))
                .andExpect(jsonPath("$.privateRole.role").value("DETECTIVE"))
                .andExpect(jsonPath("$.privateRole.mafiaTeammateIds").isEmpty());
    }

    @Test
    void sameSessionGetsCurrentGameAndNewRoleAfterRematch() throws Exception {
        room.startGame(FIRST_ROLES);
        GameState previous = room.getGameState();
        room.getPlayers().forEach(player -> previous.markPlayerReady(player.getId()));
        nightFixture.finish(room);
        previous.finishGame(new GameResult(Winner.TOWN, 1, List.of(detective.getId())));
        room.resetGame();

        room.startGame(List.of(Role.DETECTIVE, Role.CIVILIAN, Role.MAFIOSO, Role.CIVILIAN));
        String gameId = room.getGameState().getGameId().toString();
        snapshot(detective)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.playerId").value(detective.getId().toString()))
                .andExpect(jsonPath("$.room.gameId").value(gameId))
                .andExpect(jsonPath("$.game.gameId").value(gameId))
                .andExpect(jsonPath("$.game.phase").value("ROLE_REVEAL"))
                .andExpect(jsonPath("$.game.roleRevealDeadline").isNotEmpty())
                .andExpect(jsonPath("$.privateRole.gameId").value(gameId))
                .andExpect(jsonPath("$.privateRole.role").value("CIVILIAN"));
    }

    private ResultActions snapshot(Player player) throws Exception {
        return mvc.perform(get(PATH).header("X-Session-Token", player.getSessionToken()));
    }
}
