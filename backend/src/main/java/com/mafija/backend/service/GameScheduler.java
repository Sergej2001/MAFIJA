package com.mafija.backend.service;

import com.mafija.backend.model.GamePhase;
import com.mafija.backend.model.GameState;
import com.mafija.backend.model.NightStage;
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

    private final NightActionService nightActionService;

    private final NightResolutionService
            nightResolutionService;

    private final RoomWebSocketHandler webSocketHandler;

    private final RoomRepository roomRepository;

    public GameScheduler(
            NightActionService nightActionService,
            NightResolutionService nightResolutionService,
            RoomWebSocketHandler webSocketHandler,
            RoomRepository roomRepository
    ) {

        this.nightActionService =
                nightActionService;

        this.nightResolutionService =
                nightResolutionService;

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

                boolean changed = false;

                synchronized (room) {

                    if (roomRepository.findByCode(code)
                            .orElse(null) != room) {

                        activeRooms.remove(code, room);

                        continue;
                    }

                    GameState game = room.getGameState();

                    if (game == null ||
                            game.getPhase()
                                    == GamePhase.GAME_OVER) {

                        activeRooms.remove(code, room);

                        continue;
                    }

                    if (game.getPhase()
                            != GamePhase.NIGHT) {

                        continue;
                    }

                    if (game.getNightState() == null) {

                        continue;
                    }

                    changed = nightActionService
                            .processTimeout(room);

                    if (game.getNightState().getStage()
                            == NightStage.COMPLETED) {

                        nightResolutionService
                                .resolveNight(room);

                        changed = true;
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
}