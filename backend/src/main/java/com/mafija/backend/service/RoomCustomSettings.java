package com.mafija.backend.service;

import com.mafija.backend.model.CustomRules;
import com.mafija.backend.model.GameMode;
import com.mafija.backend.model.Role;
import com.mafija.backend.model.RoleStatus;

import tools.jackson.databind.JsonNode;

import java.util.EnumMap;

import static com.mafija.backend.service.CustomConfigurationException.Code.*;

final class RoomCustomSettings {

    private RoomCustomSettings() {}

    static CustomRules validate(GameMode mode, int capacity, JsonNode request) {
        if (mode != GameMode.CUSTOM) {
            if (request != null && !request.isNull()) {
                throw new CustomConfigurationException(CUSTOM_RULES_NOT_ALLOWED, "customRules", null,
                        "Custom rules are only allowed in CUSTOM mode");
            }
            return null;
        }
        CustomRules rules = request == null || request.isNull() ? CustomRules.defaults() : parse(request);
        CustomRoleAssignment.validateAtCapacity(rules, capacity);
        return rules;
    }

    private static CustomRules parse(JsonNode request) {
        if (!request.isObject() || request.size() > 2
                || request.propertyNames().stream().anyMatch(key -> !key.equals("mafiaCount") && !key.equals("roleStatuses"))) {
            throw new CustomConfigurationException(CUSTOM_INVALID_RULES, "customRules", null,
                    "Custom rules accept mafiaCount and roleStatuses");
        }
        var mafiaCount = request.path("mafiaCount");
        if (!mafiaCount.isIntegralNumber() || !mafiaCount.canConvertToInt()) {
            throw new CustomConfigurationException(CUSTOM_INVALID_MAFIA_COUNT, CustomRoleAssignment.MAFIA_FIELD,
                    null, "Mafia count must be an integer");
        }
        var statuses = new EnumMap<Role, RoleStatus>(Role.class);
        var roleStatuses = request.path("roleStatuses");
        if (!roleStatuses.isObject() || roleStatuses.size() != CustomRules.SPECIALISTS.size()) {
            throw invalidStatuses();
        }
        for (Role role : CustomRules.SPECIALISTS) {
            var status = roleStatuses.path(role.name());
            if (!status.isString()) {
                throw invalidStatuses();
            }
            try {
                statuses.put(role, RoleStatus.valueOf(status.asText()));
            } catch (IllegalArgumentException error) {
                throw invalidStatuses();
            }
        }
        return new CustomRules(mafiaCount.intValue(), statuses);
    }

    private static CustomConfigurationException invalidStatuses() {
        return new CustomConfigurationException(CUSTOM_INVALID_ROLE_STATUSES, CustomRoleAssignment.ROLES_FIELD,
                null, "Provide OFF, RANDOM or REQUIRED for each of the 17 specialist roles");
    }
}
