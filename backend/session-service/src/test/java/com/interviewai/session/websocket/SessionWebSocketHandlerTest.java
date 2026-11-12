package com.interviewai.session.websocket;

import com.interviewai.session.entity.Session;
import com.interviewai.session.service.SessionService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import java.security.Principal;
import java.util.Map;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class SessionWebSocketHandlerTest {

    private SimpMessagingTemplate broker;
    private SessionService sessionService;
    private SessionWebSocketHandler handler;

    private final UUID sessionId = UUID.randomUUID();
    private final UUID candidateId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        broker = mock(SimpMessagingTemplate.class);
        sessionService = mock(SessionService.class);
        handler = new SessionWebSocketHandler(broker, sessionService);

        Session session = Session.builder()
            .id(sessionId)
            .candidateId(candidateId)
            .status(Session.Status.ACTIVE)
            .build();
        when(sessionService.getSession(sessionId)).thenReturn(session);
    }

    @Test
    void handleCodeUpdateBroadcastsToSubscribersWhenAuthorized() {
        Principal principal = candidateId::toString;
        Map<String, String> payload = Map.of(
            "code", "public class Main {}",
            "language", "java"
        );

        handler.handleCodeUpdate(sessionId, payload, principal);

        verify(sessionService).saveCodeSnapshot(sessionId, "public class Main {}", "java");
        verify(broker).convertAndSend(eq("/topic/session/" + sessionId + "/code"), any(Map.class));
    }

    @Test
    void handleCodeUpdateRejectsUnauthorizedUser() {
        UUID strangerId = UUID.randomUUID();
        Principal principal = strangerId::toString;
        Map<String, String> payload = Map.of("code", "malicious code");

        handler.handleCodeUpdate(sessionId, payload, principal);

        verify(sessionService, never()).saveCodeSnapshot(any(), any(), any());
        verify(broker, never()).convertAndSend(anyString(), any(Map.class));
    }

    @Test
    void handleChatBroadcastsMessage() {
        Principal principal = candidateId::toString;
        Map<String, String> payload = Map.of(
            "content", "Hello interviewer",
            "senderName", "Candidate"
        );

        handler.handleChat(sessionId, payload, principal);

        verify(broker).convertAndSend(eq("/topic/session/" + sessionId + "/chat"), any(Map.class));
    }

    @Test
    void handleSessionEndEndsSessionAndBroadcasts() {
        Principal principal = candidateId::toString;

        handler.handleSessionEnd(sessionId, principal);

        verify(sessionService).endSession(sessionId);
        verify(broker).convertAndSend(eq("/topic/session/" + sessionId + "/events"), any(Map.class));
    }

    @Test
    void handlePingReturnsTimerSync() {
        when(sessionService.getRemainingSeconds(sessionId)).thenReturn(900L);

        handler.handlePing(sessionId);

        verify(broker).convertAndSend(eq("/topic/session/" + sessionId + "/events"), any(Map.class));
    }
}
