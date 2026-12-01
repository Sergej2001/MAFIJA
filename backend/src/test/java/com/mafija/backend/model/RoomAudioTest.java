package com.mafija.backend.model;

import com.mafija.backend.support.ParallelNightFixture;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import static com.mafija.backend.model.RoomAudio.Action.*;
import static org.junit.jupiter.api.Assertions.*;

class RoomAudioTest {
    private final ParallelNightFixture clock = new ParallelNightFixture();
    private final Player host = new Player("Host", true);
    private final Player guest = new Player("Guest", false);
    private final Player other = new Player("Other", false);
    private final Room room = new Room("123456", new RoomSettings(8, 60, GameMode.CLASSIC), host, clock);
    private final RoomAudio audio = room.audio();
    private final UUID hostDevice = UUID.randomUUID();
    private final UUID guestDevice = UUID.randomUUID();
    private long readinessSequence;

    RoomAudioTest() {
        room.addPlayer(guest);
        room.addPlayer(other);
    }

    @Test
    void hostIsPreferredOnlyWithConsentAndFreshPresence() {
        assertNull(audio.status().candidateId());
        send(host, ACCEPT, null, null, null, null);
        assertNull(audio.status().candidateId());
        expect(409, () -> send(host, READY, hostDevice, null, null, null));
        ready(host, hostDevice);
        assertEquals(host.getId(), audio.status().candidateId());
        var lease = acquire(host, hostDevice, null, 0);
        assertEquals(5, Duration.between(lease.serverTime(), lease.expiresAt()).toSeconds());
        expect(409, () -> send(host, READY, UUID.randomUUID(), null, null, null));
        assertNull(audio.status().proposal());
    }

    @Test
    void declineAndUnansweredProposalPreserveExistingGrant() {
        startHost();
        propose(guest);
        assertEquals(host.getId(), audio.status().activePlayerId());
        assertFalse(audio.status().transferring());
        respond(guest, DECLINE);
        assertEquals(host.getId(), audio.status().activePlayerId());
        assertFalse(audio.status().transferring());
        assertNull(audio.status().proposal());
    }

    @Test
    void acceptedTransferWaitsForExactReleaseAndLeavesHostUntouched() {
        var old = startHost();
        ready(guest, guestDevice);
        propose(guest);
        respond(guest, ACCEPT);
        assertTrue(audio.status().transferring());
        expect(409, () -> acquire(guest, guestDevice, null, 0));
        send(host, RELEASE, guestDevice, old.epoch(), null, null);
        assertTrue(audio.status().transferring());
        send(host, RELEASE, hostDevice, old.epoch(), null, null);
        var next = acquire(guest, guestDevice, null, 0);
        assertTrue(next.epoch() > old.epoch());
        send(host, RELEASE, hostDevice, old.epoch(), null, null);
        assertEquals(guest.getId(), audio.status().activePlayerId());
        assertTrue(host.isHost());
        assertFalse(guest.isHost());
    }

    @Test
    void fallbackWaitsForExpiredLeaseAndDoesNotReturnAutomatically() {
        var old = startHost();
        propose(guest);
        respond(guest, ACCEPT);
        clock.advanceTo(old.expiresAt().minusSeconds(1));
        ready(guest, guestDevice);
        expect(409, () -> acquire(guest, guestDevice, null, 0));
        clock.advanceTo(old.expiresAt());
        expect(409, () -> acquire(host, hostDevice, old.epoch(), 1));
        acquire(guest, guestDevice, null, 0);
        ready(host, hostDevice);
        assertEquals(guest.getId(), audio.status().candidateId());
    }

    @Test
    void renewalSequenceIsIdempotentAndOlderRequestsCannotExtendIt() {
        var initial = startHost();
        clock.advanceTo(initial.serverTime().plusSeconds(2));
        ready(host, hostDevice);
        var renewed = acquire(host, hostDevice, initial.epoch(), 1);
        clock.advanceTo(renewed.serverTime().plusSeconds(1));
        assertEquals(renewed.expiresAt(), acquire(host, hostDevice, initial.epoch(), 1).expiresAt());
        expect(409, () -> acquire(host, hostDevice, initial.epoch(), 0));
        expect(409, () -> acquire(host, hostDevice, initial.epoch(), 3));
        clock.advanceTo(renewed.expiresAt());
        assertNull(audio.status().activePlayerId());
    }

