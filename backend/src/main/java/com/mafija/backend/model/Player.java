package com.mafija.backend.model;

import java.security.SecureRandom;
import java.util.Base64;
import java.util.UUID;

public class Player {

    private static final SecureRandom RANDOM =
            new SecureRandom();

    private final UUID id;
    private final String nickname;
    private final String sessionToken;

    private boolean host;
    private boolean alive;

    public Player(String nickname, boolean host) {
        this.id = UUID.randomUUID();
        this.nickname = nickname;
        this.sessionToken = generateSessionToken();
        this.host = host;
        this.alive = true;
    }

    private static String generateSessionToken() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);

        return Base64.getUrlEncoder()
                .withoutPadding()
                .encodeToString(bytes);
    }

    public UUID getId() {
        return id;
    }

    public String getNickname() {
        return nickname;
    }

    public String getSessionToken() {
        return sessionToken;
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