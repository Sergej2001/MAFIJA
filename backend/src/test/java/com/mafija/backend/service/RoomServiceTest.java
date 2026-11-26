package com.mafija.backend.service;

import com.mafija.backend.dto.CreateRoomRequest;
import com.mafija.backend.dto.JoinRoomRequest;
import com.mafija.backend.model.GameMode;
import com.mafija.backend.model.RoomStatus;
import com.mafija.backend.repository.RoomRepository;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.*;

class RoomServiceTest {

    private RoomService roomService;

    @BeforeEach
    void setUp() {
        roomService = new RoomService(new RoomRepository());
    }

    private CreateRoomRequest validRequest() {
        return new CreateRoomRequest(
                "Marko",
                8,
                120,
                GameMode.EXTENDED
        );
    }

    @Test
    void shouldCreateRoomSuccessfully() {
        var response = roomService.createRoom(validRequest());

        assertNotNull(response.playerId());
        assertNotNull(response.room());
        assertEquals(RoomStatus.WAITING, response.room().status());
        assertEquals(1, response.room().players().size());
        assertEquals(8, response.room().settings().maxPlayers());
    }

    @Test
    void shouldGenerateSixDigitRoomCode() {
        var response = roomService.createRoom(validRequest());

        assertTrue(response.room().code().matches("\\d{6}"));
    }

    @Test
    void shouldAssignHostCorrectly() {
        var response = roomService.createRoom(validRequest());

        var host = response.room().players().getFirst();

        assertTrue(host.host());
        assertTrue(host.alive());
        assertEquals("Marko", host.nickname());
        assertEquals(response.playerId(), host.id());
    }

    @Test
    void shouldAllowPlayerToJoinRoom() {
        var created = roomService.createRoom(validRequest());

        var joined = roomService.joinRoom(
                created.room().code(),
                new JoinRoomRequest("Nikola")
        );

        assertEquals(2, joined.room().players().size());

        var player = joined.room().players().getLast();

        assertEquals("Nikola", player.nickname());
        assertFalse(player.host());
        assertEquals(joined.playerId(), player.id());
    }

    @Test
    void shouldRejectDuplicateNickname() {
        var created = roomService.createRoom(validRequest());

        var exception = assertThrows(
                ResponseStatusException.class,
                () -> roomService.joinRoom(
                        created.room().code(),
                        new JoinRoomRequest("marko")
                )
        );

        assertEquals(409, exception.getStatusCode().value());
    }

    @Test
    void shouldRejectJoiningFullRoom() {
        var created = roomService.createRoom(
                new CreateRoomRequest(
                        "Marko",
                        4,
                        120,
                        GameMode.CLASSIC
                )
        );

        String code = created.room().code();

        roomService.joinRoom(code, new JoinRoomRequest("Ana"));
        roomService.joinRoom(code, new JoinRoomRequest("Nikola"));
        roomService.joinRoom(code, new JoinRoomRequest("Stefan"));

        var exception = assertThrows(
                ResponseStatusException.class,
                () -> roomService.joinRoom(
                        code,
                        new JoinRoomRequest("Ivan")
                )
        );

        assertEquals(409, exception.getStatusCode().value());
        assertEquals(4, roomService.getRoom(code).players().size());
    }

    @Test
    void shouldRejectUnknownRoom() {
        var exception = assertThrows(
                ResponseStatusException.class,
                () -> roomService.joinRoom(
                        "000000",
                        new JoinRoomRequest("Nikola")
                )
        );

        assertEquals(404, exception.getStatusCode().value());
    }

    @Test
    void shouldRejectInvalidNickname() {
        var exception = assertThrows(
                ResponseStatusException.class,
                () -> roomService.createRoom(
                        new CreateRoomRequest(
                                "A",
                                8,
                                120,
                                GameMode.CLASSIC
                        )
                )
        );

        assertEquals(400, exception.getStatusCode().value());
    }

    @Test
    void shouldRejectInvalidDiscussionTime() {
        var exception = assertThrows(
                ResponseStatusException.class,
                () -> roomService.createRoom(
                        new CreateRoomRequest(
                                "Marko",
                                8,
                                90,
                                GameMode.CLASSIC
                        )
                )
        );

        assertEquals(400, exception.getStatusCode().value());
    }

    @Test
    void shouldGenerateUniqueRoomCodes() {
        var first = roomService.createRoom(validRequest());
        var second = roomService.createRoom(validRequest());

        assertNotEquals(
                first.room().code(),
                second.room().code()
        );
    }

    @Test
    void shouldReturnRoomDetails() {
        var created = roomService.createRoom(validRequest());

        var room = roomService.getRoom(created.room().code());

        assertEquals(created.room().id(), room.id());
        assertEquals(created.room().code(), room.code());
        assertEquals(1, room.players().size());
    }
    @Test
void shouldGenerateUniqueSessionTokens() {
    var created = roomService.createRoom(validRequest());

    var joined = roomService.joinRoom(
            created.room().code(),
            new JoinRoomRequest("Nikola")
    );

    assertNotNull(created.sessionToken());
    assertFalse(created.sessionToken().isBlank());

    assertNotEquals(
            created.sessionToken(),
            joined.sessionToken()
    );
}

@Test
void shouldAllowPlayerToLeaveRoom() {
    var created = roomService.createRoom(validRequest());

    String code = created.room().code();

    var joined = roomService.joinRoom(
            code,
            new JoinRoomRequest("Nikola")
    );

    roomService.leaveRoom(
            code,
            joined.sessionToken()
    );

    var room = roomService.getRoom(code);

    assertEquals(1, room.players().size());
    assertEquals(
            "Marko",
            room.players().getFirst().nickname()
    );
}

@Test
void shouldTransferHostWhenHostLeaves() {
    var created = roomService.createRoom(validRequest());

    String code = created.room().code();

    roomService.joinRoom(
            code,
            new JoinRoomRequest("Nikola")
    );

    roomService.joinRoom(
            code,
            new JoinRoomRequest("Ana")
    );

    roomService.leaveRoom(
            code,
            created.sessionToken()
    );

    var room = roomService.getRoom(code);

    assertEquals(2, room.players().size());
    assertEquals(
            "Nikola",
            room.players().getFirst().nickname()
    );
    assertTrue(
            room.players().getFirst().host()
    );
    assertFalse(
            room.players().getLast().host()
    );
}

@Test
void shouldDeleteRoomWhenLastPlayerLeaves() {
    var created = roomService.createRoom(validRequest());

    String code = created.room().code();

    roomService.leaveRoom(
            code,
            created.sessionToken()
    );

    var exception = assertThrows(
            ResponseStatusException.class,
            () -> roomService.getRoom(code)
    );

    assertEquals(
            404,
            exception.getStatusCode().value()
    );
}

@Test
void shouldRejectInvalidSessionToken() {
    var created = roomService.createRoom(validRequest());

    var exception = assertThrows(
            ResponseStatusException.class,
            () -> roomService.leaveRoom(
                    created.room().code(),
                    "invalid-token"
            )
    );

    assertEquals(
            401,
            exception.getStatusCode().value()
    );

    assertEquals(
            1,
            roomService.getRoom(
                    created.room().code()
            ).players().size()
    );
}

@Test
void shouldRejectMissingSessionToken() {
    var created = roomService.createRoom(validRequest());

    var exception = assertThrows(
            ResponseStatusException.class,
            () -> roomService.leaveRoom(
                    created.room().code(),
                    null
            )
    );

    assertEquals(
            401,
            exception.getStatusCode().value()
    );
}
}