    @Test
    void withdrawalDrainsAndCanLeaveRoomWithoutAudio() {
        var old = startHost();
        send(host, WITHDRAW, null, null, null, null);
        assertTrue(audio.status().transferring());
        assertNull(audio.status().candidateId());
        expect(409, () -> acquire(host, hostDevice, old.epoch(), 1));
        clock.advanceTo(old.expiresAt());
        assertNull(audio.status().activePlayerId());
    }

    @Test
    void hostActionsAreRevisionGuardedAndOnlyTargetCanAccept() {
        var status = audio.status();
        expect(403, () -> audio.execute(guest, command(status, SELECT, guest.getId(), null)));
        propose(guest);
        expect(409, () -> audio.execute(host, command(status, SELECT, other.getId(), null)));
        var pending = audio.status();
        expect(409, () -> audio.execute(other, command(pending, ACCEPT, null, pending.proposal().requestId())));
    }

    @Test
    void newGameFencesOldContextAndEliminatedMembersRemainEligible() {
        room.addPlayer(new Player("Fourth", false));
        var old = startHost();
        var waiting = audio.status();
        room.startGame(List.of(Role.MAFIOSO, Role.CIVILIAN, Role.CIVILIAN, Role.CIVILIAN));
        assertTrue(audio.status().transferring());
        expect(409, () -> audio.execute(host, command(waiting, SELECT, guest.getId(), null)));
        audio.execute(host, new RoomAudio.Command(RELEASE, old.contextId(), old.gameId(), null, null,
                hostDevice, old.epoch(), null, null));
        guest.setAlive(false);
        propose(guest);
        respond(guest, ACCEPT);
        ready(guest, guestDevice);
        assertEquals(room.getGameState().getGameId(), acquire(guest, guestDevice, null, 0).gameId());
        room.requestDeparture(host);
        assertTrue(guest.isHost());
        assertFalse(audio.status().transferring());
        assertEquals(guest.getId(), audio.status().activePlayerId());
        room.requestDeparture(guest);
        assertTrue(audio.status().transferring());
        assertFalse(audio.status().members().stream().anyMatch(member -> member.playerId().equals(guest.getId())));
        expect(400, () -> propose(guest));
    }

    @Test
    void simultaneousAcquireRequestsOnlyGrantTheCandidate() throws Exception {
        startHost();
        propose(guest);
        respond(guest, ACCEPT);
        ready(guest, guestDevice);
        clock.advanceTo(clock.instant().plusSeconds(5));
        ready(guest, guestDevice);
        ready(host, hostDevice);
        try (var pool = java.util.concurrent.Executors.newFixedThreadPool(2)) {
            var gate = new java.util.concurrent.CyclicBarrier(2);
            var first = pool.submit(() -> {
                gate.await(5, java.util.concurrent.TimeUnit.SECONDS);
                synchronized (room) { return acquire(guest, guestDevice, null, 0).epoch(); }
            });
            var second = pool.submit(() -> {
                gate.await(5, java.util.concurrent.TimeUnit.SECONDS);
                synchronized (room) { expect(409, () -> acquire(host, hostDevice, null, 0)); }
                return null;
            });
            assertTrue(first.get(5, java.util.concurrent.TimeUnit.SECONDS) > 0);
            second.get(5, java.util.concurrent.TimeUnit.SECONDS);
        }
    }

    @Test
    void rematchRotatesWaitingContextAndDiscardsPreviousReadiness() {
        room.addPlayer(new Player("Fourth", false));
        var originalLobby = audio.status();
        send(host, ACCEPT, null, null, null, null);
        room.startGame(List.of(Role.MAFIOSO, Role.CIVILIAN, Role.CIVILIAN, Role.CIVILIAN));
        startHost();
        room.getGameState().endAbandonedGame();
        room.resetGame();
        assertNull(audio.status().gameId());
        assertNull(audio.status().candidateId());
        expect(409, () -> audio.execute(host, command(originalLobby, SELECT, guest.getId(), null)));
        assertTrue(audio.status().members().stream().filter(member -> member.playerId().equals(host.getId()))
                .findFirst().orElseThrow().consent());
    }

