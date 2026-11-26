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
import java.util.concurrent.ConcurrentHashMap;

@Service
public class GameScheduler {

    private static final Logger logger =
            LoggerFactory.getLogger(
                    GameScheduler.class
            );

    private final Map<String, Room> activeRooms =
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

        activeRooms.put(
                room.getCode(),
                room
        );
    }

    @Scheduled(fixedDelay = 500)
    public void processGames() {

        for (Map.Entry<String, Room> entry :
                activeRooms.entrySet()) {

            String code = entry.getKey();

            Room room = entry.getValue();

            try {

                boolean changed;

                synchronized (room) {

                    if (roomRepository.findByCode(code)
                            .orElse(null) != room) {

                        activeRooms.remove(code, room);

                        continue;
                    }

                    GameState game =
                            room.getGameState();

                    if (game == null) {

                        activeRooms.remove(code, room);

                        continue;
                    }

                    if (game.getPhase()
                            == GamePhase.GAME_OVER) {

                        changed = room.markGameFinished();

                        activeRooms.remove(code, room);

                    } else {

                    GamePhase previousPhase =
                            game.getPhase();

                    changed = switch (
                            game.getPhase()
                    ) {

                        case NIGHT ->
                                processNight(room);

                        case DAY_RESULTS,
                             DISCUSSION,
                             VOTING,
                             VOTE_RESULTS ->

                                dayPhaseService
                                        .processDay(room);

                        default -> false;
                    };

                    if (previousPhase
                            != game.getPhase()) {

                        logger.info(
                                "Room {}: {} -> {}, round {}",
                                code,
                                previousPhase,
                                game.getPhase(),
                                game.getRound()
                        );
                    }

                    if (game.getPhase()
                            == GamePhase.GAME_OVER) {

                        room.markGameFinished();

                        changed = true;

                        activeRooms.remove(code, room);
                    }
                    }
                }

                if (changed) {

                    webSocketHandler
                            .notifyRoomUpdated(code);
                }

            } catch (Exception exception) {

                logger.error(
                        "Unable to process room {}",
                        code,
                        exception
                );
            }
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