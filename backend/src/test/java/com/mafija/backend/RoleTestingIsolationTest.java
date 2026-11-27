package com.mafija.backend;

import com.mafija.backend.model.*;
import com.mafija.backend.service.RoleAssignmentService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "spring.profiles.active=role-testing")
class RoleTestingIsolationTest {

    @Autowired private ApplicationContext context;
    @Autowired private WebApplicationContext web;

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
            assertTrue(assigned.contains(Role.DETECTIVE));
            assertEquals(mode == GameMode.EXTENDED, assigned.contains(Role.SILENCER));
            assertFalse(assigned.contains(Role.JOURNALIST));
            assertFalse(assigned.contains(Role.CLEANER));
            assertFalse(assigned.contains(Role.FRAMER));
            assertFalse(assigned.contains(Role.INFORMANT));
        }

        var mvc = MockMvcBuilders.webAppContextSetup(web).build();
        mvc.perform(get("/api/rooms/123456/game/debug/roles")).andExpect(status().isNotFound());
    }
}
