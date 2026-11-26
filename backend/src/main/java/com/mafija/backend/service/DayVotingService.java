package com.mafija.backend.service;

import com.mafija.backend.model.DayState;
import com.mafija.backend.model.DayVote;
import com.mafija.backend.model.GameState;
import com.mafija.backend.model.Player;
import com.mafija.backend.model.Role;
import com.mafija.backend.model.VoteOutcome;
import com.mafija.backend.model.VoteResult;

import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class DayVotingService {

    public VoteResult calculateResult(

            DayState day,

            GameState game,

            List<Player> players

    ) {

        Set<UUID> eligibleVoters = players
                .stream()
                .filter(Player::isAlive)
                .map(Player::getId)
                .collect(Collectors.toSet());

        Map<UUID, Integer> voteCounts =
                new HashMap<>();

        int skipVotes = 0;

        int submittedVotes = 0;

        for (Map.Entry<UUID, DayVote> entry :
                day.getVotes().entrySet()) {

            UUID voterId = entry.getKey();

            DayVote vote = entry.getValue();

            if (!eligibleVoters.contains(voterId)) {

                continue;
            }

            if (!vote.skip()) {

                if (!eligibleVoters.contains(
                        vote.targetId()
                )) {

                    continue;
                }

                if (voterId.equals(
                        vote.targetId()
                )) {

                    continue;
                }
            }

            Role role = game.getPlayerRole(
                    voterId
            );

            int weight =
                    role == Role.MAYOR ? 2 : 1;

            submittedVotes++;

            if (vote.skip()) {

                skipVotes += weight;

            } else {

                voteCounts.merge(

                        vote.targetId(),

                        weight,

                        Integer::sum
                );
            }
        }

        if (submittedVotes == 0) {

            return new VoteResult(

                    day.getRound(),

                    VoteOutcome.NO_VOTES,

                    null,

                    voteCounts,

                    skipVotes,

                    eligibleVoters.size(),

                    submittedVotes
            );
        }

        int maxPlayerVotes = voteCounts
                .values()
                .stream()
                .mapToInt(Integer::intValue)
                .max()
                .orElse(0);

        if (skipVotes > maxPlayerVotes) {

            return new VoteResult(

                    day.getRound(),

                    VoteOutcome.SKIPPED,

                    null,

                    voteCounts,

                    skipVotes,

                    eligibleVoters.size(),

                    submittedVotes
            );
        }

        List<UUID> topCandidates = voteCounts
                .entrySet()
                .stream()
                .filter(entry ->
                        entry.getValue()
                                == maxPlayerVotes
                )
                .map(Map.Entry::getKey)
                .toList();

        if (topCandidates.size() != 1 ||

                skipVotes == maxPlayerVotes) {

            return new VoteResult(

                    day.getRound(),

                    VoteOutcome.TIE,

                    null,

                    voteCounts,

                    skipVotes,

                    eligibleVoters.size(),

                    submittedVotes
            );
        }

        return new VoteResult(

                day.getRound(),

                VoteOutcome.ELIMINATED,

                topCandidates.getFirst(),

                voteCounts,

                skipVotes,

                eligibleVoters.size(),

                submittedVotes
        );
    }
}