package com.mafija.backend.dto;

import com.mafija.backend.model.Role;
import com.mafija.backend.model.Team;
import com.mafija.backend.model.Winner;

import java.util.List;
import java.util.UUID;

public record GameResultResponse(

        UUID gameId,
        Winner winner,

        int round,

        List<NightPlayerResponse> winners,

        List<PlayerRoles> playerRoles

) {
    public record PlayerRoles(UUID id, String nickname, Role initialRole, Role finalRole,
                              Team finalTeam, FinalPlayerStatus finalStatus) {}
}
