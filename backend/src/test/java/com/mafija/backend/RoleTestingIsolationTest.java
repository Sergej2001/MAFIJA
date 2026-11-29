package com.mafija.backend;

import com.mafija.backend.model.*;
import com.mafija.backend.repository.RoomRepository;
import com.mafija.backend.service.RoleAssignmentService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import static org.junit.jupiter.api.Assertions.*;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "spring.profiles.active=role-testing")
class RoleTestingIsolationTest {

    @Autowired private ApplicationContext context;
    @Autowired private WebApplicationContext web;
    @Autowired private RoomRepository rooms;

    @Test
    void standardApplicationNeverLoadsLocalAssignmentEvenWithProfileName() throws Exception {
        var beans = context.getBeansOfType(RoleAssignmentService.class);
        assertEquals(1, beans.size());
        RoleAssignmentService standard = beans.values().iterator().next();
        assertEquals(RoleAssignmentService.class, standard.getClass());

        for (GameMode mode : GameMode.values()) {
            Room room = new Room("123456", new RoomSettings(8, 60, mode), new Player("Host", true));
            for (int index = 1; index < 8; index++) room.addPlayer(new Player("Bot " + index, false));
            var assigned = standard.generateRoles(room);
            assertEquals(8, assigned.size());
            assertEquals(mode == GameMode.CUSTOM ? 1 : 2, assigned.stream().filter(Role::isMafia).count());
            assertTrue(assigned.contains(Role.CIVILIAN));
            if (mode == GameMode.CLASSIC) {
                assertTrue(assigned.contains(Role.DETECTIVE));
                assertFalse(assigned.contains(Role.SILENCER));
                assertFalse(assigned.contains(Role.JOURNALIST));
                assertFalse(assigned.contains(Role.CLEANER));
                assertFalse(assigned.contains(Role.FRAMER));
                assertFalse(assigned.contains(Role.INFORMANT));
            }
        }

        var mvc = MockMvcBuilders.webAppContextSetup(web).build();
        mvc.perform(get("/api/rooms/123456/game/debug/roles")).andExpect(status().isNotFound());
    }
    @Test
    void extendedStartUsesActualRosterAndKeepsCompositionOutOfPublicResponses() throws Exception {
        var host = new Player("Host", true);
        var room = new Room("123457", new RoomSettings(20, 60, GameMode.EXTENDED), host);
        for (int index = 1; index < 8; index++) {
            room.addPlayer(new Player("Player " + index, false));
        }
        assertTrue(rooms.save(room));

        try {
            var mvc = MockMvcBuilders.webAppContextSetup(web).build();
            var roomPath = "/api/rooms/" + room.getCode();
            var start = mvc.perform(post(roomPath + "/game/start")
                            .header("X-Session-Token", host.getSessionToken()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.players.length()").value(8));
            var publicRoom = mvc.perform(get(roomPath)).andExpect(status().isOk());
            var publicGameState = mvc.perform(get(roomPath + "/game")
                            .header("X-Session-Token", host.getSessionToken()))
                    .andExpect(status().isOk());

            for (var response : java.util.List.of(start, publicRoom, publicGameState)) {
                for (Role role : Role.values()) {
                    response.andExpect(content().string(not(containsString("\"" + role.name() + "\""))));
                }
                response.andExpect(jsonPath("$.roles").doesNotHaveJsonPath())
                        .andExpect(jsonPath("$.initialRoles").doesNotHaveJsonPath())
                        .andExpect(jsonPath("$.players[*].role").doesNotHaveJsonPath())
                        .andExpect(jsonPath("$.settings.roles").doesNotHaveJsonPath());
            }

            var game = room.getGameState();
            assertEquals(2, room.getPlayers().stream()
                    .filter(player -> game.getInitialRole(player.getId()).isMafia()).count());
        } finally {
            rooms.deleteByCode(room.getCode());
        }
    }

}
