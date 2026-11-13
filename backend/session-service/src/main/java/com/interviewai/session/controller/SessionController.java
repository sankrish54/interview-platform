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
     * Only the candidate who owns the session (or an ADMIN) may view it.
     */
    @GetMapping("/{sessionId}")
    public ResponseEntity<Session> getSession(@PathVariable UUID sessionId) {
        String userId = SecurityContextHolder.getContext().getAuthentication().getName();
        Session session = sessionService.getSession(sessionId);
        boolean isAdmin = SecurityContextHolder.getContext().getAuthentication().getAuthorities().stream()
            .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
        boolean isOwner = session.getCandidateId().toString().equals(userId);
        boolean isInterviewer = session.getInterviewerId() != null && session.getInterviewerId().toString().equals(userId);
        if (!isAdmin && !isOwner && !isInterviewer) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                "You are not authorized to view this session");
        }
        return ResponseEntity.ok(session);
    }

    /**
     * POST /sessions/{sessionId}/end
     * Marks a session as completed and clears its Redis timer.
     * Only the candidate who owns the session or assigned interviewer (or ADMIN) may end it.
     */
    @PostMapping("/{sessionId}/end")
    public ResponseEntity<Session> endSession(@PathVariable UUID sessionId) {
        String userId = SecurityContextHolder.getContext().getAuthentication().getName();
        Session session = sessionService.getSession(sessionId);
        boolean isAdmin = SecurityContextHolder.getContext().getAuthentication().getAuthorities().stream()
            .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
        boolean isOwner = session.getCandidateId().toString().equals(userId);
        boolean isInterviewer = session.getInterviewerId() != null && session.getInterviewerId().toString().equals(userId);
        if (!isAdmin && !isOwner && !isInterviewer) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                "You are not authorized to end this session");
        }
        return ResponseEntity.ok(sessionService.endSession(sessionId));
    }

    /**
     * GET /sessions/{sessionId}/timer
     * Returns remaining seconds for a running session.
     * Only the candidate, assigned interviewer, or ADMIN may view it.
     */
    @GetMapping("/{sessionId}/timer")
    public ResponseEntity<Map<String, Long>> getTimer(@PathVariable UUID sessionId) {
        String userId = SecurityContextHolder.getContext().getAuthentication().getName();
        Session session = sessionService.getSession(sessionId);
        boolean isAdmin = SecurityContextHolder.getContext().getAuthentication().getAuthorities().stream()
            .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
        boolean isOwner = session.getCandidateId().toString().equals(userId);
        boolean isInterviewer = session.getInterviewerId() != null && session.getInterviewerId().toString().equals(userId);
        if (!isAdmin && !isOwner && !isInterviewer) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                "You are not authorized to view this timer");
        }
        if (!isAdmin && !session.getCandidateId().toString().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                "You are not authorized to view this timer");
        }
        long remaining = sessionService.getRemainingSeconds(sessionId);
        return ResponseEntity.ok(Map.of("remainingSeconds", remaining));
    }
}