    @Test
    void unavailableHostFallsBackToEarliestConsentingReadyMember() {
        propose(guest);
        respond(guest, ACCEPT);
        propose(other);
        respond(other, ACCEPT);
        var old = startHost();
        ready(other, UUID.randomUUID());
        ready(guest, guestDevice);
        send(host, UNAVAILABLE, hostDevice, null, null, null);
        assertTrue(audio.status().transferring());
        assertEquals(guest.getId(), audio.status().candidateId());
        expect(409, () -> acquire(guest, guestDevice, null, 0));
        send(host, RELEASE, hostDevice, old.epoch(), null, null);
        acquire(guest, guestDevice, null, 0);
        ready(host, hostDevice);
        assertEquals(guest.getId(), audio.status().activePlayerId());
        assertEquals(guest.getId(), audio.status().candidateId());
    }

    @Test
    void narratorLanguageIsHostOnlyAndPersistsAcrossGames() {
        var status = audio.status();
        assertEquals("sr", status.narratorLanguage());
        var english = new RoomAudio.Command(SET_NARRATOR_LANGUAGE, status.contextId(), status.gameId(),
                null, null, null, null, null, status.revision(), "en");
        expect(403, () -> audio.execute(guest, english));
        var invalid = new RoomAudio.Command(SET_NARRATOR_LANGUAGE, status.contextId(), status.gameId(),
                null, null, null, null, null, status.revision(), "fr");
        expect(400, () -> audio.execute(host, invalid));
        assertEquals("en", audio.execute(host, english).status().narratorLanguage());
        expect(409, () -> audio.execute(host, english));
        room.addPlayer(new Player("Fourth", false));
        room.startGame(List.of(Role.MAFIOSO, Role.CIVILIAN, Role.CIVILIAN, Role.CIVILIAN));
        assertEquals("en", audio.status().narratorLanguage());
        room.getGameState().finishAtDepartureBoundary(new GameResult(Winner.DRAW, 1, List.of()));
        room.resetGame();
        assertEquals("en", audio.status().narratorLanguage());
    }

    @Test
    void newHostCanChangeRoomAudioWithoutResettingExistingDeviceConsent() {
        room.addPlayer(new Player("Fourth", false));
        room.startGame(List.of(Role.MAFIOSO, Role.CIVILIAN, Role.CIVILIAN, Role.CIVILIAN));
        var oldGrant = startHost();
        var otherDevice = UUID.randomUUID();
        ready(other, otherDevice);
        propose(other);
        respond(other, ACCEPT);
        send(host, RELEASE, hostDevice, oldGrant.epoch(), null, null);
        acquire(other, otherDevice, null, 0);

        assertTrue(room.requestDeparture(host, Set.of(guest.getId())));
        assertTrue(guest.isHost());
        assertFalse(host.isHost());
        var status = audio.status();
        assertEquals(other.getId(), status.activePlayerId());
        assertTrue(status.members().stream().anyMatch(member -> member.playerId().equals(other.getId()) && member.consent()));
        assertTrue(status.members().stream().noneMatch(member -> member.playerId().equals(host.getId())));
        var english = new RoomAudio.Command(SET_NARRATOR_LANGUAGE, status.contextId(), status.gameId(),
                null, null, null, null, null, status.revision(), "en");
        expect(403, () -> audio.execute(host, english));
        expect(403, () -> audio.execute(other, english));
        var updated = audio.execute(guest, english).status();
        assertEquals("en", updated.narratorLanguage());
        assertEquals(other.getId(), updated.activePlayerId());
        expect(403, () -> audio.execute(other, command(updated, SELECT, guest.getId(), null)));
        propose(guest);
        assertEquals(guest.getId(), audio.status().proposal().playerId());
        assertEquals(other.getId(), audio.status().activePlayerId());
    }

