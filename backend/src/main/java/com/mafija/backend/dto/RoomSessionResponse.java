package com.mafija.backend.dto;

import java.util.UUID;

public record RoomSessionResponse(
        UUID playerId,
        String sessionToken,
        RoomResponse room
) {
}