package com.mafija.backend.dto;

import java.util.List;
import java.util.UUID;

public record JournalistReportsResponse(UUID gameId, List<Report> reports) {

    public record Report(int round, NightPlayerResponse first, NightPlayerResponse second, boolean sameTeam) {}
}
