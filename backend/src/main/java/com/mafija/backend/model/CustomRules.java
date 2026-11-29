package com.mafija.backend.model;

import java.util.Arrays;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

public record CustomRules(int mafiaCount, Map<Role, RoleStatus> roleStatuses) {

    public static final List<Role> SPECIALISTS = Arrays.stream(Role.values())
            .filter(role -> role != Role.MAFIOSO && role != Role.CIVILIAN)
            .toList();

    public CustomRules {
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
