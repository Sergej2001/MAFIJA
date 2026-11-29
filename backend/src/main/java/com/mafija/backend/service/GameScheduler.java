package com.mafija.backend.service;

import com.mafija.backend.model.GamePhase;
import com.mafija.backend.model.GameState;
import com.mafija.backend.model.Room;

import com.mafija.backend.repository.RoomRepository;

import com.mafija.backend.websocket.RoomWebSocketHandler;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class GameScheduler {

    private static final Logger logger =
            LoggerFactory.getLogger(
                    GameScheduler.class
            );

    private record ActiveGame(Room room, UUID gameId) {}

    private final Map<String, ActiveGame> activeRooms =
            new ConcurrentHashMap<>();

    private final ParallelNightActionService parallelNightActionService;

    private final ParallelNightResolutionService
            parallelNightResolutionService;

    private final DayPhaseService dayPhaseService;

    private final RoomWebSocketHandler webSocketHandler;

    private final RoomRepository roomRepository;

    public GameScheduler(
            ParallelNightActionService parallelNightActionService,
            ParallelNightResolutionService parallelNightResolutionService,
            DayPhaseService dayPhaseService,
            RoomWebSocketHandler webSocketHandler,
            RoomRepository roomRepository
    ) {

        this.parallelNightActionService =
                parallelNightActionService;

        this.parallelNightResolutionService =
                parallelNightResolutionService;

        this.dayPhaseService =
                dayPhaseService;

        this.webSocketHandler =
                webSocketHandler;

        this.roomRepository =
                roomRepository;
    }

    public void registerRoom(Room room) {
        synchronized (room) {
            GameState game = room.getGameState();
            activeRooms.put(room.getCode(), new ActiveGame(room, game.getGameId()));
        }
    }

    boolean finishOnDeparture(Room room) {
        return dayPhaseService.finishOnDeparture(room);
    }

    public void unregisterRoom(Room room) {
        activeRooms.computeIfPresent(room.getCode(), (code, active) -> active.room() == room ? null : active);
    }

    @Scheduled(fixedDelay = 500)
    public void processGames() {
        for (var entry : activeRooms.entrySet()) {
            String code = entry.getKey();
            ActiveGame registration = entry.getValue();

            try {
                if (processGame(code, registration)) {
                    webSocketHandler.notifyRoomUpdated(code);
                }
            } catch (Exception exception) {
                logger.error("Unable to process room {}", code, exception);
            }
        }
    }

    private boolean processGame(String code, ActiveGame registration) {
        Room room = registration.room();

        synchronized (room) {
            GameState game = room.getGameState();
            if (roomRepository.findByCode(code).orElse(null) != room ||
                    game == null ||
                    !registration.gameId().equals(game.getGameId())) {
                activeRooms.remove(code, registration);
                return false;
            }

            GamePhase previousPhase = game.getPhase();
            boolean changed = switch (previousPhase) {
                case ROLE_REVEAL -> game.processRoleRevealTimeout(() -> dayPhaseService.finishOnDeparture(room));
                case NIGHT -> processNight(room);
                case DAY_RESULTS, DISCUSSION, VOTING, VOTE_RESULTS ->
                        dayPhaseService.processDay(room);
                case GAME_OVER -> false;
            };

            if (room.allMembersDeparted()) {
                game.endAbandonedGame();
                roomRepository.deleteByCode(code);
                activeRooms.remove(code, registration);
                return true;
            }

            if (previousPhase != game.getPhase()) {
                logger.info("Room {}: {} -> {}, round {}",
                        code, previousPhase, game.getPhase(), game.getRound());
            }

            if (game.getPhase() == GamePhase.GAME_OVER) {
                changed = room.markGameFinished() || changed;
                activeRooms.remove(code, registration);
            }

            return changed;
        }
    }

    private boolean processNight(Room room) {

        GameState game = room.getGameState();

        if (game == null
                || game.getPhase() != GamePhase.NIGHT) {

            return false;
        }

        boolean changed =
                parallelNightActionService.processDeadline(room);

        if (game.getParallelNightState() != null
                && game.getParallelNightState().isCompleted()) {

            boolean resolved =
                    parallelNightResolutionService.resolveNight(room);

            return changed || resolved;
        }

        return changed;
    }
}