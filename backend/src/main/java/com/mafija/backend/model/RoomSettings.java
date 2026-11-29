package com.mafija.backend.model;

import com.fasterxml.jackson.annotation.JsonInclude;

public record RoomSettings(
        int maxPlayers,
        int discussionTime,
        GameMode gameMode,
        @JsonInclude(JsonInclude.Include.NON_NULL) CustomRules customRules
) {
    public RoomSettings(int maxPlayers, int discussionTime, GameMode gameMode) {
        this(maxPlayers, discussionTime, gameMode, gameMode == GameMode.CUSTOM ? CustomRules.defaults() : null);
    }
    public static boolean validDiscussionTime(GameMode mode, int seconds) {
        return seconds == 60 || seconds == 120 || seconds == 180
                || (mode == GameMode.CUSTOM && seconds == 300);
    }
}