    @Test
    void audioScenePublishesOnlyNightDeadlineAndAggregateMorningResults() {
        var fourth = new Player("Fourth", false);
        room.addPlayer(fourth);
        room.startGame(List.of(Role.MAFIOSO, Role.CIVILIAN, Role.CIVILIAN, Role.CIVILIAN));
        var game = room.getGameState();
        List.of(host, guest, other, fourth).forEach(player -> game.markPlayerReady(player.getId()));
        var night = game.getParallelNightState();
        var deadline = night.getDeadline();
        assertEquals(new RoomAudio.Scene("NIGHT", 1, null, null, deadline, 0, 0, null, deadline), audio.status().scene());

        clock.advanceTo(deadline.plusMillis(1));
        assertTrue(night.resolveDeadline(Set.of(), Set.of()));
        game.completeParallelNight(new NightResult(1, List.of(guest.getId()), host.getId(), List.of(other.getId())), null);
        assertEquals(new RoomAudio.Scene("DAY_RESULTS", 1, null, null, null, 1, 1, null, game.getDayState().getDeadline()), audio.status().scene());
    }

    @Test
    void audioSceneCarriesOnlyPublicPhaseAndPublishedWinner() {
        assertEquals(new RoomAudio.Scene("WAITING", 0, null, null, null, 0, 0, null, null), audio.status().scene());
        room.addPlayer(new Player("Fourth", false));
        room.startGame(List.of(Role.MAFIOSO, Role.CIVILIAN, Role.CIVILIAN, Role.CIVILIAN));
        assertEquals(new RoomAudio.Scene("ROLE_REVEAL", 1, null, null, null, 0, 0, null, room.getGameState().getRoleRevealDeadline()), audio.status().scene());
        room.getGameState().finishAtDepartureBoundary(new GameResult(Winner.DRAW, 1, List.of()));
        assertEquals(new RoomAudio.Scene("GAME_OVER", 1, null, Winner.DRAW, null, 0, 0, null, null), audio.status().scene());
        room.resetGame();
        assertEquals("WAITING", audio.status().scene().phase());
    }

    @Test
    void readinessOrdersBothDirectionsAndDuplicatesDoNotExtendFreshness() {
        send(host, ACCEPT, null, null, null, null);
        assertTrue(room.recordPresence(host.getSessionToken()));
        var first = audio.status();
        state(host, READY, hostDevice, 2, first);
        expect(409, () -> state(host, UNAVAILABLE, hostDevice, 1, first));
        assertEquals(host.getId(), audio.status().candidateId());
        state(host, UNAVAILABLE, hostDevice, 4, first);
        state(host, UNAVAILABLE, hostDevice, 4, first);
        expect(409, () -> state(host, READY, hostDevice, 3, first));
        expect(409, () -> state(host, READY, hostDevice, 4, first));
        assertNull(audio.status().candidateId());
        for (long sequence = 5; sequence < 11; sequence += 2) {
            state(host, READY, hostDevice, sequence, first);
            assertEquals(host.getId(), audio.status().candidateId());
            state(host, UNAVAILABLE, hostDevice, sequence + 1, first);
            assertNull(audio.status().candidateId());
        }
        state(host, READY, hostDevice, 11, first);
        clock.advanceTo(clock.instant().plusSeconds(4));
        state(host, READY, hostDevice, 11, first);
        clock.advanceTo(clock.instant().plusSeconds(1));
        assertNull(audio.status().candidateId());
    }

