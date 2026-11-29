package com.mafija.backend.model;

import java.util.Arrays;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

public record CustomRules(
        int mafiaCount, Map<Role, RoleStatus> roleStatuses,
        int nightSeconds, int votingSeconds, boolean revealRoleOnElimination,
        boolean allowDiscussionSkip, boolean allowEliminationSkip
) {
    public static final int DEFAULT_PHASE_SECONDS = 30;

    public CustomRules(int mafiaCount, Map<Role, RoleStatus> roleStatuses) {
        this(mafiaCount, roleStatuses, DEFAULT_PHASE_SECONDS, DEFAULT_PHASE_SECONDS, false, true, true);
    }

    public static boolean validActionSeconds(int seconds) {
        return seconds == 15 || seconds == 30 || seconds == 45 || seconds == 60;
    }

    public static final List<Role> SPECIALISTS = Arrays.stream(Role.values())
            .filter(role -> role != Role.MAFIOSO && role != Role.CIVILIAN)
            .toList();

    public CustomRules {
        if (!validActionSeconds(nightSeconds) || !validActionSeconds(votingSeconds)) {
            throw new IllegalArgumentException("Invalid CUSTOM phase duration");
        }
        roleStatuses = Map.copyOf(roleStatuses);
        if (!roleStatuses.keySet().containsAll(SPECIALISTS) || roleStatuses.size() != SPECIALISTS.size()) {
            throw new IllegalArgumentException("All specialist statuses are required");
        }
    }

    public static CustomRules defaults() {
        var statuses = new EnumMap<Role, RoleStatus>(Role.class);
        SPECIALISTS.forEach(role -> statuses.put(role, RoleStatus.OFF));
        return new CustomRules(1, statuses);
    }

    public List<Role> rolesWithStatus(Team team, RoleStatus status) {
        return SPECIALISTS.stream()
                .filter(role -> role.getTeam() == team && roleStatuses.get(role) == status)
                .toList();
    }
}
