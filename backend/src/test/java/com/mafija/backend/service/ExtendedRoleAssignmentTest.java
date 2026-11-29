package com.mafija.backend.service;

import com.mafija.backend.model.GameMode;
import com.mafija.backend.model.GameState;
import com.mafija.backend.model.Player;
import com.mafija.backend.model.Role;
import com.mafija.backend.model.Team;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.util.Arrays;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.List;
import java.util.Random;
import java.util.Set;
import java.util.stream.IntStream;

import static com.mafija.backend.model.Role.*;
import static org.junit.jupiter.api.Assertions.*;

class ExtendedRoleAssignmentTest {

    @Test
    void eachDrawIndexSelectsExactlyOneExpectedCompositionAtItsGlobalCount() {
        var observedRoles = EnumSet.noneOf(Role.class);
        for (int neutralChoice : List.of(0, 1)) {
            int townSpecialistCapacity = 5 - neutralChoice;
            int minimum = (2 + townSpecialistCapacity + 1) / 2;
            int maximum = 2 + townSpecialistCapacity;
            int countOptions = maximum - minimum + 1;
            for (int count = minimum; count <= maximum; count++) {
                var expected = referenceCompositions(count, townSpecialistCapacity);
                var observed = new HashSet<Set<Role>>();
                for (int index = 0; index < expected.size(); index++) {
                    var choices = neutralChoice == 0
                            ? List.of(new Draw(2, 0))
                            : List.of(new Draw(2, 1), new Draw(4, 0));
                    var random = new ScriptedRandom(choices, new Draw(countOptions, count - minimum),
                            new Draw(expected.size(), index));
                    var roles = new RoleAssignmentService(random).generateRoles(8, GameMode.EXTENDED);
                    assertEquals(8, roles.size());
                    assertEquals(2, roles.stream().filter(Role::isMafia).count());
                    assertTrue(roles.contains(CIVILIAN));
                    assertEquals(neutralChoice, roles.stream().filter(role -> role.getTeam() == Team.NEUTRAL).count());
                    var specialists = EnumSet.copyOf(roles);
                    specialists.removeAll(List.of(MAFIOSO, CIVILIAN, JESTER));
                    assertEquals(count, specialists.size());
                    assertTrue(observed.add(specialists), "Duplicate selection at index " + index);
                    observedRoles.addAll(roles);
                }
                assertEquals(expected, observed);
            }
        }
        assertTrue(observedRoles.containsAll(List.of(MAFIOSO, CIVILIAN, SILENCER, CLEANER, FRAMER, INFORMANT,
                HYPNOTIST, DOCTOR, DETECTIVE, JOURNALIST, JAILOR, SHERIFF, PRIEST, BODYGUARD, MAYOR)));
    }

    @Test
    void eachNeutralRoleCanBeDrawnAndExecutionerAlwaysGetsATownTarget() {
        var neutrals = List.of(JESTER, SERIAL_KILLER, EXECUTIONER, MIMIC);
        for (int players = 8; players <= 20; players++) {
            for (int index = 0; index < neutrals.size(); index++) {
                var random = new ScriptedRandom(List.of(new Draw(2, 1), new Draw(4, index)));
                var roles = new RoleAssignmentService(random).generateRoles(players, GameMode.EXTENDED);
                assertEquals(List.of(neutrals.get(index)),
                        roles.stream().filter(role -> role.getTeam() == Team.NEUTRAL).toList());
                if (roles.contains(EXECUTIONER)) {
                    var roster = IntStream.range(0, players)
                            .mapToObj(i -> new Player("Player " + i, i == 0)).toList();
                    var game = new GameState(roster, roles, Clock.systemUTC(), null);
                    var owner = roster.get(roles.indexOf(EXECUTIONER));
                    var target = game.getExecutionerTarget(owner.getId());
                    assertNotNull(target);
                    assertEquals(Team.TOWN, game.getInitialRole(target).getTeam());
                    assertNull(game.getExecutionerTarget(target));
                }
            }
        }
    }

    @Test
    void shuffleChangesPlayerOrderWithoutChangingTheChosenComposition() {
        var left = new RoleAssignmentService(new ScriptedRandom(List.of(), new Draw(2, 0)))
                .generateRoles(4, GameMode.EXTENDED);
        var right = new RoleAssignmentService(new Random() {
            private int draws;

            @Override
            public int nextInt(int bound) {
                return draws++ < 2 ? 0 : bound - 1;
            }
        }).generateRoles(4, GameMode.EXTENDED);
        assertNotEquals(left, right);
        assertEquals(left.stream().sorted().toList(), right.stream().sorted().toList());
    }

    @Test
    void validatorRejectsInvalidCompositionsWithoutDrawingRandomness() {
        assertFalse(RoleCompositionValidator.isValid(List.of(CLEANER, CIVILIAN, DOCTOR, DETECTIVE), 4, 1, 0, true));
        assertFalse(RoleCompositionValidator.isValid(List.of(SILENCER, CIVILIAN, DOCTOR, DETECTIVE), 4, 1, 0, true));
        assertFalse(RoleCompositionValidator.isValid(List.of(MAFIOSO, CIVILIAN, DOCTOR, DOCTOR), 4, 1, 0, true));
        assertFalse(RoleCompositionValidator.isValid(List.of(MAFIOSO, SHERIFF, DOCTOR, DETECTIVE), 4, 1, 0, true));
        assertFalse(RoleCompositionValidator.isValid(List.of(MAFIOSO, CIVILIAN, JESTER, DETECTIVE), 4, 1, 1, true));
        assertTrue(RoleCompositionValidator.isValid(List.of(MAFIOSO, SHERIFF, DOCTOR, DETECTIVE), 4, 1, 0, false));
    }

    private Set<Set<Role>> referenceCompositions(int count, int townCapacity) {
        var specialists = Arrays.stream(Role.values())
                .filter(role -> role.getTeam() != Team.NEUTRAL && role != MAFIOSO && role != CIVILIAN)
                .toList();
        var expected = new HashSet<Set<Role>>();
        for (int mask = 0; mask < (1 << specialists.size()); mask++) {
            if (Integer.bitCount(mask) != count) continue;
            var composition = EnumSet.noneOf(Role.class);
            for (int index = 0; index < specialists.size(); index++) {
                if ((mask & (1 << index)) != 0) composition.add(specialists.get(index));
            }
            long mafia = composition.stream().filter(Role::isMafia).count();
            if (mafia <= 2 && composition.size() - mafia <= townCapacity) {
                expected.add(composition);
            }
        }
        return expected;
    }

    private record Draw(int bound, int index) {}

    private static final class ScriptedRandom extends Random {
        private final List<Draw> script;
        private int consumed;

        private ScriptedRandom(List<Draw> prefix, Draw... rest) {
            script = java.util.stream.Stream.concat(prefix.stream(), Arrays.stream(rest)).toList();
        }

        @Override
        public int nextInt(int bound) {
            if (consumed == script.size()) return 0;
            Draw draw = script.get(consumed++);
            assertEquals(draw.bound(), bound);
            return draw.index();
        }
    }
}
