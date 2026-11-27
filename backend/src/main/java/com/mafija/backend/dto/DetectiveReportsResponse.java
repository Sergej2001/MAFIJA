package com.mafija.backend.dto;

import java.util.List;
import java.util.UUID;

public record DetectiveReportsResponse(UUID gameId, List<Report> reports) {

    public record Report(int round, UUID targetId, String targetNickname, boolean mafia) {}
}
