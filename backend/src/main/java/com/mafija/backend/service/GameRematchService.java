package com.mafija.backend.service;

import com.mafija.backend.dto.ResetGameRequest;
import com.mafija.backend.dto.RoomResponse;
import com.mafija.backend.dto.UpdateRoomSettingsRequest;

import com.mafija.backend.model.GamePhase;
import com.mafija.backend.model.GameState;
import com.mafija.backend.model.Player;
import com.mafija.backend.model.Room;
import com.mafija.backend.model.RoomSettings;
import com.mafija.backend.model.RoomStatus;

import com.mafija.backend.repository.RoomRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class GameRematchService {

    private final RoomRepository roomRepository;

    public GameRematchService(
            RoomRepository roomRepository
    ) {

        this.roomRepository = roomRepository;
    }

    public RoomResponse resetGame(

            String code,

            String sessionToken,

            ResetGameRequest request

    ) {

        Room room = findRoom(code);

        synchronized (room) {

            ensureRoomExists(code, room);

            requireHost(room, sessionToken);

            GameState game = room.getGameState();

            if (game == null
                    || room.getStatus() != RoomStatus.FINISHED
                    || game.getPhase() != GamePhase.GAME_OVER) {

                throw new ResponseStatusException(

                        HttpStatus.CONFLICT,

                        "Only a finished game can be reset"
                );
            }

            if (request == null
                    || request.gameId() == null) {

                throw new ResponseStatusException(

                        HttpStatus.BAD_REQUEST,

                        "Game ID is required"
                );
            }

            if (!game.getGameId().equals(
                    request.gameId()
            )) {

                throw new ResponseStatusException(

                        HttpStatus.CONFLICT,

                        "Invalid game ID"
                );
            }

            room.resetGame();

            return RoomResponse.from(room);
        }
    }

    public RoomResponse updateSettings(

            String code,

            String sessionToken,

            UpdateRoomSettingsRequest request

    ) {

        Room room = findRoom(code);

        synchronized (room) {

            ensureRoomExists(code, room);

            requireHost(room, sessionToken);

            if (room.getStatus() != RoomStatus.WAITING) {

                throw new ResponseStatusException(

                        HttpStatus.CONFLICT,

                        "Settings can only be changed between games"
                );
            }

            if (request == null
                    || request.maxPlayers() == null
                    || request.gameMode() == null) {

                throw new ResponseStatusException(

                        HttpStatus.BAD_REQUEST,

                        "All room settings are required"
                );
            }

            int discussionTime = RoomCustomSettings.discussionTime(request.gameMode(), request.discussionTime());
            try {
                RoomSettings settings = new RoomSettings(
                        request.maxPlayers(),
                        discussionTime,
                        request.gameMode(),
                        RoomCustomSettings.validate(request.gameMode(), request.maxPlayers(), request.customRules())
                );
                room.updateSettings(settings);

            } catch (IllegalArgumentException exception) {

                throw new ResponseStatusException(

                        HttpStatus.BAD_REQUEST,

                        exception.getMessage()
                );

            } catch (IllegalStateException exception) {

                throw new ResponseStatusException(

                        HttpStatus.CONFLICT,

                        exception.getMessage()
                );
            }

            return RoomResponse.from(room);
        }
    }

    private Room findRoom(String code) {

        return roomRepository.findByCode(code)

                .orElseThrow(() ->

                        new ResponseStatusException(

                                HttpStatus.NOT_FOUND,

                                "Room not found"
                        )
                );
    }

    private void ensureRoomExists(

            String code,

            Room room

    ) {

        if (roomRepository.findByCode(code)
                .orElse(null) != room) {

            throw new ResponseStatusException(

                    HttpStatus.NOT_FOUND,

                    "Room no longer exists"
            );
        }
    }

    private Player requireHost(

            Room room,

            String sessionToken

    ) {

        if (sessionToken == null
                || sessionToken.isBlank()) {

            throw new ResponseStatusException(

                    HttpStatus.UNAUTHORIZED,

                    "Session token is required"
            );
        }

        Player player =
                room.findPlayerByToken(sessionToken)

                        .orElseThrow(() ->

                                new ResponseStatusException(

                                        HttpStatus.UNAUTHORIZED,

                                        "Invalid session token"
                                )
                        );

        if (!player.isHost()) {

            throw new ResponseStatusException(

                    HttpStatus.FORBIDDEN,

                    "Only the host can perform this action"
            );
        }

        return player;
    }
}