    @Test
    void renewedInstanceFencesRetiredAndUnboundRequestsAndRematchChangesScope() {
        send(host, ACCEPT, null, null, null, null);
        assertTrue(room.recordPresence(host.getSessionToken()));
        state(host, READY, hostDevice, 1, audio.status());
        var previous = audio.status();
        state(host, UNAVAILABLE, hostDevice, 2, previous);
        var replacement = UUID.randomUUID();
        state(host, READY, replacement, 1, previous);
        var newGrant = acquire(host, replacement, null, 0);
        expect(409, () -> state(host, UNAVAILABLE, hostDevice, 999, audio.status()));
        expect(409, () -> state(host, READY, hostDevice, 999, audio.status()));
        state(host, UNAVAILABLE, replacement, 2, audio.status());
        expect(409, () -> state(host, READY, UUID.randomUUID(), 1, previous));
        assertTrue(audio.status().transferring());
        assertEquals(host.getId(), audio.status().activePlayerId());
        send(host, RELEASE, replacement, newGrant.epoch(), null, null);
        assertNull(audio.status().activePlayerId());

        room.addPlayer(new Player("Fourth", false));
        room.startGame(List.of(Role.MAFIOSO, Role.CIVILIAN, Role.CIVILIAN, Role.CIVILIAN));
        var playing = audio.status();
        expect(409, () -> state(host, READY, replacement, 3, previous));
        state(host, READY, replacement, 1, playing);
        room.getGameState().finishAtDepartureBoundary(new GameResult(Winner.DRAW, 1, List.of()));
        room.resetGame();
        expect(409, () -> state(host, UNAVAILABLE, replacement, 2, playing));
        state(host, READY, replacement, 1, audio.status());

        var anotherRoom = new Room("222222", new RoomSettings(4, 60, GameMode.CLASSIC), host, clock);
        var crossRoom = new RoomAudio.Command(UNAVAILABLE, playing.contextId(), playing.gameId(),
                null, null, replacement, null, null, playing.revision(), null, 99L);
        expect(409, () -> anotherRoom.audio().execute(host, crossRoom));
    }

    @Test
    void cancelAndAcceptAreExclusiveAndCancelPreservesDeviceConsentAndLease() {
        var original = startHost();
        propose(guest);
        respond(guest, ACCEPT);
        propose(guest);
        var pending = audio.status();
        var cancel = command(pending, CANCEL_PROPOSAL, null, pending.proposal().requestId());
        var accept = command(pending, ACCEPT, null, pending.proposal().requestId());
        expect(403, () -> audio.execute(other, cancel));
        var result = audio.execute(host, cancel).status();
        assertNull(result.proposal());
        assertEquals(pending.scene(), result.scene());
        assertEquals(host.getId(), result.activePlayerId());
        assertTrue(result.members().stream().anyMatch(member -> guest.getId().equals(member.playerId()) && member.consent()));
        expect(409, () -> audio.execute(guest, accept));
        assertEquals(original.epoch(), acquire(host, hostDevice, original.epoch(), 1).epoch());

        propose(guest);
        var latest = audio.status();
        expect(409, () -> audio.execute(host, cancel));
        respond(guest, ACCEPT);
        expect(409, () -> audio.execute(host, command(latest, CANCEL_PROPOSAL, null, latest.proposal().requestId())));
    }

    private void state(Player player, RoomAudio.Action action, UUID instance, long sequence, RoomAudio.Status scope) {
        audio.execute(player, new RoomAudio.Command(action, scope.contextId(), scope.gameId(), null,
                null, instance, null, null, scope.revision(), null, sequence));
    }

    private RoomAudio.Grant startHost() {
        send(host, ACCEPT, null, null, null, null);
        ready(host, hostDevice);
        return acquire(host, hostDevice, null, 0);
    }

    private void ready(Player player, UUID instance) {
        room.recordPresence(player.getSessionToken());
        send(player, READY, instance, null, null, null);
    }

    private RoomAudio.Grant acquire(Player player, UUID instance, Long epoch, long sequence) {
        return send(player, ACQUIRE, instance, epoch, sequence, null).grant();
    }

