package com.mafija.backend.dto;

import java.util.UUID;

public record NightPlayerResponse(
        UUID id,
        String nickname
) {
}