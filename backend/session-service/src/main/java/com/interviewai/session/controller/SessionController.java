package com.interviewai.session.controller;

import com.interviewai.session.entity.Session;
import com.interviewai.session.service.SessionService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/sessions")
@RequiredArgsConstructor
public class SessionController {

    private final SessionService sessionService;

    /**
     * POST /sessions/interviews/{interviewId}/start
     * Creates a new active session for a given interview.
     */
    @PostMapping("/interviews/{interviewId}/start")
    public ResponseEntity<Session> startSession(
        @PathVariable UUID interviewId,
        @AuthenticationPrincipal String userId,
        @RequestParam(defaultValue = "45") int timeLimitMin
    ) {
        Session session = sessionService.createSession(
            interviewId, UUID.fromString(userId), timeLimitMin
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(session);
    }

    /**
     * GET /sessions/{sessionId}
     * Returns session info including Jitsi room and status.
     */
    @GetMapping("/{sessionId}")
    public ResponseEntity<Session> getSession(@PathVariable UUID sessionId) {
        return ResponseEntity.ok(sessionService.getSession(sessionId));
    }

    /**
     * POST /sessions/{sessionId}/end
     * Marks a session as completed and clears its Redis timer.
     * Only the candidate who owns the session may end it.
     */
    @PostMapping("/{sessionId}/end")
    public ResponseEntity<Session> endSession(@PathVariable UUID sessionId) {
        String userId = SecurityContextHolder.getContext().getAuthentication().getName();
        Session session = sessionService.getSession(sessionId);
        if (!session.getCandidateId().toString().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                "You are not authorized to end this session");
        }
        return ResponseEntity.ok(sessionService.endSession(sessionId));
    }

    /**
     * GET /sessions/{sessionId}/timer
     * Returns remaining seconds for a running session.
     */
    @GetMapping("/{sessionId}/timer")
    public ResponseEntity<Map<String, Long>> getTimer(@PathVariable UUID sessionId) {
        long remaining = sessionService.getRemainingSeconds(sessionId);
        return ResponseEntity.ok(Map.of("remainingSeconds", remaining));
    }
}
