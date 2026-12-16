package com.example.atomy_india.websocket;

import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class LiveSyncWebSocketHandler extends TextWebSocketHandler {

    private final Set<WebSocketSession> sessions = ConcurrentHashMap.newKeySet();

    @Override
    public void afterConnectionEstablished(WebSocketSession session) {
        sessions.add(session);
        sendToSession(session, "{\"type\":\"CONNECTED\",\"timestamp\":" + System.currentTimeMillis() + "}");
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) {
        String payload = message.getPayload();
        if ("ping".equalsIgnoreCase(payload != null ? payload.trim() : "")) {
            sendToSession(session, "{\"type\":\"PONG\",\"timestamp\":" + System.currentTimeMillis() + "}");
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        sessions.remove(session);
    }

    @Override
    public void handleTransportError(WebSocketSession session, Throwable exception) {
        sessions.remove(session);
    }

    public void broadcast(String eventType) {
        broadcast(eventType, null);
    }

    public void broadcast(String eventType, Map<String, Object> extra) {
        if (sessions.isEmpty() || eventType == null) return;
        StringBuilder sb = new StringBuilder();
        sb.append("{\"type\":\"").append(escapeJson(eventType)).append("\"");
        sb.append(",\"timestamp\":").append(System.currentTimeMillis());
        if (extra != null) {
            for (Map.Entry<String, Object> entry : extra.entrySet()) {
                if (entry.getKey() == null || entry.getValue() == null) continue;
                sb.append(",\"").append(escapeJson(entry.getKey())).append("\":");
                Object v = entry.getValue();
                if (v instanceof Number || v instanceof Boolean) {
                    sb.append(v);
                } else {
                    sb.append("\"").append(escapeJson(String.valueOf(v))).append("\"");
                }
            }
        }
        sb.append("}");
        String json = sb.toString();

        for (WebSocketSession session : sessions) {
            if (!session.isOpen()) {
                sessions.remove(session);
                continue;
            }
            sendToSession(session, json);
        }
    }

    private String escapeJson(String val) {
        return val.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", "\\n").replace("\r", "\\r");
    }

    private void sendToSession(WebSocketSession session, String json) {
        try {
            synchronized (session) {
                if (session.isOpen()) {
                    session.sendMessage(new TextMessage(json));
                }
            }
        } catch (Exception e) {
            sessions.remove(session);
        }
    }
}
