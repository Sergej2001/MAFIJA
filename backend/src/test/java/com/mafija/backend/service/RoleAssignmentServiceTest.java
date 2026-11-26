package com.mafija.backend.service;

import com.mafija.backend.model.GameMode;
import com.mafija.backend.model.Role;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class RoleAssignmentServiceTest {

    private final RoleAssignmentService service =
            new RoleAssignmentService();

    private long countRole(List<Role> roles, Role role) {
        return roles.stream()
                .filter(assignedRole -> assignedRole == role)
                .count();
    }

    @Test
    void shouldGenerateCorrectNumberOfRoles() {

        for (GameMode mode : GameMode.values()) {
            for (int count = 4; count <= 20; count++) {

                var roles = service.generateRoles(count, mode);

                assertEquals(count, roles.size());
            }
        }
    }

    @Test
    void shouldGenerateCorrectRolesForFourPlayers() {

        for (GameMode mode : GameMode.values()) {

            var roles = service.generateRoles(4, mode);

            assertEquals(1, countRole(roles, Role.MAFIOSO));
            assertEquals(1, countRole(roles, Role.DETECTIVE));
            assertEquals(2, countRole(roles, Role.CIVILIAN));
            assertEquals(0, countRole(roles, Role.DOCTOR));
            assertEquals(0, countRole(roles, Role.SILENCER));
        }
    }

    @Test
    void shouldIntroduceDoctorFromFivePlayers() {

        for (GameMode mode : GameMode.values()) {

            var roles = service.generateRoles(5, mode);

            assertEquals(1, countRole(roles, Role.MAFIOSO));
            assertEquals(1, countRole(roles, Role.DOCTOR));
            assertEquals(1, countRole(roles, Role.DETECTIVE));
            assertEquals(2, countRole(roles, Role.CIVILIAN));
        }
    }

    @Test
    void shouldGenerateCorrectRolesForSixPlayers() {

        for (GameMode mode : GameMode.values()) {

            var roles = service.generateRoles(6, mode);

            assertEquals(1, countRole(roles, Role.MAFIOSO));
            assertEquals(0, countRole(roles, Role.SILENCER));
            assertEquals(1, countRole(roles, Role.DOCTOR));
            assertEquals(1, countRole(roles, Role.DETECTIVE));
            assertEquals(3, countRole(roles, Role.CIVILIAN));
        }
    }

    @Test
    void shouldAssignTwoRegularMafiaForSevenPlayers() {

        for (GameMode mode : GameMode.values()) {

            var roles = service.generateRoles(7, mode);

            assertEquals(2, countRole(roles, Role.MAFIOSO));
            assertEquals(0, countRole(roles, Role.SILENCER));
            assertEquals(1, countRole(roles, Role.DOCTOR));
            assertEquals(1, countRole(roles, Role.DETECTIVE));
            assertEquals(3, countRole(roles, Role.CIVILIAN));
            assertEquals(0, countRole(roles, Role.BODYGUARD));
        }
    }

    @Test
    void shouldIntroduceSilencerAndBodyguardAtEightPlayers() {

        var roles = service.generateRoles(
                8,
                GameMode.EXTENDED
        );

        assertEquals(1, countRole(roles, Role.MAFIOSO));
        assertEquals(1, countRole(roles, Role.SILENCER));
        assertEquals(1, countRole(roles, Role.DOCTOR));
        assertEquals(1, countRole(roles, Role.DETECTIVE));
        assertEquals(1, countRole(roles, Role.BODYGUARD));
        assertEquals(3, countRole(roles, Role.CIVILIAN));
        assertEquals(0, countRole(roles, Role.JESTER));
        assertEquals(0, countRole(roles, Role.MAYOR));
    }

    @Test
    void shouldGenerateClassicRolesForEightPlayers() {

        var roles = service.generateRoles(
                8,
                GameMode.CLASSIC
        );

        assertEquals(2, countRole(roles, Role.MAFIOSO));
        assertEquals(1, countRole(roles, Role.DOCTOR));
        assertEquals(1, countRole(roles, Role.DETECTIVE));
        assertEquals(4, countRole(roles, Role.CIVILIAN));

        assertFalse(roles.contains(Role.SILENCER));
        assertFalse(roles.contains(Role.BODYGUARD));
        assertFalse(roles.contains(Role.JESTER));
        assertFalse(roles.contains(Role.MAYOR));
    }

    @Test
    void shouldGenerateCorrectRolesForNinePlayers() {

        var roles = service.generateRoles(
                9,
                GameMode.EXTENDED
        );

        assertEquals(1, countRole(roles, Role.MAFIOSO));
        assertEquals(1, countRole(roles, Role.SILENCER));
        assertEquals(1, countRole(roles, Role.DOCTOR));
        assertEquals(1, countRole(roles, Role.DETECTIVE));
        assertEquals(1, countRole(roles, Role.BODYGUARD));
        assertEquals(4, countRole(roles, Role.CIVILIAN));

        assertFalse(roles.contains(Role.JESTER));
        assertFalse(roles.contains(Role.MAYOR));
    }

    @Test
    void shouldIntroduceJesterAtTenPlayers() {

        var roles = service.generateRoles(
                10,
                GameMode.EXTENDED
        );

        assertEquals(1, countRole(roles, Role.JESTER));
        assertEquals(4, countRole(roles, Role.CIVILIAN));

        assertFalse(roles.contains(Role.MAYOR));
    }

    @Test
    void shouldIntroduceMayorAndThirdMafiaAtElevenPlayers() {

        var roles = service.generateRoles(
                11,
                GameMode.EXTENDED
        );

        assertEquals(2, countRole(roles, Role.MAFIOSO));
        assertEquals(1, countRole(roles, Role.SILENCER));
        assertEquals(1, countRole(roles, Role.DOCTOR));
        assertEquals(1, countRole(roles, Role.DETECTIVE));
        assertEquals(1, countRole(roles, Role.BODYGUARD));
        assertEquals(1, countRole(roles, Role.JESTER));
        assertEquals(1, countRole(roles, Role.MAYOR));
        assertEquals(3, countRole(roles, Role.CIVILIAN));
    }

    @Test
    void shouldGenerateCorrectMafiaCount() {

        for (GameMode mode : GameMode.values()) {
            for (int count = 4; count <= 20; count++) {

                var roles = service.generateRoles(count, mode);

                int expectedMafiaCount =
                        count < 7 ? 1 :
                        count < 11 ? 2 :
                        count < 15 ? 3 :
                        count < 19 ? 4 : 5;

                long actualMafiaCount = roles.stream()
                        .filter(Role::isMafia)
                        .count();

                assertEquals(
                        expectedMafiaCount,
                        actualMafiaCount,
                        "Incorrect mafia count for "
                                + count + " players in " + mode
                );
            }
        }
    }

    @Test
    void shouldNeverIncludeExtendedRolesInClassicMode() {

        for (int count = 4; count <= 20; count++) {

            var roles = service.generateRoles(
                    count,
                    GameMode.CLASSIC
            );

            assertFalse(roles.contains(Role.SILENCER));
            assertFalse(roles.contains(Role.BODYGUARD));
            assertFalse(roles.contains(Role.JESTER));
            assertFalse(roles.contains(Role.MAYOR));
        }
    }

    @Test
    void shouldIntroduceExtendedRolesAtCorrectThresholds() {

        for (int count = 4; count <= 20; count++) {

            var roles = service.generateRoles(
                    count,
                    GameMode.EXTENDED
            );

            assertEquals(
                    count >= 8 ? 1 : 0,
                    countRole(roles, Role.SILENCER)
            );

            assertEquals(
                    count >= 8 ? 1 : 0,
                    countRole(roles, Role.BODYGUARD)
            );

            assertEquals(
                    count >= 10 ? 1 : 0,
                    countRole(roles, Role.JESTER)
            );

            assertEquals(
                    count >= 11 ? 1 : 0,
                    countRole(roles, Role.MAYOR)
            );
        }
    }

    @Test
    void shouldNeverAssignMultipleSilencers() {

        for (int count = 4; count <= 20; count++) {

            var roles = service.generateRoles(
                    count,
                    GameMode.EXTENDED
            );

            long silencerCount =
                    countRole(roles, Role.SILENCER);

            assertTrue(silencerCount <= 1);

            if (silencerCount == 1) {
                assertTrue(roles.contains(Role.MAFIOSO));
            }
        }
    }

    @Test
    void shouldAlwaysIncludeBasicRoles() {

        for (GameMode mode : GameMode.values()) {
            for (int count = 4; count <= 20; count++) {

                var roles = service.generateRoles(count, mode);

                assertTrue(
                        roles.stream().anyMatch(Role::isMafia)
                );

                assertTrue(roles.contains(Role.CIVILIAN));

                assertEquals(
                        1,
                        countRole(roles, Role.DETECTIVE)
                );

                assertEquals(
                        count >= 5 ? 1 : 0,
                        countRole(roles, Role.DOCTOR)
                );
            }
        }
    }

    @Test
    void shouldGenerateExactClassicRoleDistribution() {

        // Columns: Mafia, Doctor, Detective, Civilian.
        int[][] expected = {
                {1, 0, 1, 2},
                {1, 1, 1, 2},
                {1, 1, 1, 3},
                {2, 1, 1, 3},
                {2, 1, 1, 4},
                {2, 1, 1, 5},
                {2, 1, 1, 6},
                {3, 1, 1, 6},
                {3, 1, 1, 7},
                {3, 1, 1, 8},
                {3, 1, 1, 9},
                {4, 1, 1, 9},
                {4, 1, 1, 10},
                {4, 1, 1, 11},
                {4, 1, 1, 12},
                {5, 1, 1, 12},
                {5, 1, 1, 13}
        };

        for (int count = 4; count <= 20; count++) {

            var roles = service.generateRoles(
                    count,
                    GameMode.CLASSIC
            );

            int[] row = expected[count - 4];

            assertEquals(row[0], countRole(roles, Role.MAFIOSO));
            assertEquals(row[1], countRole(roles, Role.DOCTOR));
            assertEquals(row[2], countRole(roles, Role.DETECTIVE));
            assertEquals(row[3], countRole(roles, Role.CIVILIAN));
        }
    }

    @Test
    void shouldGenerateExactExtendedRoleDistribution() {

        // Columns:
        // Mafia, Silencer, Doctor, Detective,
        // Bodyguard, Jester, Mayor, Civilian.

        int[][] expected = {
                {1, 0, 0, 1, 0, 0, 0, 2},
                {1, 0, 1, 1, 0, 0, 0, 2},
                {1, 0, 1, 1, 0, 0, 0, 3},
                {2, 0, 1, 1, 0, 0, 0, 3},
                {1, 1, 1, 1, 1, 0, 0, 3},
                {1, 1, 1, 1, 1, 0, 0, 4},
                {1, 1, 1, 1, 1, 1, 0, 4},
                {2, 1, 1, 1, 1, 1, 1, 3},
                {2, 1, 1, 1, 1, 1, 1, 4},
                {2, 1, 1, 1, 1, 1, 1, 5},
                {2, 1, 1, 1, 1, 1, 1, 6},
                {3, 1, 1, 1, 1, 1, 1, 6},
                {3, 1, 1, 1, 1, 1, 1, 7},
                {3, 1, 1, 1, 1, 1, 1, 8},
                {3, 1, 1, 1, 1, 1, 1, 9},
                {4, 1, 1, 1, 1, 1, 1, 9},
                {4, 1, 1, 1, 1, 1, 1, 10}
        };

        Role[] roleOrder = {
                Role.MAFIOSO,
                Role.SILENCER,
                Role.DOCTOR,
                Role.DETECTIVE,
                Role.BODYGUARD,
                Role.JESTER,
                Role.MAYOR,
                Role.CIVILIAN
        };

        for (int count = 4; count <= 20; count++) {

            var roles = service.generateRoles(
                    count,
                    GameMode.EXTENDED
            );

            int[] row = expected[count - 4];

            for (int i = 0; i < roleOrder.length; i++) {

                assertEquals(
                        row[i],
                        countRole(roles, roleOrder[i]),
                        "Incorrect count for "
                                + roleOrder[i]
                                + " with "
                                + count
                                + " players"
                );
            }
        }
    }

    @Test
    void shouldRejectTooFewPlayers() {

        assertThrows(
                IllegalArgumentException.class,
                () -> service.generateRoles(
                        3,
                        GameMode.CLASSIC
                )
        );
    }

    @Test
    void shouldRejectTooManyPlayers() {

        assertThrows(
                IllegalArgumentException.class,
                () -> service.generateRoles(
                        21,
                        GameMode.CLASSIC
                )
        );
    }

    @Test
    void shouldRejectMissingGameMode() {

        assertThrows(
                IllegalArgumentException.class,
                () -> service.generateRoles(8, null)
        );
    }
}