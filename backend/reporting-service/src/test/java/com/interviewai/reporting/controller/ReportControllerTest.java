package com.interviewai.reporting.controller;

import com.interviewai.reporting.dto.ReportDtos.*;
import com.interviewai.reporting.entity.Report;
import com.interviewai.reporting.service.ReportingService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.Collections;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class ReportControllerTest {

    private ReportingService service;
    private ReportController controller;

    @BeforeEach
    void setUp() {
        service = mock(ReportingService.class);
        controller = new ReportController(service);
    }

    @Test
    void testGenerateReport() {
        UUID sessionId = UUID.randomUUID();
        UUID candidateId = UUID.randomUUID();
        GenerateReportRequest req = new GenerateReportRequest(
            sessionId,
            candidateId,
            List.of(new ScoreEntry("CODING", 85.0, 1.0)),
            "Summary test",
            List.of("Rec 1")
        );

        Report report = Report.builder()
            .id(UUID.randomUUID())
            .sessionId(sessionId)
            .candidateId(candidateId)
            .totalScore(85.0)
            .summary("Summary test")
            .recommendations(List.of("Rec 1"))
            .createdAt(Instant.now())
            .build();

        when(service.generateReport(any())).thenReturn(report);

        ResponseEntity<ApiResponse<Report>> response = controller.generate(req);

        assertEquals(HttpStatus.CREATED, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals("Report generated", response.getBody().message());
        assertEquals(report, response.getBody().data());
    }

    @Test
    void testGetBySession_AuthorizedCandidate() {
        UUID sessionId = UUID.randomUUID();
        UUID candidateId = UUID.randomUUID();

        Report report = Report.builder()
            .id(UUID.randomUUID())
            .sessionId(sessionId)
            .candidateId(candidateId)
            .totalScore(90.0)
            .build();

        when(service.getBySessionId(sessionId)).thenReturn(report);

        Authentication auth = mock(Authentication.class);
        doReturn(Collections.emptyList()).when(auth).getAuthorities();

        ResponseEntity<ApiResponse<Report>> response = controller.getBySession(
            sessionId, candidateId.toString(), auth
        );

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(report, response.getBody().data());
    }

    @Test
    void testGetBySession_ForbiddenForOtherCandidate() {
        UUID sessionId = UUID.randomUUID();
        UUID candidateId = UUID.randomUUID();
        UUID unauthorizedUserId = UUID.randomUUID();

        Report report = Report.builder()
            .id(UUID.randomUUID())
            .sessionId(sessionId)
            .candidateId(candidateId)
            .totalScore(90.0)
            .build();

        when(service.getBySessionId(sessionId)).thenReturn(report);

        Authentication auth = mock(Authentication.class);
        doReturn(Collections.emptyList()).when(auth).getAuthorities();

        assertThrows(ResponseStatusException.class, () ->
            controller.getBySession(sessionId, unauthorizedUserId.toString(), auth)
        );
    }

    @Test
    void testGetBySession_AdminAllowed() {
        UUID sessionId = UUID.randomUUID();
        UUID candidateId = UUID.randomUUID();
        UUID adminId = UUID.randomUUID();

        Report report = Report.builder()
            .id(UUID.randomUUID())
            .sessionId(sessionId)
            .candidateId(candidateId)
            .totalScore(90.0)
            .build();

        when(service.getBySessionId(sessionId)).thenReturn(report);

        Authentication auth = mock(Authentication.class);
        doReturn(List.of(new SimpleGrantedAuthority("ROLE_ADMIN"))).when(auth).getAuthorities();

        ResponseEntity<ApiResponse<Report>> response = controller.getBySession(
            sessionId, adminId.toString(), auth
        );

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(report, response.getBody().data());
    }

    @Test
    void testGetDashboardStats() {
        UUID candidateId = UUID.randomUUID();
        DashboardStatsResponse stats = new DashboardStatsResponse(5, 5, 82.5, 4.0, 3);
        when(service.getDashboardStats(candidateId)).thenReturn(stats);

        ResponseEntity<ApiResponse<DashboardStatsResponse>> response = controller.getStats(candidateId.toString());

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals(stats, response.getBody().data());
    }
}
