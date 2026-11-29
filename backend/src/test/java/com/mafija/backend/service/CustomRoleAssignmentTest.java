package com.mafija.backend.service;

import com.mafija.backend.model.*;
import org.junit.jupiter.api.Test;

import java.util.EnumMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.stream.Collectors;

import static com.mafija.backend.model.Role.*;
import static com.mafija.backend.model.RoleStatus.*;
import static com.mafija.backend.service.CustomConfigurationException.Code.*;
import static org.junit.jupiter.api.Assertions.*;

class CustomRoleAssignmentTest {

    @Test
    void everyRosterSizeSupportsMinimumAndMaximumMafiaAndAutomaticFillers() {
        for (int players = 4; players <= 20; players++) {
            int max = (players - 1) / 2;
            for (int mafia : List.of(1, max)) {
                var roles = draw(players, mafia, Map.of());
                assertEquals(players, roles.size());
                assertEquals(mafia, roles.stream().filter(MAFIOSO::equals).count());
                assertEquals(players - mafia, roles.stream().filter(CIVILIAN::equals).count());
            }
            reject(players, max + 1, Map.of(), CUSTOM_INVALID_MAFIA_COUNT);
            reject(players, 0, Map.of(), CUSTOM_INVALID_MAFIA_COUNT);
        }
    }

    @Test
    void fullRandomCataloguePreservesCompositionInvariantsAcrossAllLobbySizes() {
        var statuses = new EnumMap<Role, RoleStatus>(Role.class);
        CustomRules.SPECIALISTS.forEach(role -> statuses.put(role, RANDOM));

        for (int players = 4; players <= 20; players++) {
            for (int mafia : List.of(1, (players - 1) / 2)) {
                for (boolean last : List.of(false, true)) {
                    var roles = CustomRoleAssignment.generate(new CustomRules(mafia, statuses), players, new Random() {
                        @Override
                        public int nextInt(int bound) {
                            return last ? bound - 1 : 0;
                        }
                    });
                    assertEquals(players, roles.size());
                    assertEquals(mafia, roles.stream().filter(Role::isMafia).count());
                    assertEquals(last && players >= 8 ? 1 : 0,
                            roles.stream().filter(role -> role.getTeam() == Team.NEUTRAL).count());
                    var specialists = roles.stream().filter(CustomRules.SPECIALISTS::contains).toList();
                    assertEquals(specialists.size(), new HashSet<>(specialists).size());
                    if (mafia == 1) {
                        assertFalse(roles.contains(SILENCER));
                        assertFalse(roles.contains(CLEANER));
                    }
                    assertTrue(roles.stream().anyMatch(role -> role.getTeam() == Team.TOWN));
                }
            }
        }
    }

    @Test
    void everySpecialistCanBeRequiredRandomOrOff() {
        for (Role role : CustomRules.SPECIALISTS) {
            assertEquals(1, draw(20, 2, Map.of(role, REQUIRED)).stream().filter(role::equals).count());
            var optional = CustomRoleAssignment.generate(rules(2, Map.of(role, RANDOM)), 20, new Random() {
                @Override
                public int nextInt(int bound) {
                    return bound - 1;
                }
            });
            assertEquals(1, optional.stream().filter(role::equals).count());
            assertFalse(draw(20, 2, Map.of(role, OFF)).contains(role));
        }
    }

    @Test
    void fullSpecialistTeamsDoNotNeedEitherBasicRole() {
        var roster = draw(5, 2, Map.of(SILENCER, REQUIRED, CLEANER, REQUIRED,
                DOCTOR, REQUIRED, DETECTIVE, REQUIRED, MAYOR, REQUIRED));
        assertEquals(Set.of(SILENCER, CLEANER, DOCTOR, DETECTIVE, MAYOR), Set.copyOf(roster));
        assertEquals(5, roster.size());
    }

    @Test
    void rejectsImpossibleRequirementsAndSkipsIneligibleOptionalSpecialists() {
        for (Role role : List.of(SILENCER, CLEANER)) {
            reject(8, 1, Map.of(role, REQUIRED), CUSTOM_ROLE_REQUIRES_MAFIA_PARTNER);
            assertFalse(draw(8, 1, Map.of(role, RANDOM)).contains(role));
        }
        reject(8, 2, Map.of(SILENCER, REQUIRED, CLEANER, REQUIRED, FRAMER, REQUIRED),
                CUSTOM_REQUIRED_ROLES_EXCEED_CAPACITY);
        reject(4, 1, Map.of(MAYOR, REQUIRED, DOCTOR, REQUIRED, DETECTIVE, REQUIRED, SHERIFF, REQUIRED),
                CUSTOM_REQUIRED_ROLES_EXCEED_CAPACITY);
        reject(8, 2, Map.of(JESTER, REQUIRED, EXECUTIONER, REQUIRED), CUSTOM_MULTIPLE_REQUIRED_NEUTRALS);
        reject(7, 2, Map.of(JESTER, REQUIRED), CUSTOM_NEUTRAL_REQUIRES_EIGHT);
        assertFalse(draw(7, 2, Map.of(JESTER, RANDOM)).contains(JESTER));
    }

