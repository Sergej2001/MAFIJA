package com.mafija.backend.dto;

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
        UUID partnerId
) {
}