    @Test
    void cinemaTvSharesOneLeaseAndCannotReleaseItsPhysicalFenceEarly() {
        var phone = startHost();
        var tv = pairTv();
        var device = UUID.randomUUID();
        tvCommand(READY, device, null, null, null, 1L);
        assertEquals(host.getId(), audio.status().candidateId());
        selectTv(tv);
        var proposal = audio.status().proposal();
        tvCommand(ACCEPT, device, proposal.requestId(), null, null, null);
        assertTrue(audio.status().transferring());
        expect(409, () -> tvCommand(ACQUIRE, device, null, null, 0L, null));
        send(host, RELEASE, hostDevice, phone.epoch(), null, null);
        var permit = tvCommand(ACQUIRE, device, null, null, 0L, null).grant();
        assertTrue(permit.epoch() > phone.epoch());
        assertEquals(tv, audio.status().activePlayerId());
        assertEquals(3, room.getPlayers().size());
        propose(host);
        assertTrue(audio.status().transferring());
        expect(403, () -> tvCommand(RELEASE, device, null, permit.epoch(), null, null));
        expect(409, () -> acquire(host, hostDevice, null, 0));
        clock.advanceTo(clock.instant().plusSeconds(5));
        ready(host, hostDevice);
        assertTrue(acquire(host, hostDevice, null, 0).epoch() > permit.epoch());
        assertEquals(host.getId(), audio.status().activePlayerId());
        tvCommand(READY, device, null, null, null, 2L);
        assertEquals(host.getId(), audio.status().candidateId());
    }

    @Test
    void cancelTvProposalAndRejectUnauthorisedOrStaleCommands() {
        var phone = startHost();
        var tv = pairTv();
        var device = UUID.randomUUID();
        tvCommand(READY, device, null, null, null, 1L);
        expect(403, () -> audio.execute(guest, command(audio.status(), SELECT_TV, tv, null)));
        selectTv(tv);
        var proposal = audio.status().proposal();
        expect(409, () -> tvCommand(ACCEPT, UUID.randomUUID(), proposal.requestId(), null, null, null));
        audio.execute(host, command(audio.status(), CANCEL_PROPOSAL, null, proposal.requestId()));
        expect(409, () -> tvCommand(ACCEPT, device, proposal.requestId(), null, null, null));
        expect(403, () -> tvCommand(SET_NARRATOR_LANGUAGE, device, null, null, null, null));
        assertEquals(phone.epoch(), acquire(host, hostDevice, phone.epoch(), 1).epoch());
    }

    @Test
    void unavailableTvFallsBackAndOnlyAHostCanSelectItAgain() {
        var tv = pairTv();
        var device = UUID.randomUUID();
        tvCommand(READY, device, null, null, null, 1L);
        assertNull(audio.status().candidateId());
        selectTv(tv);
        tvCommand(ACCEPT, device, audio.status().proposal().requestId(), null, null, null);
        var grant = tvCommand(ACQUIRE, device, null, null, 0L, null).grant();
        tvCommand(UNAVAILABLE, device, null, null, null, 2L);
        expect(409, () -> tvCommand(READY, device, null, null, null, 1L));
        assertTrue(audio.status().transferring());
        clock.advanceTo(clock.instant().plusSeconds(5));
        send(host, ACCEPT, null, null, null, null);
        ready(host, hostDevice);
        assertTrue(acquire(host, hostDevice, null, 0).epoch() > grant.epoch());
        tvCommand(READY, device, null, null, null, 3L);
        assertEquals(host.getId(), audio.status().candidateId());
    }

    @Test
    void replacementKeepsOldFenceAndMixIsHostOnly() {
        var tv = pairTv();
        var device = UUID.randomUUID();
        tvCommand(READY, device, null, null, null, 1L);
        selectTv(tv);
        tvCommand(ACCEPT, device, audio.status().proposal().requestId(), null, null, null);
        tvCommand(ACQUIRE, device, null, null, 0L, null);
        var status = audio.status();
        var mix = new RoomAudio.Mix(30, 20, 10, 70, 100);
        var command = new RoomAudio.Command(SET_CINEMA_MIX, status.contextId(), status.gameId(),
                null, null, null, null, null, status.revision(), null, null, mix);
        expect(403, () -> audio.execute(guest, command));
        audio.execute(host, command);
        assertEquals(mix, room.cinema().audio(null).status().mix());
        room.cinema().command(RoomCinema.Action.DISCONNECT, null);
        expect(401, () -> audio.tv(tv, null));
        var replacement = pairTv();
        assertNotEquals(tv, replacement);
        assertTrue(audio.status().transferring());
        assertEquals(tv, audio.status().activePlayerId());
        assertEquals(mix, room.cinema().audio(null).status().mix());
    }

