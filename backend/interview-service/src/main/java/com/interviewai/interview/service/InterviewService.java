package com.interviewai.interview.service;

import com.interviewai.interview.dto.InterviewDtos.*;
import com.interviewai.interview.entity.Interview;
import com.interviewai.interview.repository.InterviewRepository;
import com.interviewai.interview.service.SessionServiceClient.SessionDto;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class InterviewService {

    private final InterviewRepository repo;
    private final SessionServiceClient sessionServiceClient;

    @Transactional
    public InterviewResponse create(UUID candidateId, CreateInterviewRequest req) {
        Interview interview = Interview.builder()
            .candidateId(candidateId)
            .mode(req.mode())
            .type(req.type())
            .timeLimitMin(req.timeLimitMin() != null ? req.timeLimitMin() : 45)
            .scheduledAt(req.scheduledAt())
            .status(Interview.Status.SCHEDULED)
            .build();
        repo.save(interview);
        log.info("Created interview {} for candidate {}", interview.getId(), candidateId);
        return toResponse(interview);
    }

    @Transactional(readOnly = true)
    public Page<InterviewResponse> listByCandidateId(UUID candidateId, Pageable pageable) {
        return repo.findByCandidateIdOrderByCreatedAtDesc(candidateId, pageable).map(this::toResponse);
    }

    @Transactional(readOnly = true)
    public InterviewResponse getById(UUID id) {
        return toResponse(findOrThrow(id));
    }

    /**
     * Marks the interview as IN_PROGRESS and delegates session creation to session-service.
     * Falls back to a generated room if session-service is unavailable (graceful degradation).
     */
    @Transactional
    public SessionResponse join(UUID interviewId, UUID userId, String role, String bearerToken) {
        Interview interview = findOrThrow(interviewId);
        if (interview.getStatus() == Interview.Status.COMPLETED || interview.getStatus() == Interview.Status.CANCELLED) {
            throw new IllegalStateException("Cannot join an interview that is already " + interview.getStatus());
        }
        if (!"INTERVIEWER".equalsIgnoreCase(role) && !interview.getCandidateId().equals(userId)) {
            throw new org.springframework.security.access.AccessDeniedException("Access denied: you are not the candidate for this interview");
        }
        interview.setStatus(Interview.Status.IN_PROGRESS);

        if ("INTERVIEWER".equalsIgnoreCase(role)) {
            interview.setInterviewerId(userId);
        }
        repo.save(interview);

        // Delegate actual session creation to session-service
        SessionDto session = sessionServiceClient.createSession(
            interviewId, userId, interview.getTimeLimitMin(), bearerToken
        );

        if (session != null) {
            log.info("Session {} created via session-service for interview {}", session.id(), interviewId);
            return new SessionResponse(
                session.id(),
                interviewId,
                session.jitsiRoom() != null ? session.jitsiRoom() :
                    "InterviewAI-" + interviewId.toString().substring(0, 8),
                "/ws/session/" + session.id(),
                session.startedAt() != null ? session.startedAt() : Instant.now()
            );
        }

        // Fallback: session-service unavailable — use deterministic room name for reconnection
        log.warn("session-service unavailable — falling back for interview {}", interviewId);
        String fallbackJitsiRoom = "InterviewAI-" + interviewId.toString().substring(0, 8);
        return new SessionResponse(
            UUID.nameUUIDFromBytes(interviewId.toString().getBytes()), // deterministic, not random
            interviewId,
            fallbackJitsiRoom,
            "/ws/session/" + interviewId,
            Instant.now()
        );
    }

    @Transactional
    public InterviewResponse complete(UUID interviewId) {
        Interview interview = findOrThrow(interviewId);
        interview.setStatus(Interview.Status.COMPLETED);
        repo.save(interview);
        log.info("Completed interview {}", interviewId);
        return toResponse(interview);
    }

    @Transactional
    public void cancel(UUID interviewId) {
        Interview interview = findOrThrow(interviewId);
        interview.setStatus(Interview.Status.CANCELLED);
        repo.save(interview);
        log.info("Cancelled interview {}", interviewId);
    }

    private Interview findOrThrow(UUID id) {
        return repo.findById(id)
            .orElseThrow(() -> new EntityNotFoundException("Interview not found: " + id));
    }

    private InterviewResponse toResponse(Interview i) {
        return new InterviewResponse(
            i.getId(), i.getCandidateId(), i.getInterviewerId(),
            i.getMode().name(), i.getType().name(), i.getStatus().name(),
            i.getTimeLimitMin(), i.getScheduledAt(), i.getCreatedAt()
        );
    }
}
