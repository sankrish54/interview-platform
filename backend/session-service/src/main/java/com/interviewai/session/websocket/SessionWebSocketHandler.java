package com.interviewai.session.websocket;

import com.interviewai.session.service.SessionService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.handler.annotation.*;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

import java.security.Principal;
import java.util.Map;
import java.util.UUID;

/**
 * Handles real-time STOMP events during a live interview session.
 *
 * Topics:
 *   /topic/session/{id}/code   — code editor synchronization
 *   /topic/session/{id}/chat   — chat messages
 *   /topic/session/{id}/events — session lifecycle events (start, end, timer)
 */
@Slf4j
@Controller
@RequiredArgsConstructor
public class SessionWebSocketHandler {

    private final SimpMessagingTemplate broker;
    private final SessionService sessionService;

    /** Candidate or interviewer sends code changes → broadcast to all subscribers */
    @MessageMapping("/session/{sessionId}/code")
    public void handleCodeUpdate(
        @DestinationVariable UUID sessionId,
        @Payload Map<String, String> payload,
        Principal principal
    ) {
        if (principal == null) {
            log.warn("Unauthenticated code update attempt on session {}", sessionId);
            return;
        }
        var session = sessionService.getSession(sessionId);
        boolean isCandidate = session.getCandidateId().toString().equals(principal.getName());
        boolean isInterviewer = session.getInterviewerId() != null && session.getInterviewerId().toString().equals(principal.getName());
        if (!isCandidate && !isInterviewer) {
            log.warn("Unauthorized code update attempt on session {} by user {}", sessionId, principal.getName());
            return;
        }

        // Persist snapshot asynchronously
        String code     = payload.getOrDefault("code", "");
        String language = payload.getOrDefault("language", "java");
        sessionService.saveCodeSnapshot(sessionId, code, language);

        // Broadcast to all participants in the session room
        Map<String, String> event = Map.of(
            "type",     "CODE_UPDATE",
            "code",     code,
            "language", language,
            "from",     principal.getName()
        );
        broker.convertAndSend("/topic/session/" + sessionId + "/code", event);
    }

    /** Chat messages during the session */
    @MessageMapping("/session/{sessionId}/chat")
    public void handleChat(
        @DestinationVariable UUID sessionId,
        @Payload Map<String, String> payload,
        Principal principal
    ) {
        if (principal == null) {
            log.warn("Unauthenticated chat message attempt on session {}", sessionId);
            return;
        }
        var session = sessionService.getSession(sessionId);
        boolean isCandidate = session.getCandidateId().toString().equals(principal.getName());
        boolean isInterviewer = session.getInterviewerId() != null && session.getInterviewerId().toString().equals(principal.getName());
        if (!isCandidate && !isInterviewer) {
            log.warn("Unauthorized chat message attempt on session {} by user {}", sessionId, principal.getName());
            return;
        }

        Map<String, Object> event = Map.of(
            "type",      "CHAT_MESSAGE",
            "content",   payload.getOrDefault("content", ""),
            "from",      payload.getOrDefault("senderName", "User"),
            "timestamp", System.currentTimeMillis()
        );
        broker.convertAndSend("/topic/session/" + sessionId + "/chat", event);
        log.debug("Chat msg in session {}: {}", sessionId, payload.get("content"));
    }

    /** End-session event (candidate or timer) */
    @MessageMapping("/session/{sessionId}/end")
    public void handleSessionEnd(
        @DestinationVariable UUID sessionId,
        Principal principal
    ) {
        if (principal == null) {
            log.warn("Unauthenticated session termination attempt on session {}", sessionId);
            return;
        }
        var session = sessionService.getSession(sessionId);
        if (!session.getCandidateId().toString().equals(principal.getName())) {
            log.warn("Unauthorized session termination attempt on session {} by user {}", sessionId, principal.getName());
            return;
        }
        sessionService.endSession(sessionId);
        Map<String, Object> event = Map.of(
            "type",        "SESSION_ENDED",
            "triggeredBy", principal.getName(),
            "timestamp",   System.currentTimeMillis()
        );
        broker.convertAndSend("/topic/session/" + sessionId + "/events", event);
        log.info("Session {} ended by {}", sessionId, principal.getName());
    }

    /** Timer heartbeat from client — server validates remaining time */
    @MessageMapping("/session/{sessionId}/ping")
    public void handlePing(@DestinationVariable UUID sessionId) {
        long remaining = sessionService.getRemainingSeconds(sessionId);
        broker.convertAndSend(
            "/topic/session/" + sessionId + "/events",
            Map.of("type", "TIMER_SYNC", "remainingSeconds", remaining)
        );
    }
}
