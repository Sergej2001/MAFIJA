package com.mafija.backend.dto;

import com.mafija.backend.model.Role;

import java.util.List;
import java.util.UUID;

public record InformantReportsResponse(UUID gameId, List<Report> reports) {

    public record Report(int round, UUID targetId, String targetNickname, Role role) {}
}
