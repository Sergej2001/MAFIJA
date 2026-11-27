package com.mafija.backend.service;

import com.mafija.backend.model.*;
import com.mafija.backend.support.ParallelNightFixture;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class ParallelNightLifecycleTest {

    private final ParallelNightFixture clock = new ParallelNightFixture();
    private final Player mafia = new Player("Mafia", true);
    private final Player silencer = new Player("Silencer", false);
    private final Player doctor = new Player("Doctor", false);
    private final Player detective = new Player("Detective", false);
    private final Player civilian = new Player("Civilian", false);
    private final Room room = new Room("481516", new RoomSettings(8, 60, GameMode.EXTENDED), mafia, clock);
    private final ParallelNightActionService actions = new ParallelNightActionService(new ParallelNightRulesService());
    private GameState game;

    @BeforeEach
    void startNight() {
        List.of(silencer, doctor, detective, civilian, new Player("Guard", false),
                new Player("Second civilian", false), new Player("Third civilian", false)).forEach(room::addPlayer);
        room.startGame(List.of(Role.MAFIOSO, Role.SILENCER, Role.DOCTOR, Role.DETECTIVE,
                Role.CIVILIAN, Role.BODYGUARD, Role.CIVILIAN, Role.CIVILIAN));
        game = room.getGameState();
        room.getPlayers().forEach(player -> game.markPlayerReady(player.getId()));
    }

    @Test
    void doctorAndSilencerCanRepeatTheirTargetsTheNextNight() {
        playProtectedNight(1);
        advanceToNextNight();

        assertEquals(2, game.getRound());
        assertNull(game.getParallelNightState().getSelectedTarget(doctor.getId(), ParallelNightActionType.HEAL));
        assertNull(game.getParallelNightState().getSelectedTarget(silencer.getId(), ParallelNightActionType.SILENCE));
        playProtectedNight(2);
    }

    @Test
    void silencerKeepsAbilityWhilePartnerLivesAndLosesItAfterPartnerDies() {
        assertEquals(mafia.getId(), game.getSilencerPartnerId());
        clock.finish(room);
        assertEquals(Role.SILENCER, game.getPlayerRole(silencer.getId()));

        advanceToNextNight();
        mafia.setAlive(false);
        clock.finish(room);

        assertEquals(Role.MAFIOSO, game.getPlayerRole(silencer.getId()));
        assertEquals(List.of(ParallelNightActionType.MAFIA_KILL),
                new ParallelNightRulesService().getAvailableActions(game.getPlayerRole(silencer.getId())));
    }

    private void advanceToNextNight() {
        game.startDiscussion(60);
        clock.advanceTo(game.getDayState().getDeadline());
        game.startVoting();
        game.completeVoting(new VoteResult(1, VoteOutcome.NO_VOTES, null, Map.of(), 0, room.getPlayers().size(), 0));
        clock.advanceTo(game.getDayState().getDeadline());
        game.startNextNight();
    }

    private void playProtectedNight(int round) {
        actions.submitAction(room, mafia, ParallelNightActionType.MAFIA_KILL, civilian.getId(), round, 1);
        actions.submitAction(room, doctor, ParallelNightActionType.HEAL, civilian.getId(), round, 1);
        actions.submitAction(room, silencer, ParallelNightActionType.SILENCE, detective.getId(), round, 1);
        clock.finish(room);

        assertEquals(GamePhase.DAY_RESULTS, game.getPhase());
        assertTrue(civilian.isAlive());
        assertTrue(game.getNightResult().eliminatedPlayerIds().isEmpty());
        assertEquals(detective.getId(), game.getNightResult().silencedPlayerId());
    }
}
