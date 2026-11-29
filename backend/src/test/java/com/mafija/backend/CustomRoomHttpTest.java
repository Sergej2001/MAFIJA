package com.mafija.backend;

import com.mafija.backend.model.*;
import com.mafija.backend.repository.RoomRepository;
import com.mafija.backend.service.GameScheduler;
import com.mafija.backend.support.ParallelNightFixture;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
class CustomRoomHttpTest {

    @Autowired WebApplicationContext web;
    @Autowired RoomRepository rooms;
    @MockitoBean GameScheduler scheduler;
    private final ObjectMapper json = new ObjectMapper();
    private final List<String> created = new ArrayList<>();
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders.webAppContextSetup(web).build();
    }

    @AfterEach
    void cleanup() {
        created.forEach(rooms::deleteByCode);
    }

    @Test
    void customDefaultsAndLegacyContractHaveTheExpectedShapes() throws Exception {
        var custom = create("CUSTOM", 12, null);
        var settings = custom.path("room").path("settings");
        assertEquals(1, settings.path("customRules").path("mafiaCount").intValue());
        assertEquals(17, settings.path("customRules").path("roleStatuses").size());
        settings.path("customRules").path("roleStatuses").forEach(value -> assertEquals("OFF", value.asText()));
        for (String mode : List.of("CLASSIC", "EXTENDED")) {
            assertFalse(create(mode, 12, null).path("room").path("settings").has("customRules"));
        }
    }

    @Test
    void invalidSaveReturnsStableCustomCodes() throws Exception {
        var withBasicRole = statuses(Map.of());
        withBasicRole.put("MAFIOSO", "OFF");
        badCreate("CUSTOM", 12, Map.of("mafiaCount", 2, "roleStatuses", withBasicRole),
                "CUSTOM_INVALID_ROLE_STATUSES");
        badCreate("CUSTOM", 12, rules(2, Map.of("DOCTOR", "UNKNOWN")), "CUSTOM_INVALID_ROLE_STATUSES");
        badCreate("CUSTOM", 12, Map.of("mafiaCount", 1.5, "roleStatuses", statuses(Map.of())),
                "CUSTOM_INVALID_MAFIA_COUNT");
        badCreate("CUSTOM", 12, Map.of("mafiaCount", 1, "roleStatuses", statuses(Map.of()), "nightSeconds", 60),
                "CUSTOM_INVALID_RULES");
        badCreate("CUSTOM", 8, rules(4, Map.of()), "CUSTOM_INVALID_MAFIA_COUNT");
        badCreate("CUSTOM", 4, rules(1, Map.of("DOCTOR", "REQUIRED", "DETECTIVE", "REQUIRED",
                "JOURNALIST", "REQUIRED", "MAYOR", "REQUIRED")), "CUSTOM_REQUIRED_ROLES_EXCEED_CAPACITY");
        badCreate("CUSTOM", 12, rules(2, Map.of("JESTER", "REQUIRED", "EXECUTIONER", "REQUIRED")),
                "CUSTOM_MULTIPLE_REQUIRED_NEUTRALS");
        badCreate("CUSTOM", 7, rules(2, Map.of("JESTER", "REQUIRED")), "CUSTOM_NEUTRAL_REQUIRES_EIGHT");
        badCreate("CUSTOM", 12, rules(1, Map.of("CLEANER", "REQUIRED")), "CUSTOM_ROLE_REQUIRES_MAFIA_PARTNER");
        badCreate("CLASSIC", 12, rules(1, Map.of()), "CUSTOM_RULES_NOT_ALLOWED");
        verify(scheduler, never()).registerRoom(any());
    }

    @Test
    void hostCanSaveBeforeRosterFitsButStartUsesTheLatestRoster() throws Exception {
        var host = create("CUSTOM", 12, null);
        String url = url(host);
        String token = host.path("sessionToken").asText();
        var room = rooms.findByCode(host.path("room").path("code").asText()).orElseThrow();
        var guest = join(url, "Guest");
        var settings = Map.of("gameMode", "CUSTOM", "maxPlayers", 12, "discussionTime", 120,
                "customRules", rules(3, Map.of("JESTER", "REQUIRED")));
        putSettings(url, guest.path("sessionToken").asText(), settings).andExpect(status().isForbidden());
        putSettings(url, token, settings).andExpect(status().isOk());
        start(url, token).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CUSTOM_TOO_FEW_PLAYERS"))
                .andExpect(jsonPath("$.playerCount").value(2));
        for (int i = 2; i <= 5; i++) join(url, "Player " + i);
        start(url, token).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CUSTOM_INVALID_MAFIA_COUNT"))
                .andExpect(jsonPath("$.field").value("customRules.mafiaCount"))
                .andExpect(jsonPath("$.playerCount").value(6));
        for (int i = 6; i <= 7; i++) join(url, "Player " + i);
        mvc.perform(post(url + "/leave").header("X-Session-Token", guest.path("sessionToken").asText()))
                .andExpect(status().isNoContent());
        start(url, token).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CUSTOM_NEUTRAL_REQUIRES_EIGHT"))
                .andExpect(jsonPath("$.playerCount").value(7));
        assertEquals(RoomStatus.WAITING, room.getStatus());
        assertNull(room.getGameState());
        assertEquals(3, room.getSettings().customRules().mafiaCount());
        assertTrue(room.getPlayers().stream().allMatch(Player::isAlive));
        verify(scheduler, never()).registerRoom(any());

        join(url, "Replacement");
        start(url, token).andExpect(status().isOk());
        verify(scheduler).registerRoom(room);
        assertEquals(RoomStatus.IN_PROGRESS, room.getStatus());
        assertEquals(room.getSettings(), room.getGameState().getSettings());
        putSettings(url, token, settings).andExpect(status().isConflict());
    }

    @Test
    void publicSettingsRemainVisibleAndRematchKeepsPrivateDrawAndSeparateGameIds() throws Exception {
        var config = rules(2, Map.of("EXECUTIONER", "REQUIRED", "MAYOR", "RANDOM",
                "DETECTIVE", "RANDOM", "DOCTOR", "RANDOM"));
        var host = create("CUSTOM", 10, config);
        String url = url(host);
        String token = host.path("sessionToken").asText();
        String code = host.path("room").path("code").asText();
        var original = rooms.findByCode(code).orElseThrow();
        var clock = new ParallelNightFixture();
        var room = new Room(code, original.getSettings(), original.getPlayers().getFirst(), clock);
        rooms.deleteByCode(code);
        assertTrue(rooms.save(room));
        var sessions = new ArrayList<JsonNode>();
        sessions.add(host);
        for (int i = 1; i < 8; i++) sessions.add(join(url, "Player " + i));

        start(url, token).andExpect(status().isOk())
                .andExpect(jsonPath("$.settings.customRules.roleStatuses.MAYOR").value("RANDOM"))
                .andExpect(jsonPath("$.roles").doesNotExist());
        var oldGame = room.getGameState();
        mvc.perform(get(url))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.settings.customRules.roleStatuses.EXECUTIONER").value("REQUIRED"))
                .andExpect(jsonPath("$.players[*].role").doesNotExist())
                .andExpect(jsonPath("$.executionerTargetId").doesNotExist());
        mvc.perform(get(url + "/game").header("X-Session-Token", token))
                .andExpect(status().isOk()).andExpect(jsonPath("$.roles").doesNotExist())
                .andExpect(jsonPath("$.executionerTargetId").doesNotExist());
        int owners = 0;
        for (var session : sessions) {
            var role = read(mvc.perform(get(url + "/game/my-role")
                    .header("X-Session-Token", session.path("sessionToken").asText())).andExpect(status().isOk()));
            if (role.path("role").asText().equals("EXECUTIONER")) {
                owners++;
                assertEquals(Team.TOWN, oldGame.getInitialRole(
                        java.util.UUID.fromString(role.path("executionerTargetId").asText())).getTeam());
            } else {
                assertFalse(role.has("executionerTargetId"));
            }
        }
        assertEquals(1, owners);

        room.getPlayers().forEach(player -> oldGame.markPlayerReady(player.getId()));
        clock.finish(room);
        oldGame.finishGame(new GameResult(Winner.DRAW, 1, List.of()));
        assertTrue(room.markGameFinished());
        var waiting = read(mvc.perform(post(url + "/game/reset").header("X-Session-Token", token)
                        .contentType("application/json").content(json.writeValueAsString(Map.of("gameId", oldGame.getGameId()))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("WAITING")));
        assertEquals(host.path("room").path("settings"), waiting.path("settings"));

        putSettings(url, token, Map.of("gameMode", "CUSTOM", "maxPlayers", 10, "discussionTime", 60,
                "customRules", rules(1, Map.of("JOURNALIST", "REQUIRED")))).andExpect(status().isOk());
        start(url, token).andExpect(status().isOk());
        var newGame = room.getGameState();
        assertNotEquals(oldGame.getGameId(), newGame.getGameId());
        assertEquals(2, oldGame.getSettings().customRules().mafiaCount());
        assertEquals(1, newGame.getSettings().customRules().mafiaCount());
        mvc.perform(post(url + "/game/ready").header("X-Session-Token", token).contentType("application/json")
                        .content(json.writeValueAsString(Map.of("gameId", oldGame.getGameId()))))
                .andExpect(status().isConflict());
    }

    private JsonNode create(String mode, int capacity, Map<String, Object> rules) throws Exception {
        var response = read(createRequest(mode, capacity, rules).andExpect(status().isCreated()));
        created.add(response.path("room").path("code").asText());
        return response;
    }

    private void badCreate(String mode, int capacity, Map<String, Object> rules, String code) throws Exception {
        createRequest(mode, capacity, rules).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(code)).andExpect(jsonPath("$.field").isString());
    }

    private ResultActions createRequest(String mode, int capacity, Map<String, Object> rules) throws Exception {
        var request = new LinkedHashMap<String, Object>(Map.of("gameMode", mode, "maxPlayers", capacity,
                "discussionTime", 60, "nickname", "Host"));
        if (rules != null) request.put("customRules", rules);
        return mvc.perform(post("/api/rooms").contentType("application/json").content(json.writeValueAsString(request)));
    }

    private JsonNode join(String url, String name) throws Exception {
        return read(mvc.perform(post(url + "/join").contentType("application/json")
                .content(json.writeValueAsString(Map.of("nickname", name)))).andExpect(status().isOk()));
    }

    private ResultActions putSettings(String url, String token, Map<String, Object> settings) throws Exception {
        return mvc.perform(put(url + "/game/settings").header("X-Session-Token", token)
                .contentType("application/json").content(json.writeValueAsString(settings)));
    }

    private ResultActions start(String url, String token) throws Exception {
        return mvc.perform(post(url + "/game/start").header("X-Session-Token", token));
    }

    private JsonNode read(ResultActions request) throws Exception {
        return json.readTree(request.andReturn().getResponse().getContentAsString());
    }

    private static String url(JsonNode host) {
        return "/api/rooms/" + host.path("room").path("code").asText();
    }

    private static Map<String, Object> rules(int mafia, Map<String, String> overrides) {
        return Map.of("mafiaCount", mafia, "roleStatuses", statuses(overrides));
    }

    private static Map<String, String> statuses(Map<String, String> overrides) {
        var statuses = new LinkedHashMap<String, String>();
        CustomRules.SPECIALISTS.forEach(role -> statuses.put(role.name(), "OFF"));
        statuses.putAll(overrides);
        return statuses;
    }
}
