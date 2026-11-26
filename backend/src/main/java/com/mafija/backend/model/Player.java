package com.mafija.backend.model;

import java.util.UUID;

public class Player {

    private final UUID id;
    private final String nickname;
    private boolean host;
    private boolean alive;

    public Player(String nickname, boolean host) {
        this.id = UUID.randomUUID();
        this.nickname = nickname;
        this.host = host;
        this.alive = true;
    }

    public UUID getId() {
        return id;
    }

    public String getNickname() {
        return nickname;
    }

    public boolean isHost() {
        return host;
    }

    public void setHost(boolean host) {
        this.host = host;
    }

    public boolean isAlive() {
        return alive;
    }

    public void setAlive(boolean alive) {
        this.alive = alive;
    }
}