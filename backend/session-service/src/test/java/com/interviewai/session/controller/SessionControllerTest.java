package com.interviewai.session.controller;

import com.interviewai.session.entity.Session;
import com.interviewai.session.service.SessionService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.Collections;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class SessionControllerTest {
    private final SessionService service = mock(SessionService.class);
    private final SessionController controller = new SessionController(service);

    private final UUID userId = UUID.randomUUID();

    @BeforeEach
    void setUpSecurity() {
        SecurityContext context = mock(SecurityContext.class);
        Authentication auth = mock(Authentication.class);
        when(auth.getName()).thenReturn(userId.toString());
        doReturn(Collections.singletonList(new SimpleGrantedAuthority("ROLE_CANDIDATE"))).when(auth).getAuthorities();
        when(context.getAuthentication()).thenReturn(auth);
        SecurityContextHolder.setContext(context);
    }

    @AfterEach
    void clearSecurity() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void startSessionUsesAuthenticatedUserAndCreatedStatus() {
        UUID interviewId = UUID.randomUUID();
        Session session = Session.builder()
            .id(UUID.randomUUID())
            .interviewId(interviewId)
            .candidateId(userId)
            .status(Session.Status.ACTIVE)
            .build();
        when(service.createSession(interviewId, userId, 30)).thenReturn(session);

        var response = controller.startSession(interviewId, userId.toString(), 30);
        assertEquals(HttpStatus.CREATED, response.getStatusCode());
        assertSame(session, response.getBody());
    }

    @Test
    void getSessionReturnsSessionWhenOwner() {
        UUID sessionId = UUID.randomUUID();
        Session session = Session.builder()
            .id(sessionId)
            .candidateId(userId)
            .status(Session.Status.ACTIVE)
            .build();
        when(service.getSession(sessionId)).thenReturn(session);

        var response = controller.getSession(sessionId);
        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(sessionId, response.getBody().getId());
    }

    @Test
    void endSessionMarksSessionCompletedWhenOwner() {
        UUID sessionId = UUID.randomUUID();
        Session session = Session.builder()
            .id(sessionId)
            .candidateId(userId)
            .status(Session.Status.ACTIVE)
            .build();
        Session endedSession = Session.builder()
            .id(sessionId)
            .candidateId(userId)
            .status(Session.Status.COMPLETED)
            .build();

        when(service.getSession(sessionId)).thenReturn(session);
        when(service.endSession(sessionId)).thenReturn(endedSession);

        var response = controller.endSession(sessionId);
        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(Session.Status.COMPLETED, response.getBody().getStatus());
    }

    @Test
    void timerReturnsRemainingSecondsWhenOwner() {
        UUID sessionId = UUID.randomUUID();
        Session session = Session.builder()
            .id(sessionId)
            .candidateId(userId)
            .status(Session.Status.ACTIVE)
            .build();
        when(service.getSession(sessionId)).thenReturn(session);
        when(service.getRemainingSeconds(sessionId)).thenReturn(1200L);

        var response = controller.getTimer(sessionId);
        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(1200L, response.getBody().get("remainingSeconds"));
    }
}
