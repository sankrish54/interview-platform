package com.interviewai.interview.controller;

import com.interviewai.interview.dto.InterviewDtos.*;
import com.interviewai.interview.service.InterviewService;
import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;

import java.time.Instant;
import java.util.Collections;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class InterviewControllerTest {
    private final InterviewService service = mock(InterviewService.class);
    private final InterviewController controller = new InterviewController(service);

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
    void createReturnsCreatedStatus() {
        CreateInterviewRequest req = new CreateInterviewRequest(
            com.interviewai.interview.entity.Interview.Mode.AI,
            com.interviewai.interview.entity.Interview.InterviewType.CODING,
            45,
            null
        );
        InterviewResponse expected = new InterviewResponse(
            UUID.randomUUID(), userId, null, "AI", "CODING", "SCHEDULED", 45, null, Instant.now()
        );
        when(service.create(userId, req)).thenReturn(expected);

        var resp = controller.create(req);
        assertEquals(HttpStatus.CREATED, resp.getStatusCode());
        assertSame(expected, resp.getBody().data());
    }

    @Test
    void joinForwardsBearerTokenAndReturnsSession() {
        UUID id = UUID.randomUUID();
        SessionResponse expected = new SessionResponse(UUID.randomUUID(), id, "room", "/ws", Instant.now());
        when(service.join(id, userId, "CANDIDATE", "token")).thenReturn(expected);

        HttpServletRequest request = mock(HttpServletRequest.class);
        when(request.getHeader("Authorization")).thenReturn("Bearer token");

        var resp = controller.join(id, new JoinRequest("CANDIDATE"), request);
        assertEquals(HttpStatus.OK, resp.getStatusCode());
        assertSame(expected, resp.getBody().data());
    }

    @Test
    void completeUpdatesStatusWhenOwner() {
        UUID id = UUID.randomUUID();
        InterviewResponse interview = new InterviewResponse(
            id, userId, null, "AI", "CODING", "IN_PROGRESS", 45, null, Instant.now()
        );
        when(service.getById(id)).thenReturn(interview);
        when(service.complete(id)).thenReturn(interview);

        var resp = controller.complete(id);
        assertEquals(HttpStatus.OK, resp.getStatusCode());
        verify(service).complete(id);
    }

    @Test
    void cancelAllowsOwner() {
        UUID id = UUID.randomUUID();
        InterviewResponse interview = new InterviewResponse(
            id, userId, null, "AI", "CODING", "SCHEDULED", 45, null, Instant.now()
        );
        when(service.getById(id)).thenReturn(interview);

        var resp = controller.cancel(id);
        assertEquals(HttpStatus.NO_CONTENT, resp.getStatusCode());
        verify(service).cancel(id);
    }

    @Test
    void cancelRejectsNonOwner() {
        UUID id = UUID.randomUUID();
        UUID otherUser = UUID.randomUUID();
        InterviewResponse interview = new InterviewResponse(
            id, otherUser, null, "AI", "CODING", "SCHEDULED", 45, null, Instant.now()
        );
        when(service.getById(id)).thenReturn(interview);

        assertThrows(AccessDeniedException.class, () -> controller.cancel(id));
    }
}
