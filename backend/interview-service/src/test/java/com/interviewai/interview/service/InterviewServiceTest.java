package com.interviewai.interview.service;

import com.interviewai.interview.entity.Interview;
import com.interviewai.interview.repository.InterviewRepository;
import org.junit.jupiter.api.Test;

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
        UUID id = UUID.randomUUID();
        UUID candidateId = UUID.randomUUID();
        Interview interview = Interview.builder().id(id).candidateId(candidateId).build();
        when(repository.findById(id)).thenReturn(Optional.of(interview));
        when(sessions.createSession(any(), any(), anyInt(), anyString())).thenReturn(null);
        var response = service.join(id, candidateId, "candidate", "");
        assertEquals("InterviewAI-" + id.toString().substring(0, 8), response.jitsiRoom());
        assertEquals(UUID.nameUUIDFromBytes(id.toString().getBytes()), response.sessionId());
        service.cancel(id);
        assertEquals(Interview.Status.CANCELLED, interview.getStatus());
        verify(repository, atLeast(2)).save(interview);
    }

    @Test void joinRejectsUnauthorizedCandidate() {
        UUID id = UUID.randomUUID();
        UUID candidateId = UUID.randomUUID();
        Interview interview = Interview.builder().id(id).candidateId(candidateId).build();
        when(repository.findById(id)).thenReturn(Optional.of(interview));
        assertThrows(org.springframework.security.access.AccessDeniedException.class, () ->
            service.join(id, UUID.randomUUID(), "candidate", "")
        );
    }

    @Test void completeChangesStatusToCompleted() {
        UUID id = UUID.randomUUID();
        Interview interview = Interview.builder().id(id).candidateId(UUID.randomUUID()).status(Interview.Status.IN_PROGRESS).build();
        when(repository.findById(id)).thenReturn(Optional.of(interview));
        when(repository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        var response = service.complete(id);
        assertEquals(Interview.Status.COMPLETED.name(), response.status());
        verify(repository).save(interview);
    }
}
