package com.mafija.backend.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.mafija.backend.model.Role;
import com.mafija.backend.model.Team;

import java.util.List;
import java.util.UUID;

public record PrivateRoleResponse(
        UUID gameId,
        Role role,
        Team team,
        boolean ready,
        List<UUID> mafiaTeammateIds,
        UUID partnerId,
        @JsonInclude(JsonInclude.Include.NON_NULL) Boolean shieldAvailable,
        @JsonInclude(JsonInclude.Include.NON_NULL) UUID executionerTargetId,
        @JsonInclude(JsonInclude.Include.NON_NULL) UUID mimicTargetId,
        @JsonInclude(JsonInclude.Include.NON_NULL) Boolean revivalAvailable,
        @JsonInclude(JsonInclude.Include.NON_NULL) LifecycleNotice lifecycleNotice,
        @JsonInclude(JsonInclude.Include.NON_EMPTY) List<Role> reportRoles
) {
    public record LifecycleNotice(int round, com.mafija.backend.model.GamePhase phase,
                                  boolean revived, boolean revivedSomeone, boolean transformed,
                                  @JsonInclude(JsonInclude.Include.NON_DEFAULT) boolean silencerTransformed) {}
}