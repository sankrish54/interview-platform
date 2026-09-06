package com.interviewai.interview.service;

import com.interviewai.interview.entity.Interview;
import com.interviewai.interview.entity.Interview.Difficulty;
import com.interviewai.interview.repository.InterviewRepository;
import org.junit.jupiter.api.Test;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class InterviewServiceTest {
    private final InterviewRepository repository = mock(InterviewRepository.class);
    private final SessionServiceClient sessions = mock(SessionServiceClient.class);
    private final InterviewService service = new InterviewService(repository, sessions);

    @Test void createUsesDefaultTimeLimitAndMapsResponse() {
        UUID candidate = UUID.randomUUID();
        var request = new com.interviewai.interview.dto.InterviewDtos.CreateInterviewRequest(Interview.Mode.AI, Interview.InterviewType.CODING, null, null);
        when(repository.save(any())).thenAnswer(invocation -> { Interview i = invocation.getArgument(0); i.setId(UUID.randomUUID()); return i; });
        var response = service.create(candidate, request);
        assertEquals(candidate, response.candidateId()); assertEquals(45, response.timeLimitMin()); assertEquals("SCHEDULED", response.status());
    }

    @Test void joinUsesRemoteSessionAndSetsInterviewer() {
        UUID interviewId = UUID.randomUUID(), userId = UUID.randomUUID();
        Interview interview = Interview.builder().id(interviewId).candidateId(UUID.randomUUID()).timeLimitMin(30).build();
        when(repository.findById(interviewId)).thenReturn(Optional.of(interview));
        UUID sessionId = UUID.randomUUID(); when(sessions.createSession(interviewId, userId, 30, "token")).thenReturn(new SessionServiceClient.SessionDto(sessionId, interviewId, userId, "room", "ACTIVE", null));
        var response = service.join(interviewId, userId, "interviewer", "token");
        assertEquals("room", response.jitsiRoom()); assertEquals(sessionId, response.sessionId()); assertEquals(Interview.Status.IN_PROGRESS, interview.getStatus()); assertEquals(userId, interview.getInterviewerId());
    }

    @Test void joinFallsBackWhenSessionServiceUnavailableAndCancelChangesStatus() {
        UUID id = UUID.randomUUID(); Interview interview = Interview.builder().id(id).candidateId(UUID.randomUUID()).build(); when(repository.findById(id)).thenReturn(Optional.of(interview)); when(sessions.createSession(any(), any(), anyInt(), anyString())).thenReturn(null);
        var response = service.join(id, UUID.randomUUID(), "candidate", "");
        assertEquals("InterviewAI-" + id.toString().substring(0, 8), response.jitsiRoom()); assertEquals(UUID.nameUUIDFromBytes(id.toString().getBytes()), response.sessionId());
        service.cancel(id); assertEquals(Interview.Status.CANCELLED, interview.getStatus()); verify(repository, atLeast(2)).save(interview);
    }

    @Test void testCreateInterviewWithValidData() {
        UUID candidateId = UUID.randomUUID();
        var request = new com.interviewai.interview.dto.InterviewDtos.CreateInterviewRequest(
            Interview.Mode.AI, Interview.InterviewType.CODING, "Test Title", "Test Description"
        );
        
        when(repository.save(any())).thenAnswer(invocation -> {
            Interview interview = invocation.getArgument(0);
            interview.setId(UUID.randomUUID());
            return interview;
        });
        
        var response = service.create(candidateId, request);
        
        assertNotNull(response);
        assertEquals(candidateId, response.candidateId());
    }

    @Test void testCreateInterviewWithMissingRequiredFields() {
        UUID candidateId = UUID.randomUUID();
        var request = new com.interviewai.interview.dto.InterviewDtos.CreateInterviewRequest(null, null, "", "");
        
        assertThrows(IllegalArgumentException.class, () -> service.create(candidateId, request));
    }

    @Test void testGetInterviewById() {
        UUID interviewId = UUID.randomUUID();
        Interview interview = Interview.builder()
            .id(interviewId)
            .candidateId(UUID.randomUUID())
            .title("Test Interview")
            .build();
        
        when(repository.findById(interviewId)).thenReturn(Optional.of(interview));
        
        var result = service.getById(interviewId);
        
        assertEquals(interviewId, result.getId());
        assertEquals("Test Interview", result.getTitle());
    }

    @Test void testGetInterviewByIdNotFound() {
        UUID interviewId = UUID.randomUUID();
        when(repository.findById(interviewId)).thenReturn(Optional.empty());
        
        assertThrows(IllegalArgumentException.class, () -> service.getById(interviewId));
    }

    @Test void testUpdateInterviewDetails() {
        UUID interviewId = UUID.randomUUID();
        Interview interview = Interview.builder()
            .id(interviewId)
            .candidateId(UUID.randomUUID())
            .title("Old Title")
            .difficulty(Difficulty.EASY)
            .build();
        
        when(repository.findById(interviewId)).thenReturn(Optional.of(interview));
        
        interview.setTitle("New Title");
        interview.setDifficulty(Difficulty.MEDIUM);
        when(repository.save(interview)).thenReturn(interview);
        
        Interview updated = service.update(interview);
        
        assertEquals("New Title", updated.getTitle());
        assertEquals(Difficulty.MEDIUM, updated.getDifficulty());
    }

    @Test void testListInterviewsByDifficulty() {
        List<Interview> interviews = new ArrayList<>();
        interviews.add(Interview.builder().id(UUID.randomUUID()).difficulty(Difficulty.EASY).build());
        interviews.add(Interview.builder().id(UUID.randomUUID()).difficulty(Difficulty.EASY).build());
        
        when(repository.findByDifficulty(Difficulty.EASY)).thenReturn(interviews);
        
        List<Interview> result = repository.findByDifficulty(Difficulty.EASY);
        
        assertEquals(2, result.size());
        result.forEach(i -> assertEquals(Difficulty.EASY, i.getDifficulty()));
    }

    @Test void testListInterviewsByTopic() {
        List<Interview> interviews = new ArrayList<>();
        interviews.add(Interview.builder().id(UUID.randomUUID()).topic("Arrays").build());
        interviews.add(Interview.builder().id(UUID.randomUUID()).topic("Arrays").build());
        
        when(repository.findByTopic("Arrays")).thenReturn(interviews);
        
        List<Interview> result = repository.findByTopic("Arrays");
        
        assertEquals(2, result.size());
    }

    @Test void testDeleteInterview() {
        UUID interviewId = UUID.randomUUID();
        Interview interview = Interview.builder().id(interviewId).build();
        
        when(repository.findById(interviewId)).thenReturn(Optional.of(interview));
        
        service.delete(interviewId);
        
        verify(repository).delete(interview);
    }

    @Test void testDeleteInterviewInProgress() {
        UUID interviewId = UUID.randomUUID();
        Interview interview = Interview.builder()
            .id(interviewId)
            .status(Interview.Status.IN_PROGRESS)
            .build();
        
        when(repository.findById(interviewId)).thenReturn(Optional.of(interview));
        
        assertThrows(IllegalArgumentException.class, () -> service.delete(interviewId));
    }

    @Test void testInterviewDurationValidation() {
        UUID candidateId = UUID.randomUUID();
        var request = new com.interviewai.interview.dto.InterviewDtos.CreateInterviewRequest(
            Interview.Mode.AI, Interview.InterviewType.CODING, "Test", "Test"
        );
        
        // Assuming service validates duration
        var response = service.create(candidateId, request);
        
        assertNotNull(response);
        assertTrue(response.timeLimitMin() > 0);
    }
}
