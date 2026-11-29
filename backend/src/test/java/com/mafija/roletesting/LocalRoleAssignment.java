package com.mafija.roletesting;

import com.mafija.backend.model.GameMode;
import com.mafija.backend.model.Player;
import com.mafija.backend.model.Role;
import com.mafija.backend.model.RoleStatus;
import com.mafija.backend.model.Room;
import com.mafija.backend.model.Team;
import com.mafija.backend.service.RoleAssignmentService;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.attribute.PosixFilePermissions;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;

final class LocalRoleAssignment extends RoleAssignmentService {

    private final ObjectMapper mapper;
    private final Path directory;

    LocalRoleAssignment(ObjectMapper mapper, Path directory) throws IOException {
        this.mapper = mapper;
        this.directory = Files.createDirectories(directory.toAbsolutePath().normalize(),
                PosixFilePermissions.asFileAttribute(PosixFilePermissions.fromString("rwx------")));
        if (!isPrivate(this.directory, "rwx------") || !Files.isDirectory(this.directory, LinkOption.NOFOLLOW_LINKS)) {
            throw new IOException("The role-testing directory must be private (0700)");
        }
    }

    @Override
    public List<Role> generateRoles(Room room) {
        return assignmentFor(room).roles();
    }

    @Override
    public Assignment assignmentFor(Room room) {
        Path file = directory.resolve(room.getId() + ".json");
        try {
            if (!Files.isRegularFile(file, LinkOption.NOFOLLOW_LINKS) || !isPrivate(file, "rw-------")
                    || !Files.getOwner(directory).equals(Files.getOwner(file)) || Files.size(file) > 8192) {
                throw new IOException("No private fixture for the room");
            }
            Fixture fixture = mapper.readValue(file, Fixture.class);
            List<Player> players = room.getPlayers();
            if (fixture == null || !room.getId().equals(fixture.roomId()) || fixture.roles() == null
                    || fixture.roles().size() != players.size()
                    || players.stream().noneMatch(player -> player.isHost() && player.getId().equals(fixture.hostId()))
                    || players.stream().anyMatch(player -> fixture.roles().get(player.getId()) == null)) {
                throw new IllegalArgumentException("The fixture does not match the current roster");
            }

            List<Role> roles = players.stream().map(player -> fixture.roles().get(player.getId())).toList();
            validate(roles);
            if (room.getSettings().gameMode() == GameMode.CUSTOM) validateCustom(room, roles);
            UUID target = fixture.executionerTargetId();
            if (target != null && (!roles.contains(Role.EXECUTIONER)
                    || !fixture.roles().containsKey(target)
                    || fixture.roles().get(target).getTeam() != Team.TOWN)) {
                throw new IllegalArgumentException("Invalid executioner target");
            }
            return new Assignment(roles, target);
        } catch (IOException | IllegalArgumentException | tools.jackson.core.JacksonException error) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Prepare a valid local role-testing fixture before starting this room");
        }
    }

    static void validate(List<Role> roles) {
        if (roles.size() < 4 || roles.size() > 20) {
            throw new IllegalArgumentException("Expected 4 to 20 players");
        }
        long mafia = roles.stream().filter(Role::isMafia).count();
        long neutral = roles.stream().filter(role -> role.getTeam() == Team.NEUTRAL).count();
        if (mafia < 1 || mafia > (roles.size() - 1) / 2 || neutral > 1 || roles.size() - mafia - neutral < 1
                || (roles.contains(Role.SILENCER) && mafia < 2)) {
            throw new IllegalArgumentException("Invalid team composition");
        }
        var special = EnumSet.noneOf(Role.class);
        for (Role role : roles) {
            if (role != Role.MAFIOSO && role != Role.CIVILIAN && !special.add(role)) {
                throw new IllegalArgumentException("A special role is repeated");
            }
        }
    }

    private static void validateCustom(Room room, List<Role> roles) {
        var rules = room.getSettings().customRules();
        long mafia = roles.stream().filter(Role::isMafia).count();
        if (rules == null || rules.mafiaCount() != mafia || (mafia < 2 && roles.contains(Role.CLEANER))
                || (roles.size() < 8 && roles.stream().anyMatch(role -> role.getTeam() == Team.NEUTRAL))) {
            throw new IllegalArgumentException("The fixture does not match CUSTOM team settings");
        }
        for (var entry : rules.roleStatuses().entrySet()) {
            boolean assigned = roles.contains(entry.getKey());
            if ((assigned && entry.getValue() == RoleStatus.OFF) || (!assigned && entry.getValue() == RoleStatus.REQUIRED)) {
                throw new IllegalArgumentException("The fixture does not match CUSTOM role statuses");
            }
        }
    }

    private static boolean isPrivate(Path path, String permissions) throws IOException {
        return Files.getPosixFilePermissions(path, LinkOption.NOFOLLOW_LINKS)
                .equals(PosixFilePermissions.fromString(permissions));
    }

    public record Fixture(UUID roomId, UUID hostId, Map<UUID, Role> roles, UUID executionerTargetId) {
        public Fixture(UUID roomId, UUID hostId, Map<UUID, Role> roles) {
            this(roomId, hostId, roles, null);
        }
    }
}
