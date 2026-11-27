package com.mafija.roletesting;

import com.mafija.backend.model.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.PosixFilePermissions;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class LocalRoleAssignmentTest {

    @TempDir Path temp;

    @Test
    void fixtureRequiresPrivateFileAndExactRoomHostAndPlayerIds() throws Exception {
        var mapper = new ObjectMapper();
        var directory = temp.resolve("fixtures");
        var assignment = new LocalRoleAssignment(mapper, directory);
        var host = new Player("Host", true);
        var room = new Room("123456", new RoomSettings(4, 60, GameMode.CLASSIC), host);
        var first = new Player("First", false);
        var second = new Player("Second", false);
        var third = new Player("Third", false);
        List.of(first, second, third).forEach(room::addPlayer);
        var roles = Map.of(host.getId(), Role.JOURNALIST, first.getId(), Role.FRAMER,
                second.getId(), Role.CIVILIAN, third.getId(), Role.DETECTIVE);
        var file = directory.resolve(room.getId() + ".json");

        rejected(assignment, room);
        mapper.writeValue(file.toFile(), new LocalRoleAssignment.Fixture(room.getId(), host.getId(), roles));
        Files.setPosixFilePermissions(file, PosixFilePermissions.fromString("rw-r--r--"));
        rejected(assignment, room);

        Files.setPosixFilePermissions(file, PosixFilePermissions.fromString("rw-------"));
        assertEquals(List.of(Role.JOURNALIST, Role.FRAMER, Role.CIVILIAN, Role.DETECTIVE),
                assignment.generateRoles(room));

        Files.writeString(file, "null");
        rejected(assignment, room);
        Files.writeString(file, "{ broken");
        rejected(assignment, room);
        mapper.writeValue(file.toFile(), new LocalRoleAssignment.Fixture(room.getId(), first.getId(), roles));
        rejected(assignment, room);
        mapper.writeValue(file.toFile(), new LocalRoleAssignment.Fixture(UUID.randomUUID(), host.getId(), roles));
        rejected(assignment, room);
        mapper.writeValue(file.toFile(), new LocalRoleAssignment.Fixture(room.getId(), host.getId(),
                Map.of(host.getId(), Role.JOURNALIST, first.getId(), Role.FRAMER, second.getId(), Role.CIVILIAN,
                        UUID.randomUUID(), Role.DETECTIVE)));
        rejected(assignment, room);
    }

    @Test
    void configuredExecutionerTargetMustBeTown() throws Exception {
        var mapper = new ObjectMapper();
        var directory = temp.resolve("executioner");
        var assignment = new LocalRoleAssignment(mapper, directory);
        var host = new Player("Host", true);
        var room = new Room("123456", new RoomSettings(4, 60, GameMode.CLASSIC), host);
        var mafia = new Player("Mafia", false);
        var town = new Player("Town", false);
        var doctor = new Player("Doctor", false);
        List.of(mafia, town, doctor).forEach(room::addPlayer);
        var roles = Map.of(host.getId(), Role.EXECUTIONER, mafia.getId(), Role.MAFIOSO,
                town.getId(), Role.CIVILIAN, doctor.getId(), Role.DOCTOR);
        var file = directory.resolve(room.getId() + ".json");
        mapper.writeValue(file.toFile(),
                new LocalRoleAssignment.Fixture(room.getId(), host.getId(), roles, mafia.getId()));
        Files.setPosixFilePermissions(file, PosixFilePermissions.fromString("rw-------"));
        rejected(assignment, room);
        mapper.writeValue(file.toFile(),
                new LocalRoleAssignment.Fixture(room.getId(), host.getId(), roles, town.getId()));
        assertEquals(town.getId(), assignment.assignmentFor(room).fixedExecutionerTarget());
    }

    @Test
    void enforcesBoundsParityUniqueSpecialsAndSilencerPartner() {
        assertDoesNotThrow(() -> LocalRoleAssignment.validate(
                List.of(Role.CLEANER, Role.JOURNALIST, Role.CIVILIAN, Role.CIVILIAN)));
        var max = new ArrayList<>(List.of(Role.MAFIOSO, Role.MAFIOSO, Role.SILENCER, Role.INFORMANT, Role.JESTER));
        while (max.size() < 20) max.add(Role.CIVILIAN);
        assertDoesNotThrow(() -> LocalRoleAssignment.validate(max));
        max.add(Role.CIVILIAN);
        assertThrows(IllegalArgumentException.class, () -> LocalRoleAssignment.validate(max));
        for (var roles : List.of(
                List.of(Role.MAFIOSO, Role.CIVILIAN, Role.CIVILIAN),
                List.of(Role.MAFIOSO, Role.CLEANER, Role.CIVILIAN, Role.CIVILIAN),
                List.of(Role.CIVILIAN, Role.JOURNALIST, Role.DOCTOR, Role.DETECTIVE),
                List.of(Role.SILENCER, Role.CIVILIAN, Role.CIVILIAN, Role.CIVILIAN),
                List.of(Role.MAFIOSO, Role.JOURNALIST, Role.JOURNALIST, Role.CIVILIAN),
                List.of(Role.MAFIOSO, Role.JESTER, Role.JESTER, Role.CIVILIAN))) {
            assertThrows(IllegalArgumentException.class, () -> LocalRoleAssignment.validate(roles));
        }
    }

    private void rejected(LocalRoleAssignment assignment, Room room) {
        assertEquals(409, assertThrows(ResponseStatusException.class,
                () -> assignment.generateRoles(room)).getStatusCode().value());
    }
}
