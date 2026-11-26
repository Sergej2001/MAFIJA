package com.mafija.backend.model;

import java.security.SecureRandom;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

public class GameState {

    private GamePhase phase;

    private int round;

    private final Map<UUID, Role> playerRoles;

    private final Set<UUID> readyPlayers;

    private final UUID silencerPartnerId;

    public GameState(
            List<Player> players,
            List<Role> roles
    ) {

        if (players.size() != roles.size()) {
            throw new IllegalArgumentException(
                    "Players and roles count must match"
            );
        }

        this.phase = GamePhase.ROLE_REVEAL;
        this.round = 1;

        this.playerRoles = new HashMap<>();
        this.readyPlayers = new HashSet<>();

        for (int i = 0; i < players.size(); i++) {
            playerRoles.put(
                    players.get(i).getId(),
                    roles.get(i)
            );
        }

        this.silencerPartnerId =
                assignSilencerPartner();
    }

    private UUID assignSilencerPartner() {

        if (!playerRoles.containsValue(Role.SILENCER)) {
            return null;
        }

        List<UUID> mafiaPlayers = playerRoles
                .entrySet()
                .stream()
                .filter(entry ->
                        entry.getValue() == Role.MAFIOSO)
                .map(Map.Entry::getKey)
                .toList();

        if (mafiaPlayers.isEmpty()) {
            throw new IllegalStateException(
                    "Silencer requires a mafia partner"
            );
        }

        SecureRandom random = new SecureRandom();

        return mafiaPlayers.get(
                random.nextInt(mafiaPlayers.size())
        );
    }

    public synchronized GamePhase getPhase() {
        return phase;
    }

    public synchronized int getRound() {
        return round;
    }

    public synchronized Role getPlayerRole(UUID playerId) {
        return playerRoles.get(playerId);
    }

    public synchronized UUID getSilencerPartnerId() {
        return silencerPartnerId;
    }

    public synchronized List<UUID> getMafiaPlayerIds() {

        return playerRoles.entrySet()
                .stream()
                .filter(entry ->
                        entry.getValue().isMafia())
                .map(Map.Entry::getKey)
                .toList();
    }

    public synchronized boolean isPlayerReady(
            UUID playerId
    ) {
        return readyPlayers.contains(playerId);
    }

    public synchronized int getReadyPlayerCount() {
        return readyPlayers.size();
    }

    public synchronized int getPlayerCount() {
        return playerRoles.size();
    }

    public synchronized void markPlayerReady(
            UUID playerId
    ) {

        if (!playerRoles.containsKey(playerId)) {
            throw new IllegalArgumentException(
                    "Player is not part of this game"
            );
        }

        if (phase != GamePhase.ROLE_REVEAL) {
            return;
        }

        readyPlayers.add(playerId);

        if (readyPlayers.size() == playerRoles.size()) {
            phase = GamePhase.NIGHT;
        }
    }
}