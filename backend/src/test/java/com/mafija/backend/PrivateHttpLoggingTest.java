package com.mafija.backend;

import com.mafija.backend.model.Player;
import com.mafija.backend.model.Role;
import com.mafija.backend.repository.RoomRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.ObjectMapper;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(OutputCaptureExtension.class)
@SpringBootTest(properties = "debug=true")
class PrivateHttpLoggingTest {
    @Autowired WebApplicationContext web;
    @Autowired RoomRepository rooms;
    @Autowired ObjectMapper json;

    @Test
    void debugDoesNotLogSessionTokensOrPrivateRoleResponses(CapturedOutput output) throws Exception {
        var mvc = MockMvcBuilders.webAppContextSetup(web).build();
        var createdResponse = mvc.perform(post("/api/rooms").contentType("application/json")
                        .content("""
                                {"nickname":"Host","maxPlayers":4,"discussionTime":60,"gameMode":"CLASSIC"}
                                """))
                .andExpect(status().isCreated()).andReturn().getResponse();
        var created = json.readTree(createdResponse.getContentAsString());
        var code = created.path("room").path("code").asText();
        var token = created.path("sessionToken").asText();

        try {
            assertFalse(token.isBlank());
            var room = rooms.findByCode(code).orElseThrow();
            for (int index = 1; index < 4; index++) room.addPlayer(new Player("Player " + index, false));
            room.startGame(List.of(Role.DETECTIVE, Role.MAFIOSO, Role.CIVILIAN, Role.CIVILIAN));
            mvc.perform(get("/api/rooms/{code}/game/session", code).header("X-Session-Token", token))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.privateRole.role").value("DETECTIVE"));
            assertFalse(output.getAll().contains(token), "HTTP logs exposed a session token");
            assertFalse(output.getAll().contains("PrivateRoleResponse["), "HTTP logs exposed a private role response");
        } finally {
            rooms.deleteByCode(code);
        }
    }
}
