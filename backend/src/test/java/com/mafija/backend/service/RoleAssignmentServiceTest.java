package com.mafija.backend.service;

import com.mafija.backend.model.GameMode;
import com.mafija.backend.model.Role;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class RoleAssignmentServiceTest {

    private final RoleAssignmentService service =
            new RoleAssignmentService();

    @Test
    void shouldGenerateCorrectNumberOfRoles() {

        for (GameMode mode : GameMode.values()) {
            for (int count = 4; count <= 20; count++) {

                var roles = service.generateRoles(
                        count,
                        mode
                );

                assertEquals(count, roles.size());
            }
        }
    }

    @Test
    void shouldGenerateClassicRolesForEightPlayers() {

        var roles = service.generateRoles(
                8,
                GameMode.CLASSIC
        );

        assertEquals(
                2L,
                roles.stream()
                        .filter(Role::isMafia)
                        .count()
        );

        assertEquals(
                4L,
                roles.stream()
                        .filter(role ->
                                role == Role.CIVILIAN)
                        .count()
        );

        assertTrue(roles.contains(Role.DOCTOR));
        assertTrue(roles.contains(Role.DETECTIVE));

        assertFalse(roles.contains(Role.SILENCER));
        assertFalse(roles.contains(Role.BODYGUARD));
        assertFalse(roles.contains(Role.MAYOR));
        assertFalse(roles.contains(Role.JESTER));
    }

    @Test
    void shouldGenerateExtendedRolesForSixPlayers() {

        var roles = service.generateRoles(
                6,
                GameMode.EXTENDED
        );

        assertEquals(6, roles.size());

        assertEquals(1L, roles.stream()
                .filter(role -> role == Role.MAFIOSO)
                .count());

        assertEquals(0L, roles.stream()
                .filter(role -> role == Role.SILENCER)
                .count());

        assertEquals(3L, roles.stream()
                .filter(role -> role == Role.CIVILIAN)
                .count());

        assertEquals(1L, roles.stream()
                .filter(role -> role == Role.DOCTOR)
                .count());

        assertEquals(1L, roles.stream()
                .filter(role -> role == Role.DETECTIVE)
                .count());
    }

    @Test
    void shouldGenerateClassicRolesForSixPlayers() {

        var roles = service.generateRoles(
                6,
                GameMode.CLASSIC
        );

        assertEquals(6, roles.size());

        assertEquals(
                1L,
                roles.stream()
                        .filter(Role::isMafia)
                        .count()
        );

        assertEquals(
                3L,
                roles.stream()
                        .filter(role ->
                                role == Role.CIVILIAN)
                        .count()
        );

        assertTrue(roles.contains(Role.DOCTOR));
        assertTrue(roles.contains(Role.DETECTIVE));

        assertFalse(roles.contains(Role.SILENCER));
    }

    @Test
    void shouldIncludeBodyguardInExtendedMode() {

        var roles = service.generateRoles(
                8,
                GameMode.EXTENDED
        );

        assertTrue(roles.contains(Role.BODYGUARD));
        assertEquals(8, roles.size());
    }

    @Test
    void shouldIncludeSilencerWhenTwoMafiaExist() {

        var roles = service.generateRoles(
                7,
                GameMode.EXTENDED
        );

        assertTrue(roles.contains(Role.SILENCER));
        assertTrue(roles.contains(Role.MAFIOSO));

        assertEquals(
                2L,
                roles.stream()
                        .filter(Role::isMafia)
                        .count()
        );
    }

    @Test
    void shouldNotIncludeSilencerWithOnlyOneMafia() {

        for (int count = 4; count <= 6; count++) {

            var roles = service.generateRoles(
                    count,
                    GameMode.EXTENDED
            );

            assertFalse(roles.contains(Role.SILENCER));

            assertEquals(
                    1L,
                    roles.stream()
                            .filter(Role::isMafia)
                            .count()
            );
        }
    }

    @Test
    void shouldGenerateTwoMafiaForSevenPlayers() {

        for (GameMode mode : GameMode.values()) {

            var roles = service.generateRoles(
                    7,
                    mode
            );

            assertEquals(
                    2L,
                    roles.stream()
                            .filter(Role::isMafia)
                            .count()
            );

            assertEquals(
                    3L,
                    roles.stream()
                            .filter(role ->
                                    role == Role.CIVILIAN)
                            .count()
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

            long silencerCount = roles.stream()
                    .filter(role -> role == Role.SILENCER)
                    .count();

            assertTrue(silencerCount <= 1);

            if (silencerCount == 1) {
                assertTrue(roles.contains(Role.MAFIOSO));
            }
        }
    }

    @Test
    void shouldIncludeJesterForTwelvePlayers() {

        var roles = service.generateRoles(
                12,
                GameMode.EXTENDED
        );

        assertTrue(roles.contains(Role.JESTER));
    }

    @Test
    void shouldIncludeMayorForFourteenPlayers() {

        var roles = service.generateRoles(
                14,
                GameMode.EXTENDED
        );

        assertTrue(roles.contains(Role.MAYOR));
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

    @Test
    void shouldAlwaysIncludeMafiaAndCivilianTeam() {

        for (GameMode mode : GameMode.values()) {
            for (int count = 4; count <= 20; count++) {

                var roles = service.generateRoles(
                        count,
                        mode
                );

                assertTrue(
                        roles.stream()
                                .anyMatch(Role::isMafia)
                );

                assertTrue(roles.contains(Role.CIVILIAN));
                assertTrue(roles.contains(Role.DOCTOR));
                assertTrue(roles.contains(Role.DETECTIVE));
            }
        }
    }

    @Test
    void shouldNeverIncludeSilencerInClassicMode() {

        for (int count = 4; count <= 20; count++) {

            var roles = service.generateRoles(
                    count,
                    GameMode.CLASSIC
            );

            assertFalse(roles.contains(Role.SILENCER));
        }
    }

    @Test
    void shouldGenerateCorrectMafiaCount() {

        for (GameMode mode : GameMode.values()) {
            for (int count = 4; count <= 20; count++) {

                var roles = service.generateRoles(
                        count,
                        mode
                );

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
                        actualMafiaCount
                );
            }
        }
    }
}