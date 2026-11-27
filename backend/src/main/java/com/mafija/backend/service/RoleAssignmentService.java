package com.mafija.backend.service;

import com.mafija.backend.model.GameMode;
import com.mafija.backend.model.Role;
import com.mafija.backend.model.Room;

import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;

@Service
public class RoleAssignmentService {

    private final SecureRandom random =
            new SecureRandom();

    public record Assignment(List<Role> roles, UUID fixedExecutionerTarget) {}

    public Assignment assignmentFor(Room room) {
        return new Assignment(generateRoles(room), null);
    }

    public List<Role> generateRoles(Room room) {
        return generateRoles(room.getPlayers().size(), room.getSettings().gameMode());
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

        List<Role> roles = new ArrayList<>();

        int mafiaCount = calculateMafiaCount(playerCount);

        boolean extended =
                gameMode == GameMode.EXTENDED;

        // Silencer is introduced from eight players.
        if (extended && playerCount >= 8 && mafiaCount >= 2) {
            roles.add(Role.SILENCER);
            mafiaCount--;
        }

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

        // Extended roles.
        if (extended && playerCount >= 8) {
            roles.add(Role.BODYGUARD);
        }

        if (extended && playerCount >= 10) {
            roles.add(Role.JESTER);
        }

        if (extended && playerCount >= 11) {
            roles.add(Role.MAYOR);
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