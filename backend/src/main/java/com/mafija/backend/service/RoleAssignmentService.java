package com.mafija.backend.service;

import com.mafija.backend.model.CustomRules;
import com.mafija.backend.model.GameMode;
import com.mafija.backend.model.Role;
import com.mafija.backend.model.Room;

import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Random;
import java.util.UUID;

@Service
public class RoleAssignmentService {

    private final Random random;

    public RoleAssignmentService() {
        this(new SecureRandom());
    }

    RoleAssignmentService(Random random) {
        this.random = random;
    }

    public record Assignment(List<Role> roles, UUID fixedExecutionerTarget) {}

    public Assignment assignmentFor(Room room) {
        return new Assignment(generateRoles(room), null);
    }

    public List<Role> generateRoles(Room room) {
        var settings = room.getSettings();
        int players = room.getPlayers().size();
        return settings.gameMode() == GameMode.CUSTOM
                ? CustomRoleAssignment.generate(settings.customRules(), players, random)
                : generateRoles(players, settings.gameMode());
    }

    public List<Role> generateRoles(
            int playerCount,
            GameMode gameMode
    ) {

        if (playerCount < 4 || playerCount > 20) {
            throw new IllegalArgumentException(
                    "Player count must be between 4 and 20"
            );
        }

        if (gameMode == null) {
            throw new IllegalArgumentException(
                    "Game mode is required"
            );
        }

        if (gameMode == GameMode.CUSTOM) {
            return CustomRoleAssignment.generate(CustomRules.defaults(), playerCount, random);
        }

        int mafiaCount = calculateMafiaCount(playerCount);
        if (gameMode == GameMode.EXTENDED) {
            return ExtendedRoleAssignment.generate(playerCount, mafiaCount, random);
        }

        List<Role> roles = new ArrayList<>();

        // Add regular mafia members.
        for (int i = 0; i < mafiaCount; i++) {
            roles.add(Role.MAFIOSO);
        }

        // Detective is available in every game.
        roles.add(Role.DETECTIVE);

        // Doctor is introduced from five players.
        if (playerCount >= 5) {
            roles.add(Role.DOCTOR);
        }

        // Fill remaining positions with civilians.
        while (roles.size() < playerCount) {
            roles.add(Role.CIVILIAN);
        }

        // Randomize the role order.
        Collections.shuffle(roles, random);

        return List.copyOf(roles);
    }

    private int calculateMafiaCount(int playerCount) {

        if (playerCount < 7) {
            return 1;
        }

        if (playerCount < 11) {
            return 2;
        }

        if (playerCount < 15) {
            return 3;
        }

        if (playerCount < 19) {
            return 4;
        }

        return 5;
    }
}