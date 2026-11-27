package com.mafija.backend.model;

import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public class Room {

    private final UUID id;
    private final String code;
    private RoomSettings settings;
    private final List<Player> players;
    private final Instant createdAt;

    private GameState gameState;
    private RoomStatus status;

    private final Clock clock;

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
        this.createdAt = Instant.now();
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

    public Instant getCreatedAt() {
        return createdAt;
    }

    public synchronized RoomStatus getStatus() {
        return status;
    }

    public synchronized void setStatus(
            RoomStatus status
    ) {
        this.status = status;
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

        return players.stream()

                .filter(player ->
                        player.getSessionToken()
                                .equals(sessionToken)
                )

                .findFirst();
    }

    public synchronized GameState getGameState() {
        return gameState;
    }

    public synchronized void startGame(
            List<Role> roles
    ) {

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
                clock
        );

        for (Player player : players) {

            player.setAlive(true);
        }

        this.gameState = newGame;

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

        for (Player player : players) {

            player.setAlive(true);
        }

        this.gameState = null;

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

        int discussionTime =
                newSettings.discussionTime();

        if (discussionTime != 60
                && discussionTime != 120
                && discussionTime != 180) {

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

        boolean removed = players.removeIf(
                player ->
                        player.getId().equals(playerId)
        );

        if (!removed || players.isEmpty()) {

            return;
        }

        boolean hostExists = players.stream()
                .anyMatch(Player::isHost);

        if (!hostExists) {

            players.getFirst().setHost(true);
        }
    }
}