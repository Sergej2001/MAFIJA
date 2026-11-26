package com.mafija.backend.dto;

import java.util.UUID;

public record RoomSessionResponse(
        UUID playerId,
        RoomResponse room
) {
}