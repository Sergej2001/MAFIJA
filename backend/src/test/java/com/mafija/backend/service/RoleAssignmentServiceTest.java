package com.mafija.backend.service;

import com.mafija.backend.model.GameMode;
import com.mafija.backend.model.GameState;
import com.mafija.backend.model.Player;
import com.mafija.backend.model.Role;
import com.mafija.backend.model.Team;

import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.util.List;
import java.util.Random;
import java.util.stream.IntStream;

import static org.junit.jupiter.api.Assertions.*;

class RoleAssignmentServiceTest {

    private final RoleAssignmentService service =
            new RoleAssignmentService();

    private List<Role> extended(int players, int... choices) {
        return new RoleAssignmentService(new Random() {
            private int draw;

            @Override
            public int nextInt(int bound) {
                int index = draw < choices.length ? choices[draw++] : 0;
                assertTrue(index >= 0 && index < bound);
                return index;
            }
        }).generateRoles(players, GameMode.EXTENDED);
    }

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


        var roles = service.generateRoles(4, GameMode.CLASSIC);

        assertEquals(1, countRole(roles, Role.MAFIOSO));
        assertEquals(1, countRole(roles, Role.DETECTIVE));
        assertEquals(2, countRole(roles, Role.CIVILIAN));
        assertEquals(0, countRole(roles, Role.DOCTOR));
        assertEquals(0, countRole(roles, Role.SILENCER));
    }

    @Test
    void shouldIntroduceDoctorFromFivePlayers() {


        var roles = service.generateRoles(5, GameMode.CLASSIC);

        assertEquals(1, countRole(roles, Role.MAFIOSO));
        assertEquals(1, countRole(roles, Role.DOCTOR));
        assertEquals(1, countRole(roles, Role.DETECTIVE));
        assertEquals(2, countRole(roles, Role.CIVILIAN));
    }

    @Test
    void shouldGenerateCorrectRolesForSixPlayers() {


        var roles = service.generateRoles(6, GameMode.CLASSIC);

        assertEquals(1, countRole(roles, Role.MAFIOSO));
        assertEquals(0, countRole(roles, Role.SILENCER));
        assertEquals(1, countRole(roles, Role.DOCTOR));
        assertEquals(1, countRole(roles, Role.DETECTIVE));
        assertEquals(3, countRole(roles, Role.CIVILIAN));
    }

    @Test
    void shouldAssignTwoRegularMafiaForSevenPlayers() {


        var roles = service.generateRoles(7, GameMode.CLASSIC);

        assertEquals(2, countRole(roles, Role.MAFIOSO));
        assertEquals(0, countRole(roles, Role.SILENCER));
        assertEquals(1, countRole(roles, Role.DOCTOR));
        assertEquals(1, countRole(roles, Role.DETECTIVE));
        assertEquals(3, countRole(roles, Role.CIVILIAN));
        assertEquals(0, countRole(roles, Role.BODYGUARD));
    }

    @Test
    void eightPlayersCanReceiveBothPartnerDependentSpecialists() {
        var roles = extended(8, 1, 0, 3, 0);
        assertEquals(1, countRole(roles, Role.SILENCER));
        assertEquals(1, countRole(roles, Role.CLEANER));
        assertEquals(0, countRole(roles, Role.MAFIOSO));

        var roster = IntStream.range(0, 8).mapToObj(index -> new Player("Player " + index, index == 0)).toList();
        var game = new GameState(roster, roles, Clock.systemUTC(), null);
        assertEquals(roster.get(roles.indexOf(Role.CLEANER)).getId(), game.getSilencerPartnerId());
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
    void ninePlayersCanPlayWithoutNeutralRole() {
        var roles = extended(9, 0, 0, 0);
        assertEquals(9, roles.size());
        assertEquals(0, roles.stream().filter(role -> role.getTeam() == Team.NEUTRAL).count());
    }

    @Test
    void tenPlayersCanReceiveJester() {
        assertTrue(extended(10, 1, 0, 0, 0).contains(Role.JESTER));
    }

    @Test
    void elevenPlayersCanReceiveMayorWithThreeMafia() {
        var roles = extended(11, 0, 5, 1);
        assertEquals(3, roles.stream().filter(Role::isMafia).count());
        assertTrue(roles.contains(Role.MAYOR));
    }

    @Test
    void shouldGenerateCorrectMafiaCount() {

        for (GameMode mode : List.of(GameMode.CLASSIC, GameMode.EXTENDED)) {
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
    void shouldApplyNeutralAndPartnerThresholds() {
        for (int count = 4; count <= 20; count++) {
            var roles = count < 8 ? extended(count, 0, 0) : extended(count, 1, 0, 0, 0);
            assertEquals(count >= 8 ? 1 : 0, countRole(roles, Role.JESTER));
            if (count < 7) {
                assertFalse(roles.contains(Role.SILENCER));
                assertFalse(roles.contains(Role.CLEANER));
            }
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
                assertTrue(roles.stream().filter(Role::isMafia).count() >= 2);
            }
        }
    }

    @Test
    void shouldAlwaysIncludeBasicRoles() {

        for (int count = 4; count <= 20; count++) {

            var roles = service.generateRoles(count, GameMode.CLASSIC);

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
    void shouldGenerateValidExtendedRoleDistributionAtBothBounds() {
        for (int count = 4; count <= 20; count++) {
            for (boolean last : List.of(false, true)) {
                var endpointRandom = new Random() {
                    @Override
                    public int nextInt(int bound) {
                        return last ? bound - 1 : 0;
                    }
                };
                var roles = new RoleAssignmentService(endpointRandom).generateRoles(count, GameMode.EXTENDED);
                int mafia = count < 7 ? 1 : count < 11 ? 2 : count < 15 ? 3 : count < 19 ? 4 : 5;
                int neutral = last && count >= 8 ? 1 : 0;
                int capacity = count - neutral - 1;
                int max = mafia + Math.min(8, capacity - mafia);
                int expected = last ? max : Math.min((capacity + 1) / 2, max);
                assertEquals(expected, roles.stream().filter(role -> role != Role.MAFIOSO
                        && role != Role.CIVILIAN && role.getTeam() != Team.NEUTRAL).count());
                assertTrue(RoleCompositionValidator.isValid(roles, count, mafia, neutral, true));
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