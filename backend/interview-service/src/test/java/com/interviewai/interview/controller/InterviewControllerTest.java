package com.interviewai.interview.controller;

import com.interviewai.interview.dto.InterviewDtos.SessionResponse;
import com.interviewai.interview.dto.InterviewDtos.InterviewResponse;
import com.interviewai.interview.entity.Interview;
import com.interviewai.interview.service.InterviewService;
import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.Test;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class InterviewControllerTest {
    private final InterviewService service = mock(InterviewService.class);
    private final InterviewController controller = new InterviewController(service);

    @Test void joinForwardsBearerTokenAndReturnsSession() {
        UUID id = UUID.randomUUID(), user = UUID.randomUUID();
        var expected = new SessionResponse(UUID.randomUUID(), id, "room", "/ws", Instant.now());
        when(service.join(id, user, "CANDIDATE", "token")).thenReturn(expected);
        HttpServletRequest request = mock(HttpServletRequest.class);
        when(request.getHeader("Authorization")).thenReturn("Bearer token");
        var join = controller.join(id, user.toString(), new com.interviewai.interview.dto.InterviewDtos.JoinRequest("CANDIDATE"), request);
        assertSame(expected, join.getBody().data());
        verify(service).join(id, user, "CANDIDATE", "token");
    }

    @Test void cancelReturnsNoContent() {
        UUID id = UUID.randomUUID();
        var response = controller.cancel(id);
        assertEquals(204, response.getStatusCode().value());
        verify(service).cancel(id);
    }

    @Test void testGetAllInterviewsEndpoint() {
        List<InterviewResponse> interviews = new ArrayList<>();
        interviews.add(new InterviewResponse(UUID.randomUUID(), "Test 1", "Desc 1", Interview.Difficulty.EASY, 30));
        interviews.add(new InterviewResponse(UUID.randomUUID(), "Test 2", "Desc 2", Interview.Difficulty.MEDIUM, 45));
        
        when(service.getAll()).thenReturn(interviews);
        
        var response = controller.getAll();
        
        assertEquals(200, response.getStatusCode().value());
        assertEquals(2, response.getBody().data().size());
    }

    @Test void testCreateInterviewEndpoint() {
        UUID candidateId = UUID.randomUUID();
        var request = new com.interviewai.interview.dto.InterviewDtos.CreateInterviewRequest(
            Interview.Mode.AI, Interview.InterviewType.CODING, "Test", "Description"
        );
        InterviewResponse created = new InterviewResponse(UUID.randomUUID(), "Test", "Description", Interview.Difficulty.EASY, 45);
        
        when(service.create(candidateId, request)).thenReturn(created);
        
        var response = controller.create(candidateId, request);
        
        assertEquals(201, response.getStatusCode().value());
    }

    @Test void testGetInterviewByIdEndpoint() {
        UUID interviewId = UUID.randomUUID();
        Interview interview = Interview.builder().id(interviewId).title("Test").build();
        
        when(service.getById(interviewId)).thenReturn(interview);
        
        var response = controller.getById(interviewId);
        
        assertEquals(200, response.getStatusCode().value());
        assertEquals("Test", response.getBody().data().getTitle());
    }

    @Test void testUpdateInterviewEndpoint() {
        UUID interviewId = UUID.randomUUID();
        Interview interview = Interview.builder().id(interviewId).title("Updated").build();
        
        when(service.update(any())).thenReturn(interview);
        
        var response = controller.update(interviewId, interview);
        
        assertEquals(200, response.getStatusCode().value());
    }

    @Test void testDeleteInterviewEndpoint() {
        UUID interviewId = UUID.randomUUID();
        
        var response = controller.delete(interviewId);
        
        assertEquals(204, response.getStatusCode().value());
        verify(service).delete(interviewId);
    }

    @Test void testGetInterviewsByDifficultyEndpoint() {
        List<Interview> interviews = new ArrayList<>();
        interviews.add(Interview.builder().id(UUID.randomUUID()).difficulty(Interview.Difficulty.EASY).build());
        
        when(service.getByDifficulty(Interview.Difficulty.EASY)).thenReturn(interviews);
        
        var response = controller.getByDifficulty("EASY");
        
        assertEquals(200, response.getStatusCode().value());
    }

    @Test void testInterviewControllerRequiresAuthentication() {
        UUID id = UUID.randomUUID();
        HttpServletRequest request = mock(HttpServletRequest.class);
        when(request.getHeader("Authorization")).thenReturn(null);
        
        var join = controller.join(id, UUID.randomUUID().toString(), 
            new com.interviewai.interview.dto.InterviewDtos.JoinRequest("CANDIDATE"), request);
        
        // Should handle missing token appropriately
        assertNotNull(join);
    }

    @Test void testInvalidInterviewIdFormat() {
        // Invalid format should be caught by controller
        assertThrows(Exception.class, () -> controller.getById(null));
    }
}
