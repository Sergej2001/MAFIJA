package com.mafija.backend;

import com.mafija.backend.model.*;
import com.mafija.backend.repository.RoomRepository;
import com.mafija.backend.service.ParallelNightActionService;
import com.mafija.backend.service.ParallelNightRulesService;
import com.mafija.backend.support.ParallelNightFixture;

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

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
class NightResultsHttpTest {

    private static final String CODE = "917254";
    private static final String PATH = "/api/rooms/" + CODE + "/game/night";

    @Autowired
    private RoomRepository rooms;

    @Autowired
    private WebApplicationContext context;

    private final ParallelNightFixture clock = new ParallelNightFixture();
    private final Player mafia = new Player("Mafia", true);
    private final Player detective = new Player("Detective", false);
    private final Player civilian = new Player("Civilian", false);
    private final Player silencer = new Player("Silencer", false);
    private final Room room = new Room(CODE, new RoomSettings(8, 60, GameMode.EXTENDED), mafia, clock);
    private MockMvc mvc;

    @BeforeEach
    void prepare() {
        List.of(detective, civilian, silencer, new Player("Doctor", false), new Player("Guard", false),
                new Player("Second civilian", false), new Player("Third civilian", false)).forEach(room::addPlayer);
        assertTrue(rooms.save(room));
        room.startGame(List.of(Role.MAFIOSO, Role.DETECTIVE, Role.CIVILIAN, Role.SILENCER,
                Role.DOCTOR, Role.BODYGUARD, Role.CIVILIAN, Role.CIVILIAN));
        room.getPlayers().forEach(player -> room.getGameState().markPlayerReady(player.getId()));
        mvc = MockMvcBuilders.webAppContextSetup(context).build();
    }

    @AfterEach
    void removeRoom() {
        rooms.deleteByCode(CODE);
    }

    @Test
    void rejectsMissingAndInvalidSessionsForBothResults() throws Exception {
        for (String path : List.of("/result", "/investigation")) {
            mvc.perform(get(PATH + path)).andExpect(status().isUnauthorized());
            mvc.perform(get(PATH + path).header("X-Session-Token", "invalid"))
                    .andExpect(status().isUnauthorized());
        }
    }

    @Test
    void returnsConflictForMorningResultsBeforeResolution() throws Exception {
        read("/result", civilian).andExpect(status().isConflict());
    }

    @Test
    void returnsNotFoundForDetectiveWithoutInvestigation() throws Exception {
        clock.finish(room);
        read("/investigation", detective).andExpect(status().isNotFound());
    }

    @Test
    void exposesMorningResultsToRoomMembersIncludingEliminatedPlayers() throws Exception {
        playNight();
        read("/result", civilian)
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.gameId").value(room.getGameState().getGameId().toString()))
                .andExpect(jsonPath("$.round").value(1))
                .andExpect(jsonPath("$.eliminatedPlayers[0].id").value(civilian.getId().toString()))
                .andExpect(jsonPath("$.eliminatedPlayers[0].nickname").value(civilian.getNickname()))
                .andExpect(jsonPath("$.eliminatedPlayers[0].role").doesNotExist())
                .andExpect(jsonPath("$.silencedPlayer.id").value(detective.getId().toString()))
                .andExpect(jsonPath("$.silencedPlayer.nickname").value(detective.getNickname()))
                .andExpect(jsonPath("$.investigation").doesNotExist());
    }

    @Test
    void onlyDetectiveCanReadPrivateInvestigationWithoutRevealingTargetRole() throws Exception {
        playNight();
        GameState game = room.getGameState();
        assertNotNull(game.getInvestigationResult(detective.getId()));
        room.getPlayers().stream().filter(player -> player != detective)
                .forEach(player -> assertNull(game.getInvestigationResult(player.getId())));

        read("/investigation", civilian).andExpect(status().isForbidden());
        read("/investigation", mafia).andExpect(status().isForbidden());
        read("/investigation", detective)
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.gameId").value(room.getGameState().getGameId().toString()))
                .andExpect(jsonPath("$.round").value(1))
                .andExpect(jsonPath("$.targetId").value(silencer.getId().toString()))
                .andExpect(jsonPath("$.targetNickname").value(silencer.getNickname()))
                .andExpect(jsonPath("$.mafia").value(false))
                .andExpect(jsonPath("$.role").doesNotExist());
    }

    private void playNight() {
        var actions = new ParallelNightActionService(new ParallelNightRulesService());
        actions.submitAction(room, mafia, ParallelNightActionType.MAFIA_KILL, civilian.getId(), 1, 1);
        actions.submitAction(room, silencer, ParallelNightActionType.SILENCE, detective.getId(), 1, 1);
        actions.submitAction(room, detective, ParallelNightActionType.INVESTIGATE, silencer.getId(), 1, 1);
        clock.finish(room);
    }

    private ResultActions read(String path, Player player) throws Exception {
        return mvc.perform(get(PATH + path).header("X-Session-Token", player.getSessionToken()));
    }
}
