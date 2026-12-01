package com.mafija.backend.model;

import java.time.Clock;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

public class Room {

    private final UUID id;
    private final String code;
    private RoomSettings settings;
    private final List<Player> players;
    private final Map<UUID, Instant> presence = new HashMap<>();
    private static final long PRESENCE_SECONDS = 30;

    private GameState gameState;
    private RoomStatus status;

    private final Clock clock;
    private final RoomAudio audio = new RoomAudio(this);

    private final RoomCinema cinema = new RoomCinema(this);

    public RoomCinema cinema() { return cinema; }

    public RoomAudio audio() { return audio; }

    Instant audioTime() { return clock.instant(); }

    boolean hasFreshPresence(UUID playerId, Instant now) {
        var expiry = presence.get(playerId);
        return expiry != null && expiry.isAfter(now);
    }

    public Room(
            String code,
            RoomSettings settings,
            Player host
    ) {
        this(code, settings, host, Clock.systemUTC());
    }

    public Room(String code, RoomSettings settings, Player host, Clock clock) {
        this.clock = clock;

        this.id = UUID.randomUUID();
        this.code = code;
        this.settings = settings;
        this.players = new ArrayList<>();
        this.status = RoomStatus.WAITING;

        this.players.add(host);
    }

    public UUID getId() {
        return id;
    }

    public String getCode() {
        return code;
    }

    public synchronized RoomSettings getSettings() {
        return settings;
    }

    public synchronized List<Player> getPlayers() {
        return List.copyOf(players);
    }

    public synchronized RoomStatus getStatus() {
        return status;
    }

    public synchronized boolean isFull() {
        return players.size() >= settings.maxPlayers();
    }

    public synchronized boolean isEmpty() {
        return players.isEmpty();
    }

    public synchronized Optional<Player> findPlayerByToken(
            String sessionToken
    ) {

        return findRetainedPlayerByToken(sessionToken).filter(player ->
                gameState == null || gameState.departureStatus(player.getId()) == null);
    }

    public synchronized Optional<Player> findRetainedPlayerByToken(String sessionToken) {
        return players.stream()

                .filter(player ->
                        player.getSessionToken()
                                .equals(sessionToken)
                )

                .findFirst();
    }

    public synchronized boolean recordPresence(String token) {
        return findPlayerByToken(token).map(player -> {
            presence.put(player.getId(), clock.instant().plusSeconds(PRESENCE_SECONDS));
            return true;
        }).orElse(false);
    }

    public synchronized boolean requestDeparture(Player player) {
        var now = clock.instant();
        presence.entrySet().removeIf(entry -> !entry.getValue().isAfter(now));
        return requestDeparture(player, presence.keySet());
    }

    public synchronized boolean requestDeparture(Player player, Set<UUID> connectedPlayers) {
        if (!gameState.requestDeparture(player.getId())) return false;
        audio.remove(player.getId());
        if (player.isHost()) {
            cinema.hostChanged();
            player.setHost(false);
            var remaining = players.stream()
                    .filter(candidate -> gameState.departureStatus(candidate.getId()) == null)
                    .toList();
            remaining.stream().filter(candidate -> connectedPlayers.contains(candidate.getId())).findFirst()
                    .or(() -> remaining.stream().findFirst())
                    .ifPresent(candidate -> candidate.setHost(true));
        }
        return true;
    }

    public synchronized boolean finalizeDepartures() {
        return gameState.finalizeDepartures(players);
    }

    public synchronized boolean allMembersDeparted() {
        return players.stream().allMatch(player ->
                gameState.departureStatus(player.getId()) == GameState.DepartureStatus.DEPARTED);
    }

    public synchronized GameState getGameState() {
        return gameState;
    }

    public synchronized void startGame(
            List<Role> roles
    ) {
        startGame(roles, null);
    }

    public synchronized void startGame(List<Role> roles, UUID fixedExecutionerTarget) {

        if (status != RoomStatus.WAITING) {

            throw new IllegalStateException(
                    "Game has already started"
            );
        }

        if (players.size() < 4) {

            throw new IllegalStateException(
                    "At least four players are required"
            );
        }

        GameState newGame = new GameState(
                List.copyOf(players),
                roles,
                clock,
                fixedExecutionerTarget,
                settings
        );

        for (Player player : players) {

            player.setAlive(true);
        }

        this.gameState = newGame;
        audio.changeGame(newGame.getGameId());

        this.status = RoomStatus.IN_PROGRESS;
    }

    public synchronized boolean markGameFinished() {

        if (status == RoomStatus.FINISHED) {

            return false;
        }

        if (status != RoomStatus.IN_PROGRESS
                || gameState == null
                || gameState.getPhase() != GamePhase.GAME_OVER) {

            return false;
        }

        this.status = RoomStatus.FINISHED;

        return true;
    }

    public synchronized void resetGame() {

        if (gameState == null
                || gameState.getPhase() != GamePhase.GAME_OVER) {

            throw new IllegalStateException(
                    "Only a finished game can be reset"
            );
        }

        players.removeIf(player -> {
            if (gameState.departureStatus(player.getId()) == null) return false;
            presence.remove(player.getId());
            return true;
        });

        for (Player player : players) {

            player.setAlive(true);
        }

        this.gameState = null;
        audio.changeGame(null);

        this.status = RoomStatus.WAITING;
    }

    public synchronized void updateSettings(
            RoomSettings newSettings
    ) {

        if (status != RoomStatus.WAITING) {

            throw new IllegalStateException(
                    "Settings can only be changed between games"
            );
        }

        if (newSettings == null
                || newSettings.maxPlayers() < 4
                || newSettings.maxPlayers() > 20
                || newSettings.gameMode() == null) {

            throw new IllegalArgumentException(
                    "Invalid room settings"
            );
        }

        if (newSettings.maxPlayers() < players.size()) {

            throw new IllegalArgumentException(
                    "Maximum players cannot be lower than current player count"
            );
        }

        if (!RoomSettings.validDiscussionTime(newSettings.gameMode(), newSettings.discussionTime())) {

            throw new IllegalArgumentException(
                    "Invalid discussion time"
            );
        }

        this.settings = newSettings;
    }

    public synchronized void addPlayer(
            Player player
    ) {

        if (status != RoomStatus.WAITING) {

            throw new IllegalStateException(
                    "Game has already started"
            );
        }

        if (isFull()) {

            throw new IllegalStateException(
                    "Room is full"
            );
        }

        players.add(player);
    }

    public synchronized void removePlayer(
            UUID playerId
    ) {

        presence.remove(playerId);
        boolean removed = players.removeIf(
                player ->
                        player.getId().equals(playerId)
        );

        if (removed) audio.remove(playerId);
        if (!removed || players.isEmpty()) {

            return;
        }

        boolean hostExists = players.stream()
                .anyMatch(Player::isHost);

        if (!hostExists) {
            cinema.hostChanged();
            players.getFirst().setHost(true);
        }
    }
}