package com.mafija.backend.service;

import com.mafija.backend.model.CustomRules;
import com.mafija.backend.model.GameMode;
import com.mafija.backend.model.Role;
import com.mafija.backend.model.RoleStatus;
import com.mafija.backend.model.RoomSettings;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import tools.jackson.databind.JsonNode;

import java.util.EnumMap;
import java.util.Set;

import static com.mafija.backend.service.CustomConfigurationException.Code.*;

final class RoomCustomSettings {

    private static final Set<String> FIELDS = Set.of("mafiaCount", "roleStatuses", "nightSeconds",
            "votingSeconds", "revealRoleOnElimination", "allowDiscussionSkip", "allowEliminationSkip");

    private RoomCustomSettings() {}

    static int discussionTime(GameMode mode, JsonNode value) {
        if (mode == GameMode.CUSTOM) {
            if (value == null || value.isNull()) return 120;
            if (value.isIntegralNumber() && value.canConvertToInt()
                    && RoomSettings.validDiscussionTime(mode, value.intValue())) {
                return value.intValue();
            }
            throw new CustomConfigurationException(CUSTOM_INVALID_PHASE_OPTION, "discussionTime", null,
                    "Invalid CUSTOM discussion duration");
        }

        if (value != null && !value.isNull()) {
            int seconds = value.asInt(0);
            if (RoomSettings.validDiscussionTime(mode, seconds)) return seconds;
        }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid discussion time");
    }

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
        if (!request.isObject() || !FIELDS.containsAll(request.propertyNames())) {
            throw new CustomConfigurationException(CUSTOM_INVALID_RULES, "customRules", null,
                    "Unknown or invalid CUSTOM rules fields");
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
        return new CustomRules(mafiaCount.intValue(), statuses, seconds(request, "nightSeconds"),
                seconds(request, "votingSeconds"), flag(request, "revealRoleOnElimination", false),
                flag(request, "allowDiscussionSkip", true), flag(request, "allowEliminationSkip", true));
    }

    private static int seconds(JsonNode request, String field) {
        var value = request.path(field);
        if (value.isMissingNode()) return CustomRules.DEFAULT_PHASE_SECONDS;
        if (!value.isIntegralNumber() || !value.canConvertToInt() || !CustomRules.validActionSeconds(value.intValue())) {
            throw invalidOption(field);
        }
        return value.intValue();
    }

    private static boolean flag(JsonNode request, String field, boolean defaultValue) {
        var value = request.path(field);
        if (value.isMissingNode()) return defaultValue;
        if (!value.isBoolean()) throw invalidOption(field);
        return value.booleanValue();
    }

    private static CustomConfigurationException invalidOption(String field) {
        return new CustomConfigurationException(CUSTOM_INVALID_PHASE_OPTION, "customRules." + field, null,
                "Invalid CUSTOM phase option");
    }

    private static CustomConfigurationException invalidStatuses() {
        return new CustomConfigurationException(CUSTOM_INVALID_ROLE_STATUSES, CustomRoleAssignment.ROLES_FIELD,
                null, "Provide OFF, RANDOM or REQUIRED for each of the 17 specialist roles");
    }
}
