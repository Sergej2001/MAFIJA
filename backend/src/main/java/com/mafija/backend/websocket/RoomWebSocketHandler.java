package com.mafija.backend.websocket;

import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class RoomWebSocketHandler
        extends TextWebSocketHandler {

    private record Connection(
            String roomCode,
            WebSocketSession session
    ) {
    }

    private final Map<String, Connection> connections =
            new ConcurrentHashMap<>();

    @Override
    public void afterConnectionEstablished(
            WebSocketSession session
    ) throws Exception {

        String roomCode = extractRoomCode(session);

        if (roomCode == null ||
                !roomCode.matches("\\d{6}")) {

            session.close(CloseStatus.POLICY_VIOLATION);
            return;
        }

        WebSocketSession safeSession =
                new ConcurrentWebSocketSessionDecorator(
                        session,
                        5000,
                        65536
                );

        connections.put(
                session.getId(),
                new Connection(roomCode, safeSession)
        );

        try {
            safeSession.sendMessage(
                    new TextMessage("ROOM_UPDATED")
            );
        } catch (Exception exception) {
            disconnect(session);
        }
    }

    @Override
    public void afterConnectionClosed(
            WebSocketSession session,
            CloseStatus status
    ) {
        connections.remove(session.getId());
    }

    @Override
    public void handleTransportError(
            WebSocketSession session,
            Throwable exception
    ) {
        disconnect(session);
    }

    public void notifyRoomUpdated(String roomCode) {

        for (Connection connection : connections.values()) {

            if (!connection.roomCode().equals(roomCode)) {
                continue;
            }

            WebSocketSession session = connection.session();

            try {
                if (session.isOpen()) {
                    session.sendMessage(
                            new TextMessage("ROOM_UPDATED")
                    );
                } else {
                    connections.remove(session.getId());
                }
            } catch (Exception exception) {
                disconnect(session);
            }
        }
    }

    private void disconnect(WebSocketSession session) {

        connections.remove(session.getId());

        try {
            if (session.isOpen()) {
                session.close();
            }
        } catch (Exception ignored) {
            // Session is already unavailable.
        }
    }

    private String extractRoomCode(
            WebSocketSession session
    ) {
        if (session.getUri() == null) {
            return null;
        }

        String query = session.getUri().getQuery();

        if (query == null) {
            return null;
        }

        for (String parameter : query.split("&")) {

            if (parameter.startsWith("code=")) {
                return parameter.substring(5);
            }
        }

        return null;
    }
}