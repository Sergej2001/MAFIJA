package com.mafija.backend.dto;

import java.util.UUID;

public record SessionSnapshotResponse(
        UUID playerId,
        RoomResponse room,
        GameResponse game,
        PrivateRoleResponse privateRole
) {
    @Override
    public String toString() {
        return "SessionSnapshotResponse";
    }
}
