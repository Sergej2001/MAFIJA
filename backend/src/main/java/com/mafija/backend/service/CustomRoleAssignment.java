package com.mafija.backend.service;

import com.mafija.backend.model.CustomRules;
import com.mafija.backend.model.Role;
import com.mafija.backend.model.Team;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Random;

import static com.mafija.backend.model.RoleStatus.RANDOM;
import static com.mafija.backend.model.RoleStatus.REQUIRED;
import static com.mafija.backend.service.CustomConfigurationException.Code.*;

final class CustomRoleAssignment {

    static final int MIN_NEUTRAL_PLAYERS = 8;
    static final String MAFIA_FIELD = "customRules.mafiaCount";
    static final String ROLES_FIELD = "customRules.roleStatuses";

    private CustomRoleAssignment() {}

    private record Plan(
            List<Role> requiredMafia,
            List<Role> requiredTown,
            Role requiredNeutral,
            List<Role> optionalNeutrals
    ) {}

    static void validateAtCapacity(CustomRules rules, int capacity) {
        plan(rules, capacity, null);
    }

    static List<Role> generate(CustomRules rules, int players, Random random) {
        var plan = plan(rules, players, players);
        Role neutral = plan.requiredNeutral();
        if (neutral == null && !plan.optionalNeutrals().isEmpty() && random.nextInt(2) == 1) {
            neutral = plan.optionalNeutrals().get(random.nextInt(plan.optionalNeutrals().size()));
        }

        int mafiaSeats = rules.mafiaCount();
        int neutralSeats = neutral == null ? 0 : 1;
        int townSeats = players - mafiaSeats - neutralSeats;
        var roles = new ArrayList<Role>(players);
        roles.addAll(plan.requiredMafia());
        roles.addAll(plan.requiredTown());
        fillTeam(roles, rules, Role.MAFIOSO, mafiaSeats - plan.requiredMafia().size(), mafiaSeats, townSeats, random);
        fillTeam(roles, rules, Role.CIVILIAN, townSeats - plan.requiredTown().size(), mafiaSeats, townSeats, random);
        if (neutral != null) {
            roles.add(neutral);
        }

        if (!RoleCompositionValidator.isValid(roles, players, mafiaSeats, neutralSeats, false)) {
            throw new IllegalStateException("Invalid CUSTOM role composition");
        }
        Collections.shuffle(roles, random);
        return List.copyOf(roles);
    }

    private static Plan plan(CustomRules rules, int players, Integer actualPlayers) {
        int mafia = rules.mafiaCount();
        if (mafia < 1 || mafia > (players - 1) / 2) {
            throw new CustomConfigurationException(CUSTOM_INVALID_MAFIA_COUNT, MAFIA_FIELD, actualPlayers,
                    "Mafia count must be between 1 and " + ((players - 1) / 2));
        }

        var requiredMafia = rules.rolesWithStatus(Team.MAFIA, REQUIRED);
        var requiredTown = rules.rolesWithStatus(Team.TOWN, REQUIRED);
        var requiredNeutrals = rules.rolesWithStatus(Team.NEUTRAL, REQUIRED);
        if (requiredNeutrals.size() > 1) {
            throw new CustomConfigurationException(CUSTOM_MULTIPLE_REQUIRED_NEUTRALS, ROLES_FIELD, actualPlayers,
                    "At most one neutral role can be required");
        }
        if (!requiredNeutrals.isEmpty() && players < MIN_NEUTRAL_PLAYERS) {
            throw new CustomConfigurationException(CUSTOM_NEUTRAL_REQUIRES_EIGHT, ROLES_FIELD, actualPlayers,
                    "A required neutral role needs at least eight players");
        }

        Role requiredNeutral = requiredNeutrals.isEmpty() ? null : requiredNeutrals.getFirst();
        int townWithoutNeutral = players - mafia;
        int townWithNeutral = townWithoutNeutral - 1;
        if (requiredMafia.stream().anyMatch(role -> !RoleCompositionValidator.canAssign(role, mafia, townWithoutNeutral))) {
            throw new CustomConfigurationException(CUSTOM_ROLE_REQUIRES_MAFIA_PARTNER, ROLES_FIELD, actualPlayers,
                    "Required Silencer or Cleaner needs a second mafia member");
        }
        if (requiredMafia.size() > mafia || requiredTown.size() > (requiredNeutral == null
                ? townWithoutNeutral : townWithNeutral)) {
            throw new CustomConfigurationException(CUSTOM_REQUIRED_ROLES_EXCEED_CAPACITY, ROLES_FIELD, actualPlayers,
                    "Required specialist roles exceed available team seats");
        }
        if (requiredNeutral != null && (townWithNeutral < 1
                || !RoleCompositionValidator.canAssign(requiredNeutral, mafia, townWithNeutral))) {
            throw new CustomConfigurationException(CUSTOM_NO_VALID_COMPOSITION, ROLES_FIELD, actualPlayers,
                    "No valid composition with the required neutral role");
        }

        // With automatic fillers, any optional-neutral plan also fits without the neutral.
        var optionalNeutrals = requiredNeutral == null && players >= MIN_NEUTRAL_PLAYERS && townWithNeutral >= 1
                && requiredTown.size() <= townWithNeutral
                ? rules.rolesWithStatus(Team.NEUTRAL, RANDOM).stream()
                        .filter(role -> RoleCompositionValidator.canAssign(role, mafia, townWithNeutral))
                        .toList()
                : List.<Role>of();
        return new Plan(requiredMafia, requiredTown, requiredNeutral, optionalNeutrals);
    }

    private static void fillTeam(
            List<Role> roles, CustomRules rules, Role filler, int seats, int mafiaSeats, int townSeats, Random random
    ) {
        var eligible = rules.rolesWithStatus(filler.getTeam(), RANDOM).stream()
                .filter(role -> RoleCompositionValidator.canAssign(role, mafiaSeats, townSeats))
                .toList();
        int maximum = Math.min(seats, eligible.size());
        int minimum = Math.min((seats + 1) / 2, maximum);
        int count = minimum == maximum ? minimum : minimum + random.nextInt(maximum - minimum + 1);
        // Every subset of this size is valid, since prerequisites depend only on team capacities.
        if (count > 0) {
            var options = RoleSubsets.subsets(eligible, count).stream()
                    .filter(rolesAtSize -> rolesAtSize.size() == count)
                    .toList();
            roles.addAll(options.size() == 1 ? options.getFirst() : options.get(random.nextInt(options.size())));
        }
        roles.addAll(Collections.nCopies(seats - count, filler));
    }
}
