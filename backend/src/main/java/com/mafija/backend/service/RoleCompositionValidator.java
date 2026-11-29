package com.mafija.backend.service;

import com.mafija.backend.model.Role;
import com.mafija.backend.model.Team;

import java.util.EnumSet;
import java.util.List;

/** Validates a full initial composition against its team capacities. */
final class RoleCompositionValidator {

    private RoleCompositionValidator() {}

    static boolean canAssign(Role role, int mafiaSeats, int townSeats) {
        return switch (role) {
            case SILENCER, CLEANER -> mafiaSeats >= 2;
            case EXECUTIONER -> townSeats >= 1;
            default -> true;
        };
    }

    static boolean isValid(
            List<Role> roles, int players, int mafiaSeats, int neutralSeats, boolean requireCivilian
    ) {
        int townSeats = players - mafiaSeats - neutralSeats;
        if (players < 4 || players > 20 || roles.size() != players
                || mafiaSeats < 1 || townSeats < 1 || neutralSeats < 0 || neutralSeats > 1
                || (neutralSeats > 0 && players < 8)) {
            return false;
        }

        var seen = EnumSet.noneOf(Role.class);
        int mafia = 0;
        int neutral = 0;
        for (Role role : roles) {
            if (role == null || !canAssign(role, mafiaSeats, townSeats)) {
                return false;
            }
            if (!seen.add(role) && role != Role.MAFIOSO && role != Role.CIVILIAN) {
                return false;
            }
            if (role.isMafia()) {
                mafia++;
            } else if (role.getTeam() == Team.NEUTRAL) {
                neutral++;
            }
        }

        return mafia == mafiaSeats && neutral == neutralSeats
                && (!requireCivilian || seen.contains(Role.CIVILIAN));
    }
}
