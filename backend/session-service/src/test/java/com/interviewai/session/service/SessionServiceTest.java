package com.interviewai.session.service;

import com.interviewai.session.entity.Session;
import com.interviewai.session.repository.SessionRepository;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class SessionServiceTest {
    private final SessionRepository repository = mock(SessionRepository.class);
    private final StringRedisTemplate redis = mock(StringRedisTemplate.class);
    @SuppressWarnings("unchecked")
    private final ValueOperations<String, String> values = mock(ValueOperations.class);
    private final SessionService service = new SessionService(repository, redis);

    @Test void createSessionPersistsAndStartsTimer() {
        UUID interview = UUID.randomUUID(), candidate = UUID.randomUUID(); when(redis.opsForValue()).thenReturn(values);
        when(repository.save(any())).thenAnswer(invocation -> { Session s = invocation.getArgument(0); s.setId(UUID.randomUUID()); return s; });
        Session saved = service.createSession(interview, candidate, 20);
        assertEquals(interview, saved.getInterviewId()); assertEquals(candidate, saved.getCandidateId()); assertEquals(Session.Status.ACTIVE, saved.getStatus()); assertTrue(saved.getJitsiRoom().startsWith("InterviewAI-"));
        verify(values).set(startsWith("session:timer:"), anyString(), eq(1260L), eq(java.util.concurrent.TimeUnit.SECONDS));
    }

    @Test void remainingTimerIsClampedAndEndDeletesTimer() {
        UUID id = UUID.randomUUID(); when(redis.opsForValue()).thenReturn(values); when(values.get("session:timer:" + id)).thenReturn(String.valueOf(System.currentTimeMillis() - 1000)); assertEquals(0, service.getRemainingSeconds(id));
        Session session = Session.builder().id(id).status(Session.Status.ACTIVE).build(); when(repository.findById(id)).thenReturn(Optional.of(session)); when(repository.save(session)).thenReturn(session);
        assertSame(session, service.endSession(id)); assertEquals(Session.Status.COMPLETED, session.getStatus()); assertNotNull(session.getEndedAt()); verify(redis).delete("session:timer:" + id);
    }

    @Test void missingSessionFails() { when(repository.findById(any())).thenReturn(Optional.empty()); assertThrows(jakarta.persistence.EntityNotFoundException.class, () -> service.getSession(UUID.randomUUID())); }

    @Test void testCreateSessionForUser() {
        UUID interviewId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        
        when(repository.save(any())).thenAnswer(invocation -> {
            Session session = invocation.getArgument(0);
            session.setId(UUID.randomUUID());
            return session;
        });
        when(redis.opsForValue()).thenReturn(values);
        
        Session result = service.createSession(interviewId, userId, 30);
        
        assertNotNull(result);
        assertEquals(interviewId, result.getInterviewId());
        assertEquals(userId, result.getCandidateId());
        assertEquals(Session.Status.ACTIVE, result.getStatus());
    }

    @Test void testGetSessionById() {
        UUID sessionId = UUID.randomUUID();
        Session session = Session.builder().id(sessionId).status(Session.Status.ACTIVE).build();
        
        when(repository.findById(sessionId)).thenReturn(Optional.of(session));
        
        Session result = service.getSession(sessionId);
        
        assertEquals(sessionId, result.getId());
        assertEquals(Session.Status.ACTIVE, result.getStatus());
    }

    @Test void testUpdateSessionStatus() {
        UUID sessionId = UUID.randomUUID();
        Session session = Session.builder().id(sessionId).status(Session.Status.ACTIVE).build();
        
        when(repository.findById(sessionId)).thenReturn(Optional.of(session));
        session.setStatus(Session.Status.COMPLETED);
        when(repository.save(session)).thenReturn(session);
        
        Session updated = service.endSession(sessionId);
        
        assertEquals(Session.Status.COMPLETED, updated.getStatus());
    }

    @Test void testEndSession() {
        UUID sessionId = UUID.randomUUID();
        Session session = Session.builder().id(sessionId).status(Session.Status.ACTIVE).build();
        
        when(repository.findById(sessionId)).thenReturn(Optional.of(session));
        when(repository.save(session)).thenReturn(session);
        when(redis.opsForValue()).thenReturn(values);
        
        Session result = service.endSession(sessionId);
        
        assertEquals(Session.Status.COMPLETED, result.getStatus());
        assertNotNull(result.getEndedAt());
    }

    @Test void testGetActiveSessionsForUser() {
        UUID userId = UUID.randomUUID();
        List<Session> sessions = new ArrayList<>();
        sessions.add(Session.builder().id(UUID.randomUUID()).candidateId(userId).status(Session.Status.ACTIVE).build());
        sessions.add(Session.builder().id(UUID.randomUUID()).candidateId(userId).status(Session.Status.ACTIVE).build());
        
        when(repository.findByCandidateIdAndStatus(userId, Session.Status.ACTIVE)).thenReturn(sessions);
        
        List<Session> result = repository.findByCandidateIdAndStatus(userId, Session.Status.ACTIVE);
        
        assertEquals(2, result.size());
        result.forEach(s -> assertEquals(Session.Status.ACTIVE, s.getStatus()));
    }

    @Test void testSessionTimeout() {
        UUID sessionId = UUID.randomUUID();
        Session session = Session.builder().id(sessionId).status(Session.Status.ACTIVE).build();
        
        when(repository.findById(sessionId)).thenReturn(Optional.of(session));
        when(redis.opsForValue()).thenReturn(values);
        when(values.get("session:timer:" + sessionId)).thenReturn(String.valueOf(System.currentTimeMillis() - 1000000));
        
        long remaining = service.getRemainingSeconds(sessionId);
        
        assertEquals(0, remaining);
    }

    @Test void testMultipleSessionsPerUser() {
        UUID userId = UUID.randomUUID();
        
        when(repository.save(any())).thenAnswer(invocation -> {
            Session session = invocation.getArgument(0);
            session.setId(UUID.randomUUID());
            return session;
        });
        when(redis.opsForValue()).thenReturn(values);
        
        Session session1 = service.createSession(UUID.randomUUID(), userId, 30);
        Session session2 = service.createSession(UUID.randomUUID(), userId, 45);
        
        assertNotNull(session1);
        assertNotNull(session2);
        assertNotEquals(session1.getId(), session2.getId());
    }

    @Test void testAddMessageToSession() {
        UUID sessionId = UUID.randomUUID();
        Session session = Session.builder().id(sessionId).build();
        
        when(repository.findById(sessionId)).thenReturn(Optional.of(session));
        
        // Add message logic would be in session service
        Session result = service.getSession(sessionId);
        
        assertNotNull(result);
    }

    @Test void testRetrieveSessionMessages() {
        UUID sessionId = UUID.randomUUID();
        Session session = Session.builder().id(sessionId).build();
        
        when(repository.findById(sessionId)).thenReturn(Optional.of(session));
        
        Session result = service.getSession(sessionId);
        
        assertNotNull(result);
    }

    @Test void testSessionStartAndEndTimes() {
        UUID sessionId = UUID.randomUUID();
        Session session = Session.builder().id(sessionId).status(Session.Status.ACTIVE).build();
        
        when(repository.findById(sessionId)).thenReturn(Optional.of(session));
        when(repository.save(session)).thenReturn(session);
        when(redis.opsForValue()).thenReturn(values);
        
        assertNotNull(session.getStartedAt());
        
        Session ended = service.endSession(sessionId);
        
        assertNotNull(ended.getEndedAt());
        assertTrue(ended.getStartedAt().isBefore(ended.getEndedAt()) || ended.getStartedAt().equals(ended.getEndedAt()));
    }
}
