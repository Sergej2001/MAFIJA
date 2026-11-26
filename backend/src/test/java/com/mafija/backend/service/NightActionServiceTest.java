package com.mafija.backend.service;

import com.mafija.backend.dto.NightActionRequest;
import com.mafija.backend.model.*;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class NightActionServiceTest {

    private final NightActionService service =
            new NightActionService();

    private final Player mafia =
            new Player("Marko", true);

    private final Player silencer =
            new Player("Nikola", false);

    private final Player doctor =
            new Player("Ana", false);

    private final Player detective =
            new Player("Stefan", false);

    private final Player civilian =
            new Player("Milica", false);

    private final Player civilian2 =
            new Player("Petar", false);

    private final List<Player> players =
            List.of(
                    mafia,
                    silencer,
                    doctor,
                    detective,
                    civilian,
                    civilian2
            );

    private Room room;

    private GameState game;

    private NightState night;

    @BeforeEach
    void setUp() {

        game = new GameState(
                players,
                List.of(
                        Role.MAFIOSO,
                        Role.SILENCER,
                        Role.DOCTOR,
                        Role.DETECTIVE,
                        Role.CIVILIAN,
                        Role.CIVILIAN
                )
        );

        for (Player player : players) {

            game.markPlayerReady(
                    player.getId()
            );
        }

        night = game.getNightState();

        room = mock(Room.class);

        when(room.getGameState())
                .thenReturn(game);

        when(room.getPlayers())
                .thenReturn(players);
    }

    private NightActionRequest action(
            NightActionType type,
            Player target
    ) {

        return new NightActionRequest(
                type,
                target.getId(),
                night.getRound(),
                night.getMafiaVotingRound()
        );
    }

    @Test
    void shouldCreateNightWhenEveryoneIsReady() {

        assertNotNull(night);

        assertEquals(
                NightStage.MAFIA,
                night.getStage()
        );
    }

    @Test
    void shouldAllowMafiaToVote() {

        service.submitAction(
                room,
                mafia,
                action(
                        NightActionType.MAFIA_KILL,
                        civilian
                )
        );

        assertEquals(
                civilian.getId(),
                night.getMafiaVotes().get(
                        mafia.getId()
                )
        );
    }

    @Test
    void shouldResolveWhenAllMafiaMembersVote() {

        service.submitAction(
                room,
                mafia,
                action(
                        NightActionType.MAFIA_KILL,
                        civilian
                )
        );

        service.submitAction(
                room,
                silencer,
                action(
                        NightActionType.MAFIA_KILL,
                        civilian
                )
        );

        assertEquals(
                civilian.getId(),
                night.getMafiaTarget()
        );

        assertEquals(
                NightStage.SILENCER,
                night.getStage()
        );
    }

    @Test
    void shouldRepeatMafiaVotingOnTie() {

        service.submitAction(
                room,
                mafia,
                action(
                        NightActionType.MAFIA_KILL,
                        civilian
                )
        );

        service.submitAction(
                room,
                silencer,
                action(
                        NightActionType.MAFIA_KILL,
                        civilian2
                )
        );

        assertEquals(
                NightStage.MAFIA,
                night.getStage()
        );

        assertEquals(
                2,
                night.getMafiaVotingRound()
        );
    }

    @Test
    void shouldRejectCivilianMafiaVote() {

        var exception = assertThrows(
                ResponseStatusException.class,
                () -> service.submitAction(
                        room,
                        civilian,
                        action(
                                NightActionType.MAFIA_KILL,
                                civilian2
                        )
                )
        );

        assertEquals(
                HttpStatus.FORBIDDEN,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldRejectAttackOnMafiaMember() {

        var exception = assertThrows(
                ResponseStatusException.class,
                () -> service.submitAction(
                        room,
                        mafia,
                        action(
                                NightActionType.MAFIA_KILL,
                                silencer
                        )
                )
        );

        assertEquals(
                HttpStatus.BAD_REQUEST,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldAllowSilencerToSilencePlayer() {

        night.advanceStage();

        service.submitAction(
                room,
                silencer,
                action(
                        NightActionType.SILENCE,
                        civilian
                )
        );

        assertEquals(
                civilian.getId(),
                night.getSilencedPlayer()
        );

        assertEquals(
                NightStage.DOCTOR,
                night.getStage()
        );
    }

    @Test
    void shouldAllowDoctorToHealHimself() {

        night.advanceStage();
        night.advanceStage();

        service.submitAction(
                room,
                doctor,
                action(
                        NightActionType.HEAL,
                        doctor
                )
        );

        assertEquals(
                doctor.getId(),
                night.getHealedPlayer()
        );
    }

    @Test
    void shouldRejectDetectiveInvestigatingHimself() {

        night.advanceStage();
        night.advanceStage();
        night.advanceStage();

        var exception = assertThrows(
                ResponseStatusException.class,
                () -> service.submitAction(
                        room,
                        detective,
                        action(
                                NightActionType.INVESTIGATE,
                                detective
                        )
                )
        );

        assertEquals(
                HttpStatus.BAD_REQUEST,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldSkipMissingBodyguard() {

        night.advanceStage();
        night.advanceStage();
        night.advanceStage();

        service.submitAction(
                room,
                detective,
                action(
                        NightActionType.INVESTIGATE,
                        mafia
                )
        );

        assertEquals(
                NightStage.COMPLETED,
                night.getStage()
        );
    }

    @Test
    void shouldRejectEliminatedPlayerAction() {

        mafia.setAlive(false);

        var exception = assertThrows(
                ResponseStatusException.class,
                () -> service.submitAction(
                        room,
                        mafia,
                        action(
                                NightActionType.MAFIA_KILL,
                                civilian
                        )
                )
        );

        assertEquals(
                HttpStatus.FORBIDDEN,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldRejectEliminatedTarget() {

        civilian.setAlive(false);

        var exception = assertThrows(
                ResponseStatusException.class,
                () -> service.submitAction(
                        room,
                        mafia,
                        action(
                                NightActionType.MAFIA_KILL,
                                civilian
                        )
                )
        );

        assertEquals(
                HttpStatus.BAD_REQUEST,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldRemoveSilencerAbilityWhenPartnerDies() {

        mafia.setAlive(false);

        assertTrue(
                game.updateSilencerRole(players)
        );

        assertEquals(
                Role.MAFIOSO,
                game.getPlayerRole(
                        silencer.getId()
                )
        );
    }

    @Test
    void shouldKeepSilencerAbilityWhilePartnerAlive() {

        assertFalse(
                game.updateSilencerRole(players)
        );

        assertEquals(
                Role.SILENCER,
                game.getPlayerRole(
                        silencer.getId()
                )
        );
    }

    @Test
    void shouldRejectActionFromPreviousVotingRound() {

        NightActionRequest oldVote =
                action(
                        NightActionType.MAFIA_KILL,
                        civilian
                );

        service.submitAction(
                room,
                mafia,
                oldVote
        );

        service.submitAction(
                room,
                silencer,
                action(
                        NightActionType.MAFIA_KILL,
                        civilian2
                )
        );

        var exception = assertThrows(
                ResponseStatusException.class,
                () -> service.submitAction(
                        room,
                        mafia,
                        oldVote
                )
        );

        assertEquals(
                HttpStatus.CONFLICT,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldSkipEliminatedDoctor() {

        doctor.setAlive(false);

        night.advanceStage();
        night.advanceStage();

        service.skipUnavailableStages(room);

        assertEquals(
                NightStage.DETECTIVE,
                night.getStage()
        );
    }
}