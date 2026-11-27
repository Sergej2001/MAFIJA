package com.mafija.backend.service;

import com.mafija.backend.dto.ParallelNightActionRequest;
import com.mafija.backend.dto.ParallelNightResponse;
import com.mafija.backend.model.*;
import com.mafija.backend.repository.RoomRepository;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ParallelNightMafiaVisibilityTest {

    private static final UUID GAME_ID = UUID.randomUUID();

    private static final String CODE = "123456";

    private ParallelNightGameService service;

    private ParallelNightActionService actionService;

    private Room room;

    private MutableClock clock;

    private ParallelNightState night;

    private Player mafia;

    private Player silencer;

    private Player civilian;

    private Player doctor;

    private Player detective;

    private Player civilian2;

    @BeforeEach
    void setUp() {

        RoomRepository repository =
                mock(RoomRepository.class);

        room = mock(Room.class);

        GameState game = mock(GameState.class);

        clock = new MutableClock();

        night = new ParallelNightState(1, clock);

        ParallelNightRulesService rules =
                new ParallelNightRulesService();

        actionService =
                new ParallelNightActionService(rules);

        service = new ParallelNightGameService(
                repository,
                rules,
                actionService
        );

        mafia = new Player("Mafia", true);
        silencer = new Player("Silencer", false);
        civilian = new Player("Civilian", false);
        doctor = new Player("Doctor", false);
        detective = new Player("Detective", false);
        civilian2 = new Player("Civilian2", false);

        List<Player> players = List.of(
                mafia,
                silencer,
                civilian,
                doctor,
                detective,
                civilian2
        );

        when(repository.findByCode(CODE))
                .thenReturn(Optional.of(room));

        when(room.getPlayers())
                .thenReturn(players);

        when(game.getGameId()).thenReturn(GAME_ID);

        when(room.getGameState())
                .thenReturn(game);

        when(game.getPhase())
                .thenReturn(GamePhase.NIGHT);

        when(game.getRound())
                .thenReturn(1);

        when(game.getParallelNightState())
                .thenReturn(night);

        when(game.getPlayerRole(mafia.getId()))
                .thenReturn(Role.MAFIOSO);

        when(game.getPlayerRole(silencer.getId()))
                .thenReturn(Role.SILENCER);

        when(game.getPlayerRole(civilian.getId()))
                .thenReturn(Role.CIVILIAN);

        when(game.getPlayerRole(doctor.getId()))
                .thenReturn(Role.DOCTOR);

        when(game.getPlayerRole(detective.getId()))
                .thenReturn(Role.DETECTIVE);

        when(game.getPlayerRole(civilian2.getId()))
                .thenReturn(Role.CIVILIAN);

        for (Player player : players) {

            when(room.findPlayerByToken(
                    player.getSessionToken()
            )).thenReturn(Optional.of(player));
        }
    }

    private ParallelNightResponse getState(Player player) {

        return service.getNightAction(
                CODE,
                player.getSessionToken()
        );
    }

    private void submit(
            Player actor,
            ParallelNightActionType type,
            Player target
    ) {

        service.submitNightAction(

                CODE,

                actor.getSessionToken(),

                new ParallelNightActionRequest(

                        GAME_ID,

                        type,

                        target.getId(),

                        1,

                        night.getMafiaVotingRound()
                )
        );
    }

    @Test
    void shouldAllowMafiaToSeeSilencerVote() {

        submit(
                silencer,
                ParallelNightActionType.MAFIA_KILL,
                civilian
        );

        assertEquals(

                civilian.getId(),

                getState(mafia)
                        .mafiaVotes()
                        .get(silencer.getId())
        );
    }

    @Test
    void shouldAllowSilencerToSeeMafiaVote() {

        submit(
                mafia,
                ParallelNightActionType.MAFIA_KILL,
                civilian
        );

        assertEquals(

                civilian.getId(),

                getState(silencer)
                        .mafiaVotes()
                        .get(mafia.getId())
        );
    }

    @Test
    void shouldReturnAllSubmittedMafiaVotes() {

        submit(
                mafia,
                ParallelNightActionType.MAFIA_KILL,
                civilian
        );

        submit(
                silencer,
                ParallelNightActionType.MAFIA_KILL,
                doctor
        );

        assertEquals(

                Map.of(
                        mafia.getId(), civilian.getId(),
                        silencer.getId(), doctor.getId()
                ),

                getState(mafia).mafiaVotes()
        );
    }

    @Test
    void shouldHideMafiaVotesFromOtherRoles() {

        submit(
                mafia,
                ParallelNightActionType.MAFIA_KILL,
                civilian
        );

        for (Player player : List.of(
                civilian,
                civilian2,
                doctor,
                detective
        )) {

            assertTrue(
                    getState(player)
                            .mafiaVotes()
                            .isEmpty()
            );
        }
    }

    @Test
    void shouldShowUpdatedMafiaVote() {

        submit(
                silencer,
                ParallelNightActionType.MAFIA_KILL,
                civilian
        );

        submit(
                silencer,
                ParallelNightActionType.MAFIA_KILL,
                doctor
        );

        assertEquals(

                doctor.getId(),

                getState(mafia)
                        .mafiaVotes()
                        .get(silencer.getId())
        );

        assertEquals(
                1,
                getState(mafia).mafiaVotes().size()
        );
    }

    @Test
    void shouldNotExposeSilencingTarget() {

        submit(
                silencer,
                ParallelNightActionType.SILENCE,
                detective
        );

        assertTrue(
                getState(mafia)
                        .mafiaVotes()
                        .isEmpty()
        );
    }

    @Test
    void shouldHideVotesFromEliminatedMafia() {

        submit(
                silencer,
                ParallelNightActionType.MAFIA_KILL,
                civilian
        );

        mafia.setAlive(false);

        assertTrue(
                getState(mafia)
                        .mafiaVotes()
                        .isEmpty()
        );
    }

    @Test
    void shouldClearVisibleVotesDuringRunoff() {

        submit(
                mafia,
                ParallelNightActionType.MAFIA_KILL,
                civilian
        );

        submit(
                silencer,
                ParallelNightActionType.MAFIA_KILL,
                doctor
        );

        clock.advanceSeconds(30);

        assertTrue(
                actionService.processDeadline(room)
        );

        assertEquals(
                2,
                night.getMafiaVotingRound()
        );

        assertTrue(
                getState(mafia)
                        .mafiaVotes()
                        .isEmpty()
        );
    }

    @Test
    void shouldIgnoreVotesOfEliminatedTeammate() {

        submit(
                silencer,
                ParallelNightActionType.MAFIA_KILL,
                civilian
        );

        silencer.setAlive(false);

        assertTrue(
                getState(mafia)
                        .mafiaVotes()
                        .isEmpty()
        );
    }

    private static class MutableClock extends Clock {

        private Instant current =
                Instant.parse("2026-01-01T12:00:00Z");

        void advanceSeconds(long seconds) {

            current = current.plusSeconds(seconds);
        }

        @Override
        public Instant instant() {

            return current;
        }

        @Override
        public ZoneId getZone() {

            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {

            return Clock.fixed(current, zone);
        }
    }
}