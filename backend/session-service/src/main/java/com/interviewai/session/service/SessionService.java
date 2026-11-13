package com.interviewai.session.service;

import com.interviewai.session.entity.Session;
import com.interviewai.session.repository.SessionRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

@Slf4j
@Service
@RequiredArgsConstructor
public class SessionService {

    private final SessionRepository sessionRepo;
    private final StringRedisTemplate redis;

    private static final String TIMER_KEY = "session:timer:";

    @Transactional
    public Session createSession(UUID interviewId, UUID candidateId, int timeLimitMin) {
        // Use full UUID for room name — prevents enumeration attacks
        // (short prefixes like substring(0,8) have only ~4B combos — trivially brutable)
        String jitsiRoom = "InterviewAI-" + UUID.randomUUID().toString().replace("-", "");
        Session session = Session.builder()
            .interviewId(interviewId)
            .candidateId(candidateId)
            .jitsiRoom(jitsiRoom)
            .status(Session.Status.ACTIVE)
            .build();
        Session saved = sessionRepo.save(session);

        // Store timer expiry in Redis
        long durationSeconds = (long) timeLimitMin * 60;
        redis.opsForValue().set(
            TIMER_KEY + saved.getId(),
            String.valueOf(System.currentTimeMillis() + durationSeconds * 1000),
            durationSeconds + 60, TimeUnit.SECONDS
        );
        log.info("Session {} created for interview {}, timer={}min", saved.getId(), interviewId, timeLimitMin);
        return saved;
    }

    @Transactional
    public void saveCodeSnapshot(UUID sessionId, String code, String language) {
        Session session = findOrThrow(sessionId);
        session.setCodeSnapshot(code);
        session.setLanguage(language);
        sessionRepo.save(session);
    }

    @Transactional
    public Session endSession(UUID sessionId) {
        Session session = findOrThrow(sessionId);
        session.setStatus(Session.Status.COMPLETED);
        session.setEndedAt(Instant.now());
        redis.delete(TIMER_KEY + sessionId);
        return sessionRepo.save(session);
    }

    @Transactional(readOnly = true)
    public long getRemainingSeconds(UUID sessionId) {
        Session session = sessionRepo.findById(sessionId)
            .or(() -> sessionRepo.findFirstByInterviewIdOrderByStartedAtDesc(sessionId))
            .orElse(null);
        if (session == null) return 0;

        String expiryStr = redis.opsForValue().get(TIMER_KEY + session.getId());
        if (expiryStr == null) return 0;
        long expiryMs = Long.parseLong(expiryStr);
        long remaining = (expiryMs - System.currentTimeMillis()) / 1000;
        return Math.max(0, remaining);
    }

    @Transactional(readOnly = true)
    public Session getSession(UUID sessionId) {
        return findOrThrow(sessionId);
    }

    private Session findOrThrow(UUID id) {
        return sessionRepo.findById(id)
            .or(() -> sessionRepo.findFirstByInterviewIdOrderByStartedAtDesc(id))
            .orElseThrow(() -> new EntityNotFoundException("Session not found: " + id));
    }
}
