package com.mafija.backend.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.mafija.backend.model.GameMode;
import com.mafija.backend.model.GamePhase;
import com.mafija.backend.model.Role;
import com.mafija.backend.model.Team;
import com.mafija.backend.model.VoteOutcome;
import com.mafija.backend.model.Winner;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record CinemaSnapshot(int schemaVersion, UUID cinemaGeneration, long publicRevision,
                             long audioSequence, Instant serverNow, PublicState state) {

    public enum Phase {
        WAITING, ROLE_REVEAL, NIGHT, DAY_RESULTS, DISCUSSION, VOTING, VOTE_RESULTS, GAME_OVER;

        public static Phase from(GamePhase phase) { return valueOf(phase.name()); }
    }

    public record PublicState(String roomCode, GameMode mode, int capacity, UUID gameId, Phase phase,
                              int round, Instant deadline, List<Member> roster, Morning morning,
                              Ballot ballot, Winner winner,
                              @JsonInclude(JsonInclude.Include.NON_NULL) List<FinalDossier> finalDossiers) {
        public PublicState {
            roster = List.copyOf(roster);
            if (finalDossiers != null) finalDossiers = List.copyOf(finalDossiers);
        }
    }

    public record FinalDossier(String nickname, Role finalRole, Team finalTeam, FinalPlayerStatus finalStatus) {}

    public record Member(String nickname, boolean host, boolean alive, boolean departed) {}
    public record Elimination(String nickname, @JsonInclude(JsonInclude.Include.NON_NULL) Role role) {}
    public record Morning(List<Elimination> eliminated, List<String> revived) {
        public Morning {
            eliminated = List.copyOf(eliminated);
            revived = List.copyOf(revived);
        }
    }
    public record VoteTotal(String nickname, int votes) {}
    public record Ballot(VoteOutcome outcome, Elimination eliminated, List<VoteTotal> totals, int skipVotes) {
        public Ballot { totals = List.copyOf(totals); }
    }
}
