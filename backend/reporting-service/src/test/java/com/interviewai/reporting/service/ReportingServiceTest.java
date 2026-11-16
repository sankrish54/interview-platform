package com.interviewai.reporting.service;

import com.interviewai.reporting.dto.ReportDtos.*;
import com.interviewai.reporting.entity.Report;
import com.interviewai.reporting.repository.ReportRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class ReportingServiceTest {

    private ReportRepository repository;
    private ReportingService service;

    @BeforeEach
    void setUp() {
        repository = mock(ReportRepository.class);
        service = new ReportingService(repository);
    }

    @Test
    void testGenerateReport_ComputesWeightedScoreAndPersists() {
        UUID sessionId = UUID.randomUUID();
        UUID candidateId = UUID.randomUUID();
        List<ScoreEntry> scores = List.of(
            new ScoreEntry("CODING", 80.0, 0.5),
            new ScoreEntry("COMMUNICATION", 90.0, 0.5)
        );
        GenerateReportRequest req = new GenerateReportRequest(
            sessionId,
            candidateId,
            scores,
            "Good performance",
            List.of("Practice dynamic programming")
        );

        when(repository.save(any(Report.class))).thenAnswer(inv -> {
            Report r = inv.getArgument(0);
            return Report.builder()
                .id(UUID.randomUUID())
                .sessionId(r.getSessionId())
                .candidateId(r.getCandidateId())
                .totalScore(r.getTotalScore())
                .summary(r.getSummary())
                .recommendations(r.getRecommendations())
                .createdAt(Instant.now())
                .build();
        });

        Report report = service.generateReport(req);

        assertNotNull(report);
        assertEquals(85.0, report.getTotalScore());
        assertEquals("Good performance", report.getSummary());
        assertEquals(candidateId, report.getCandidateId());
        verify(repository).save(any(Report.class));
    }

    @Test
    void testGetBySessionId_Found() {
        UUID sessionId = UUID.randomUUID();
        Report report = Report.builder().sessionId(sessionId).totalScore(78.0).build();
        when(repository.findBySessionId(sessionId)).thenReturn(Optional.of(report));

        Report result = service.getBySessionId(sessionId);

        assertEquals(report, result);
    }

    @Test
    void testGetBySessionId_FallbackToInterviewId() {
        UUID interviewId = UUID.randomUUID();
        Report report = Report.builder().sessionId(UUID.randomUUID()).totalScore(82.0).build();
        when(repository.findBySessionId(interviewId)).thenReturn(Optional.empty());
        when(repository.findByInterviewId(interviewId)).thenReturn(Optional.of(report));

        Report result = service.getBySessionId(interviewId);

        assertEquals(report, result);
    }

    @Test
    void testGetBySessionId_NotFoundThrows() {
        UUID sessionId = UUID.randomUUID();
        when(repository.findBySessionId(sessionId)).thenReturn(Optional.empty());
        when(repository.findByInterviewId(sessionId)).thenReturn(Optional.empty());

        assertThrows(IllegalArgumentException.class, () -> service.getBySessionId(sessionId));
    }

    @Test
    void testGetDashboardStats_EmptyReports() {
        UUID candidateId = UUID.randomUUID();
        when(repository.findTop50ByCandidateIdOrderByCreatedAtDesc(candidateId))
            .thenReturn(Collections.emptyList());

        DashboardStatsResponse stats = service.getDashboardStats(candidateId);

        assertEquals(0, stats.totalInterviews());
        assertEquals(0.0, stats.averageScore());
        assertEquals(0, stats.streakDays());
    }

    @Test
    void testGetDashboardStats_WithReports() {
        UUID candidateId = UUID.randomUUID();
        Instant now = Instant.now();
        List<Report> reports = List.of(
            Report.builder().candidateId(candidateId).totalScore(90.0).createdAt(now).build(),
            Report.builder().candidateId(candidateId).totalScore(80.0).createdAt(now.minusSeconds(86400)).build()
        );
        when(repository.findTop50ByCandidateIdOrderByCreatedAtDesc(candidateId)).thenReturn(reports);

        DashboardStatsResponse stats = service.getDashboardStats(candidateId);

        assertEquals(2, stats.totalInterviews());
        assertEquals(85.0, stats.averageScore());
        assertEquals(10.0, stats.improvementPercent());
        assertEquals(2, stats.streakDays());
    }
}
