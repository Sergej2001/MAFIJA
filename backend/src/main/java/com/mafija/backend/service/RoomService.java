package com.mafija.backend.service;

import com.mafija.backend.dto.CreateRoomRequest;
import com.mafija.backend.dto.JoinRoomRequest;
import com.mafija.backend.dto.RoomResponse;
import com.mafija.backend.dto.RoomSessionResponse;
import com.mafija.backend.model.Player;
import com.mafija.backend.model.Room;
import com.mafija.backend.model.RoomSettings;
import com.mafija.backend.model.RoomStatus;
import com.mafija.backend.repository.RoomRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.security.SecureRandom;

@Service
public class RoomService {

    private final RoomRepository roomRepository;
    private final SecureRandom random = new SecureRandom();

    public RoomService(RoomRepository roomRepository) {
        this.roomRepository = roomRepository;
    }

    public RoomSessionResponse createRoom(
            CreateRoomRequest request
    ) {
        String nickname = validateNickname(
                request.nickname()
        );

        validateDiscussionTime(
                request.discussionTime()
        );

        if (request.maxPlayers() < 4 ||
                request.maxPlayers() > 20 ||
                request.gameMode() == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid room settings"
            );
        }

        Player host = new Player(nickname, true);

        RoomSettings settings = new RoomSettings(
                request.maxPlayers(),
                request.discussionTime(),
                request.gameMode(),
                RoomCustomSettings.validate(request.gameMode(), request.maxPlayers(), request.customRules())
        );

        for (int attempt = 0; attempt < 100; attempt++) {

            String code = generateRoomCode();

            Room room = new Room(
                    code,
                    settings,
                    host
            );

            if (roomRepository.save(room)) {
                return new RoomSessionResponse(
                        host.getId(),
                        host.getSessionToken(),
                        RoomResponse.from(room)
                );
            }
        }

        throw new ResponseStatusException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "Unable to generate room code"
        );
    }

    public RoomSessionResponse joinRoom(
            String code,
            JoinRoomRequest request
    ) {
        Room room = findRoom(code);

        String nickname = validateNickname(
                request.nickname()
        );

        synchronized (room) {

            verifyRoomExists(room);

            if (room.getStatus() != RoomStatus.WAITING) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Game has already started"
                );
            }

            if (room.isFull()) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Room is full"
                );
            }

            boolean nicknameExists = room.getPlayers()
                    .stream()
                    .anyMatch(player ->
                            player.getNickname()
                                    .equalsIgnoreCase(nickname)
                    );

            if (nicknameExists) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Nickname is already taken"
                );
            }

            Player player = new Player(
                    nickname,
                    false
            );

            room.addPlayer(player);

            return new RoomSessionResponse(
                    player.getId(),
                    player.getSessionToken(),
                    RoomResponse.from(room)
            );
        }
    }

    public RoomResponse getRoom(String code) {
        Room room = findRoom(code);

        synchronized (room) {
            verifyRoomExists(room);
            return RoomResponse.from(room);
        }
    }

    public void leaveRoom(
            String code,
            String sessionToken
    ) {
        Room room = findRoom(code);

        synchronized (room) {

            verifyRoomExists(room);

            Player player = authenticatePlayer(
                    room,
                    sessionToken
            );

            if (room.getStatus() != RoomStatus.WAITING) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Cannot leave an active game"
                );
            }

            room.removePlayer(player.getId());

            if (room.isEmpty()) {
                roomRepository.deleteByCode(code);
            }
        }
    }

    private Player authenticatePlayer(
            Room room,
            String sessionToken
    ) {
        if (sessionToken == null ||
                sessionToken.isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Missing session token"
            );
        }

        return room.findPlayerByToken(sessionToken)
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.UNAUTHORIZED,
                                "Invalid session token"
                        )
                );
    }

    private void verifyRoomExists(Room room) {
        boolean exists = roomRepository
                .findByCode(room.getCode())
                .filter(current -> current == room)
                .isPresent();

        if (!exists) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Room not found"
            );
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

    private String generateRoomCode() {
        return String.valueOf(
                100000 + random.nextInt(900000)
        );
    }

    private String validateNickname(String nickname) {
        String normalized = nickname == null
                ? ""
                : nickname.strip();

        if (normalized.length() < 2 ||
                normalized.length() > 20) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Nickname must contain 2 to 20 characters"
            );
        }

        return normalized;
    }

    private void validateDiscussionTime(int time) {
        if (time != 60 && time != 120 && time != 180) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid discussion time"
            );
        }
    }
}