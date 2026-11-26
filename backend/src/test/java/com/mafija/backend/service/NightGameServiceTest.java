package com.mafija.backend.service;

import com.mafija.backend.dto.NightActionRequest;
import com.mafija.backend.model.*;
import com.mafija.backend.repository.RoomRepository;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class NightGameServiceTest {

    private final RoomRepository repository =
            mock(RoomRepository.class);

    private final NightActionService actionService =
            new NightActionService();

    private final NightGameService service =
            new NightGameService(
                    repository,
                    actionService
            );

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

    private static final String CODE = "123456";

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

        when(repository.findByCode(CODE))
                .thenReturn(Optional.of(room));

        when(room.findPlayerByToken(anyString()))
                .thenAnswer(invocation -> {

                    String token =
                            invocation.getArgument(0);

                    return players.stream()
                            .filter(player ->
                                    player.getSessionToken()
                                            .equals(token)
                            )
                            .findFirst();
                });
    }

    @Test
    void shouldAllowMafiaToSeeAvailableTargets() {

        var response = service.getNightAction(
                CODE,
                mafia.getSessionToken()
        );

        assertTrue(response.canAct());

        assertEquals(
                NightActionType.MAFIA_KILL,
                response.actionType()
        );

        assertEquals(
                4,
                response.availableTargets().size()
        );

        assertNotNull(response.deadline());
    }

    @Test
    void shouldHideMafiaMembersFromTargets() {

        var response = service.getNightAction(
                CODE,
                mafia.getSessionToken()
        );

        assertTrue(
                response.availableTargets()
                        .stream()
                        .noneMatch(player ->
                                player.id()
                                        .equals(mafia.getId()) ||

                                player.id()
                                        .equals(silencer.getId())
                        )
        );
    }

    @Test
    void shouldHideNightActionsFromCivilian() {

        var response = service.getNightAction(
                CODE,
                civilian.getSessionToken()
        );

        assertFalse(response.canAct());

        assertNull(response.actionType());

        assertNull(response.deadline());

        assertTrue(
                response.availableTargets().isEmpty()
        );

        assertTrue(
                response.mafiaVoteCounts().isEmpty()
        );
    }

    @Test
    void shouldRejectInvalidSessionToken() {

        var exception = assertThrows(
                ResponseStatusException.class,
                () -> service.getNightAction(
                        CODE,
                        "invalid-token"
                )
        );

        assertEquals(
                HttpStatus.UNAUTHORIZED,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldRejectMissingSessionToken() {

        var exception = assertThrows(
                ResponseStatusException.class,
                () -> service.getNightAction(
                        CODE,
                        null
                )
        );

        assertEquals(
                HttpStatus.UNAUTHORIZED,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldAllowDoctorToSelectHimself() {

        night.advanceStage();
        night.advanceStage();

        var response = service.getNightAction(
                CODE,
                doctor.getSessionToken()
        );

        assertTrue(response.canAct());

        assertEquals(
                NightActionType.HEAL,
                response.actionType()
        );

        assertTrue(
                response.availableTargets()
                        .stream()
                        .anyMatch(player ->
                                player.id()
                                        .equals(doctor.getId())
                        )
        );
    }

    @Test
    void shouldPreventDetectiveFromSelectingHimself() {

        night.advanceStage();
        night.advanceStage();
        night.advanceStage();

        var response = service.getNightAction(
                CODE,
                detective.getSessionToken()
        );

        assertEquals(
                NightActionType.INVESTIGATE,
                response.actionType()
        );

        assertTrue(
                response.availableTargets()
                        .stream()
                        .noneMatch(player ->
                                player.id()
                                        .equals(detective.getId())
                        )
        );
    }

    @Test
    void shouldExcludeEliminatedTargets() {

        civilian.setAlive(false);

        var response = service.getNightAction(
                CODE,
                mafia.getSessionToken()
        );

        assertTrue(
                response.availableTargets()
                        .stream()
                        .noneMatch(player ->
                                player.id()
                                        .equals(civilian.getId())
                        )
        );
    }

    @Test
    void shouldPreventEliminatedPlayerFromActing() {

        mafia.setAlive(false);

        var response = service.getNightAction(
                CODE,
                mafia.getSessionToken()
        );

        assertFalse(response.alive());

        assertFalse(response.canAct());
    }

    @Test
    void shouldSubmitMafiaVote() {

        var response = service.submitNightAction(

                CODE,

                mafia.getSessionToken(),

                new NightActionRequest(
                        NightActionType.MAFIA_KILL,
                        civilian.getId(),
                        1,
                        1
                )
        );

        assertEquals(
                civilian.getId(),
                response.selectedTargetId()
        );

        assertEquals(
                1,
                response.mafiaVoteCounts()
                        .get(civilian.getId())
        );
    }

    @Test
    void shouldRejectCivilianSubmittingMafiaVote() {

        var exception = assertThrows(

                ResponseStatusException.class,

                () -> service.submitNightAction(

                        CODE,

                        civilian.getSessionToken(),

                        new NightActionRequest(
                                NightActionType.MAFIA_KILL,
                                civilian2.getId(),
                                1,
                                1
                        )
                )
        );

        assertEquals(
                HttpStatus.FORBIDDEN,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldHideInvestigationFromCivilian() {

        var exception = assertThrows(
                ResponseStatusException.class,
                () -> service.getInvestigation(
                        CODE,
                        civilian.getSessionToken()
                )
        );

        assertEquals(
                HttpStatus.FORBIDDEN,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldRejectNightResultsBeforeResolution() {

        var exception = assertThrows(
                ResponseStatusException.class,
                () -> service.getNightResult(
                        CODE,
                        civilian.getSessionToken()
                )
        );

        assertEquals(
                HttpStatus.CONFLICT,
                exception.getStatusCode()
        );
    }

    private void completeNight() {

        night.submitMafiaVote(
                mafia.getId(),
                civilian.getId()
        );

        night.submitMafiaVote(
                silencer.getId(),
                civilian.getId()
        );

        night.resolveMafiaVoting(
                Set.of(
                        mafia.getId(),
                        silencer.getId()
                )
        );

        night.submitSilence(
                civilian2.getId()
        );

        night.advanceStage();

        night.submitInvestigation(
                mafia.getId()
        );

        night.advanceStage();

        new NightResolutionService()
                .resolveNight(room);
    }

    @Test
    void shouldReturnPublicNightResults() {

        completeNight();

        var response = service.getNightResult(
                CODE,
                civilian2.getSessionToken()
        );

        assertEquals(1, response.round());

        assertEquals(
                1,
                response.eliminatedPlayers().size()
        );

        assertEquals(
                civilian.getId(),
                response.eliminatedPlayers()
                        .getFirst()
                        .id()
        );

        assertEquals(
                civilian2.getId(),
                response.silencedPlayer().id()
        );
    }

    @Test
    void shouldReturnPrivateInvestigationResult() {

        completeNight();

        var response = service.getInvestigation(
                CODE,
                detective.getSessionToken()
        );

        assertEquals(
                mafia.getId(),
                response.targetId()
        );

        assertTrue(response.mafia());
    }

    @Test
    void shouldShowOnlyTiedCandidatesInRunoff() {

        night.submitMafiaVote(
                mafia.getId(),
                civilian.getId()
        );

        night.submitMafiaVote(
                silencer.getId(),
                civilian2.getId()
        );

        night.resolveMafiaVoting(
                Set.of(
                        mafia.getId(),
                        silencer.getId()
                )
        );

        var response = service.getNightAction(
                CODE,
                mafia.getSessionToken()
        );

        assertEquals(
                2,
                response.mafiaVotingRound()
        );

        assertEquals(
                2,
                response.availableTargets().size()
        );

        assertTrue(
                response.mafiaVoteCounts().isEmpty()
        );
    }
}