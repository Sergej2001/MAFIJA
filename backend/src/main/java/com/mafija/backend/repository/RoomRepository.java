package com.mafija.backend.repository;

import com.mafija.backend.model.Room;
import org.springframework.stereotype.Repository;

import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

@Repository
public class RoomRepository {

    private final Map<String, Room> rooms =
            new ConcurrentHashMap<>();

    public boolean save(Room room) {
        return rooms.putIfAbsent(
                room.getCode(), room
        ) == null;
    }

    public Optional<Room> findByCode(String code) {
        return Optional.ofNullable(rooms.get(code));
    }

    public boolean existsByCode(String code) {
        return rooms.containsKey(code);
    }

    public void deleteByCode(String code) {
        rooms.remove(code);
    }
}