    @Test
    void gameBoundaryKeepsThePairButOnlyCarriesTheSameBrowserInstance() {
        room.addPlayer(new Player("Fourth", false));
        var tv = pairTv();
        var device = UUID.randomUUID();
        tvCommand(READY, device, null, null, null, 1L);
        selectTv(tv);
        tvCommand(ACCEPT, device, audio.status().proposal().requestId(), null, null, null);
        var waiting = tvCommand(ACQUIRE, device, null, null, 0L, null).grant();

        room.startGame(List.of(Role.MAFIOSO, Role.DETECTIVE, Role.CIVILIAN, Role.CIVILIAN));
        assertTrue(audio.status().transferring());
        assertEquals(tv, room.cinema().audio(null).status().generation());
        clock.advanceTo(waiting.expiresAt().minusSeconds(1));
        tvCommand(READY, device, null, null, null, 2L);
        clock.advanceTo(waiting.expiresAt());
        tvCommand(READY, device, null, null, null, 3L);
        var playing = tvCommand(ACQUIRE, device, null, null, 0L, null).grant();
        assertTrue(playing.epoch() > waiting.epoch());

        room.getGameState().finishAtDepartureBoundary(new GameResult(Winner.DRAW, 1, List.of()));
        room.resetGame();
        var reopened = UUID.randomUUID();
        tvCommand(READY, reopened, null, null, null, 1L);
        clock.advanceTo(playing.expiresAt());
        send(host, ACCEPT, null, null, null, null);
        ready(host, hostDevice);
        assertFalse(room.cinema().audio(null).status().candidate());
        expect(409, () -> tvCommand(ACQUIRE, reopened, null, null, 0L, null));
    }

    private UUID pairTv() {
        var cinema = room.cinema();
        cinema.command(RoomCinema.Action.ENABLE, null);
        cinema.beginPairing(cinema.command(RoomCinema.Action.ISSUE, null).code());
        cinema.command(RoomCinema.Action.APPROVE, cinema.status().attemptId());
        return audio.status().cinema().deviceId();
    }

    private void selectTv(UUID id) {
        audio.execute(host, command(audio.status(), SELECT_TV, id, null));
    }

    private RoomAudio.TvResult tvCommand(RoomAudio.Action action, UUID instance, UUID request,
                                         Long epoch, Long sequence, Long readinessSequence) {
        var status = room.cinema().audio(null).status();
        return room.cinema().audio(new RoomAudio.Command(action, status.contextId(), status.gameId(),
                null, request, instance, epoch, sequence, status.revision(), null, readinessSequence));
    }

    private void propose(Player target) {
        var currentHost = room.getPlayers().stream().filter(Player::isHost).findFirst().orElseThrow();
        var status = audio.status();
        audio.execute(currentHost, command(status, SELECT, target.getId(), null));
    }

    private void respond(Player target, RoomAudio.Action action) {
        var status = audio.status();
        audio.execute(target, command(status, action, null, status.proposal().requestId()));
    }

    private RoomAudio.Command command(RoomAudio.Status status, RoomAudio.Action action, UUID target, UUID request) {
        return new RoomAudio.Command(action, status.contextId(), status.gameId(), target, request, null, null, null, status.revision());
    }

    private RoomAudio.Result send(Player player, RoomAudio.Action action, UUID instance, Long epoch, Long sequence, UUID request) {
        var status = audio.status();
        return audio.execute(player, new RoomAudio.Command(action, status.contextId(), status.gameId(),
                null, request, instance, epoch, sequence, status.revision(), null,
                action == READY || action == UNAVAILABLE ? ++readinessSequence : null));
    }

    private void expect(int status, Runnable action) {
        assertEquals(status, assertThrows(ResponseStatusException.class, action::run).getStatusCode().value());
    }
}
