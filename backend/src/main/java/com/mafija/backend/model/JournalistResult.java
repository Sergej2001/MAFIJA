package com.mafija.backend.model;

import java.util.UUID;

public record JournalistResult(int round, UUID ownerId, Target first, Target second, boolean sameTeam) {

    public record Target(UUID id, String nickname) {}
}
