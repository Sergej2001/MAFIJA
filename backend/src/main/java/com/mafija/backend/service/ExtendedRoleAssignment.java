package com.mafija.backend.service;

import com.mafija.backend.model.Role;
import com.mafija.backend.model.Team;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Random;
import java.util.TreeMap;

final class ExtendedRoleAssignment {

    private static final List<Role> MAFIA_SPECIALISTS = Arrays.stream(Role.values())
            .filter(role -> role.isMafia() && role != Role.MAFIOSO)
            .toList();
    private static final List<Role> TOWN_SPECIALISTS = Arrays.stream(Role.values())
            .filter(role -> role.getTeam() == Team.TOWN && role != Role.CIVILIAN)
            .toList();
    private static final List<Role> NEUTRAL_ROLES = Arrays.stream(Role.values())
            .filter(role -> role.getTeam() == Team.NEUTRAL)
            .toList();

    private ExtendedRoleAssignment() {}

    private record Specialists(List<Role> mafia, List<Role> town) {}

    static List<Role> generate(int players, int mafiaSeats, Random random) {
        Role neutral = chooseNeutral(players, mafiaSeats, random);
        int neutralSeats = neutral == null ? 0 : 1;
        int townSeats = players - mafiaSeats - neutralSeats;
        int capacity = mafiaSeats + townSeats - 1;

        var eligibleMafia = MAFIA_SPECIALISTS.stream()
                .filter(role -> RoleCompositionValidator.canAssign(role, mafiaSeats, townSeats))
                .toList();
        var mafiaOptions = subsets(eligibleMafia, mafiaSeats);
        var townOptions = subsets(TOWN_SPECIALISTS, townSeats - 1);

        // Each pair represents a unique composition. Group by global count before drawing.
        var byCount = new TreeMap<Integer, List<Specialists>>();
        for (var mafia : mafiaOptions) {
            for (var town : townOptions) {
                int count = mafia.size() + town.size();
                byCount.computeIfAbsent(count, ignored -> new ArrayList<>())
                        .add(new Specialists(mafia, town));
            }
        }

        int minimum = Math.min((capacity + 1) / 2, byCount.lastKey());
        var eligibleCounts = new ArrayList<>(byCount.tailMap(minimum).values());
        var compositions = eligibleCounts.get(random.nextInt(eligibleCounts.size()));
        var chosen = compositions.get(random.nextInt(compositions.size()));

        var roles = new ArrayList<Role>(players);
        roles.addAll(chosen.mafia());
        roles.addAll(Collections.nCopies(mafiaSeats - chosen.mafia().size(), Role.MAFIOSO));
        roles.addAll(chosen.town());
        roles.addAll(Collections.nCopies(townSeats - chosen.town().size(), Role.CIVILIAN));
        if (neutral != null) {
            roles.add(neutral);
        }

        if (!RoleCompositionValidator.isValid(roles, players, mafiaSeats, neutralSeats, true)) {
            throw new IllegalStateException("Invalid EXTENDED role composition");
        }
        Collections.shuffle(roles, random);
        return List.copyOf(roles);
    }

    private static Role chooseNeutral(int players, int mafiaSeats, Random random) {
        if (players < 8) {
            return null;
        }

        // With no required specialists, filling both teams with basic roles proves feasibility.
        int townSeats = players - mafiaSeats - 1;
        var basic = new ArrayList<>(Collections.nCopies(mafiaSeats, Role.MAFIOSO));
        basic.addAll(Collections.nCopies(townSeats, Role.CIVILIAN));
        var eligible = NEUTRAL_ROLES.stream().filter(role -> {
            var composition = new ArrayList<>(basic);
            composition.add(role);
            return RoleCompositionValidator.isValid(composition, players, mafiaSeats, 1, true);
        }).toList();

        if (eligible.isEmpty() || random.nextInt(2) == 0) {
            return null;
        }
        return eligible.get(random.nextInt(eligible.size()));
    }

    private static List<List<Role>> subsets(List<Role> catalogue, int capacity) {
        var options = new ArrayList<List<Role>>();
        for (int mask = 0; mask < (1 << catalogue.size()); mask++) {
            int size = Integer.bitCount(mask);
            if (size > capacity) {
                continue;
            }
            var subset = new ArrayList<Role>(size);
            for (int index = 0; index < catalogue.size(); index++) {
                if ((mask & (1 << index)) != 0) {
                    subset.add(catalogue.get(index));
                }
            }
            options.add(subset);
        }
        return options;
    }
}
