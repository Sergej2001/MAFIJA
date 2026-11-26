package com.mafija.backend.model;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

public class Room {

    private final UUID id;
    private final String code;
    private final RoomSettings settings;
    private final List<Player> players;
    private final Instant createdAt;

    private RoomStatus status;

    public Room(
            String code,
            RoomSettings settings,
            Player host
    ) {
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

    public RoomSettings getSettings() {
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

    public synchronized void setStatus(RoomStatus status) {
        this.status = status;
    }

    public synchronized boolean isFull() {
        return players.size() >= settings.maxPlayers();
    }

    public synchronized void addPlayer(Player player) {
        if (status != RoomStatus.WAITING) {
            throw new IllegalStateException(
                    "Game has already started"
            );
        }

        if (isFull()) {
            throw new IllegalStateException("Room is full");
        }

        players.add(player);
    }
}