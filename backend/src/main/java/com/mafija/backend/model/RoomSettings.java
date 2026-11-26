package com.mafija.backend.model;

public record RoomSettings(
        int maxPlayers,
        int discussionTime,
        GameMode gameMode
) {
}