    @Test
    void optionalNeutralUsesBothBranchesAndFallsBackIfItWouldDisplaceRequiredTownRole() {
        var rules = rules(3, Map.of(JESTER, RANDOM, EXECUTIONER, RANDOM));
        var noNeutral = CustomRoleAssignment.generate(rules, 8, new Script(0));
        assertTrue(noNeutral.stream().noneMatch(role -> role.getTeam() == Team.NEUTRAL));
        var executioner = CustomRoleAssignment.generate(rules, 8, new Script(1, 1));
        assertTrue(executioner.contains(EXECUTIONER));
        assertFalse(executioner.contains(JESTER));
        var jester = CustomRoleAssignment.generate(rules, 8, new Script(1, 0));
        assertTrue(jester.contains(JESTER));
        assertFalse(jester.contains(EXECUTIONER));

        var statuses = new EnumMap<Role, RoleStatus>(Map.of(DOCTOR, REQUIRED, DETECTIVE, REQUIRED,
                MAYOR, REQUIRED, BODYGUARD, REQUIRED, SHERIFF, REQUIRED, JESTER, RANDOM));
        assertFalse(draw(8, 3, statuses).contains(JESTER));
        statuses.put(JESTER, REQUIRED);
        reject(8, 3, statuses, CUSTOM_REQUIRED_ROLES_EXCEED_CAPACITY);
    }

    @Test
    void teamCountsAndSubsetIndicesAreUniformIndependentDraws() {
        var stars = rules(3, Map.of(FRAMER, REQUIRED, SILENCER, RANDOM, CLEANER, RANDOM, INFORMANT, RANDOM,
                MAYOR, REQUIRED, DOCTOR, RANDOM, DETECTIVE, RANDOM, BODYGUARD, RANDOM, SHERIFF, RANDOM));
        var mafiaCandidates = Set.of(SILENCER, CLEANER, INFORMANT);
        var townCandidates = Set.of(DOCTOR, DETECTIVE, BODYGUARD, SHERIFF);

        for (int mafiaIndex = 0; mafiaIndex < 2; mafiaIndex++) {
            for (int townIndex = 0; townIndex < 3; townIndex++) {
                int mafiaCount = 1 + mafiaIndex;
                int townCount = 2 + townIndex;
                int townOptions = switch (townCount) { case 2 -> 6; case 3 -> 4; default -> 1; };
                var observed = new HashSet<List<Set<Role>>>();
                for (int m = 0; m < 3; m++) {
                    for (int t = 0; t < townOptions; t++) {
                        var rng = townOptions == 1 ? new Script(mafiaIndex, m, townIndex)
                                : new Script(mafiaIndex, m, townIndex, t);
                        var roles = CustomRoleAssignment.generate(stars, 8, rng);
                        var mafia = roles.stream().filter(mafiaCandidates::contains).collect(Collectors.toSet());
                        var town = roles.stream().filter(townCandidates::contains).collect(Collectors.toSet());
                        assertEquals(mafiaCount, mafia.size());
                        assertEquals(townCount, town.size());
                        assertTrue(roles.containsAll(List.of(FRAMER, MAYOR)));
                        assertTrue(observed.add(List.of(mafia, town)));
                        assertTrue(RoleCompositionValidator.isValid(roles, 8, 3, 0, false));
                    }
                }
                assertEquals(3 * townOptions, observed.size());
            }
        }
    }

    @Test
    void rulesDefensivelyCopyTheirStatuses() {
        var statuses = new EnumMap<Role, RoleStatus>(CustomRules.defaults().roleStatuses());
        var rules = new CustomRules(1, statuses);
        statuses.put(MAYOR, REQUIRED);
        assertEquals(OFF, rules.roleStatuses().get(MAYOR));
        assertThrows(UnsupportedOperationException.class, () -> rules.roleStatuses().put(MAYOR, REQUIRED));
    }

    private static CustomRules rules(int mafia, Map<Role, RoleStatus> overrides) {
        var statuses = new EnumMap<Role, RoleStatus>(CustomRules.defaults().roleStatuses());
        statuses.putAll(overrides);
        return new CustomRules(mafia, statuses);
    }

    private static List<Role> draw(int players, int mafia, Map<Role, RoleStatus> overrides) {
        return CustomRoleAssignment.generate(rules(mafia, overrides), players, new Script());
    }

    private static void reject(int players, int mafia, Map<Role, RoleStatus> overrides,
                               CustomConfigurationException.Code expected) {
        var error = assertThrows(CustomConfigurationException.class, () -> draw(players, mafia, overrides));
        assertEquals(expected, error.code());
        assertEquals(players, error.playerCount());
    }

    private static final class Script extends Random {
        private final int[] draws;
        private int next;

        private Script(int... draws) {
            this.draws = draws;
        }

        @Override
        public int nextInt(int bound) {
            int choice = next < draws.length ? draws[next++] : 0;
            assertTrue(choice >= 0 && choice < bound);
            return choice;
        }
    }
}
