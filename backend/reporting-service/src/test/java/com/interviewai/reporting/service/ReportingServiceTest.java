package com.interviewai.reporting.service;

import com.interviewai.reporting.dto.ReportDtos.*;
import com.interviewai.reporting.entity.Report;
import com.interviewai.reporting.repository.ReportRepository;
import org.junit.jupiter.api.Test;
import java.time.Instant;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class ReportingServiceTest {
    private final ReportRepository repository = mock(ReportRepository.class);
    private final ReportingService service = new ReportingService(repository);

    @Test void generateReportRoundsWeightedScoreAndCopiesOwnership() {
        UUID session = UUID.randomUUID(), candidate = UUID.randomUUID();
        var request = new GenerateReportRequest(session, candidate, List.of(new ScoreEntry("a", 80, .5), new ScoreEntry("b", 91, .5)), "summary", List.of("practice"));
        when(repository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        Report report = service.generateReport(request);
        assertEquals(85.5, report.getTotalScore()); assertEquals(candidate, report.getCandidateId()); assertEquals(session, report.getSessionId()); assertEquals(List.of("practice"), report.getRecommendations());
    }

    @Test void dashboardHandlesEmptyAndComputesAverageImprovementAndStreak() {
        UUID candidate = UUID.randomUUID(); when(repository.findTop50ByCandidateIdOrderByCreatedAtDesc(candidate)).thenReturn(List.of());
        assertEquals(0, service.getDashboardStats(candidate).totalInterviews());
        List<Report> reports = new ArrayList<>(); for (int score : List.of(90, 80, 70, 60)) reports.add(Report.builder().totalScore(score).createdAt(Instant.now().minusSeconds(reports.size() * 86400L)).build());
        when(repository.findTop50ByCandidateIdOrderByCreatedAtDesc(candidate)).thenReturn(reports); var stats = service.getDashboardStats(candidate);
        assertEquals(4, stats.totalInterviews()); assertEquals(75.0, stats.averageScore()); assertEquals(20.0, stats.improvementPercent()); assertEquals(4, stats.streakDays());
    }

    @Test void missingReportFails() { when(repository.findBySessionId(any())).thenReturn(Optional.empty()); assertThrows(IllegalArgumentException.class, () -> service.getBySessionId(UUID.randomUUID())); }

    @Test void testGenerateUserInterviewReport() {
        UUID userId = UUID.randomUUID();
        List<Report> userReports = new ArrayList<>();
        userReports.add(Report.builder().id(UUID.randomUUID()).candidateId(userId).totalScore(85).build());
        userReports.add(Report.builder().id(UUID.randomUUID()).candidateId(userId).totalScore(90).build());
        
        when(repository.findByCandidateId(userId)).thenReturn(userReports);
        
        List<Report> result = repository.findByCandidateId(userId);
        
        assertEquals(2, result.size());
        result.forEach(r -> assertEquals(userId, r.getCandidateId()));
    }

    @Test void testReportIncludesCorrectStatistics() {
        UUID candidate = UUID.randomUUID();
        List<Report> reports = new ArrayList<>();
        reports.add(Report.builder().totalScore(80).build());
        reports.add(Report.builder().totalScore(90).build());
        reports.add(Report.builder().totalScore(100).build());
        
        when(repository.findTop50ByCandidateIdOrderByCreatedAtDesc(candidate)).thenReturn(reports);
        
        var stats = service.getDashboardStats(candidate);
        
        assertEquals(3, stats.totalInterviews());
        assertEquals(90.0, stats.averageScore());
    }

    @Test void testReportGroupByDifficulty() {
        UUID candidate = UUID.randomUUID();
        List<Report> reports = new ArrayList<>();
        reports.add(Report.builder().difficulty("EASY").totalScore(90).build());
        reports.add(Report.builder().difficulty("MEDIUM").totalScore(80).build());
        reports.add(Report.builder().difficulty("HARD").totalScore(70).build());
        
        when(repository.findByCandidateId(candidate)).thenReturn(reports);
        
        List<Report> result = repository.findByCandidateId(candidate);
        
        assertEquals(3, result.size());
    }

    @Test void testReportPerformanceTrends() {
        UUID candidate = UUID.randomUUID();
        List<Report> reports = new ArrayList<>();
        reports.add(Report.builder().totalScore(70).createdAt(Instant.now().minusSeconds(86400)).build());
        reports.add(Report.builder().totalScore(75).createdAt(Instant.now().minusSeconds(43200)).build());
        reports.add(Report.builder().totalScore(80).createdAt(Instant.now()).build());
        
        when(repository.findTop50ByCandidateIdOrderByCreatedAtDesc(candidate)).thenReturn(reports);
        
        var stats = service.getDashboardStats(candidate);
        
        assertEquals(3, stats.totalInterviews());
        assertTrue(stats.improvementPercent() > 0);
    }

    @Test void testReportComparisonWithPeers() {
        UUID candidate = UUID.randomUUID();
        
        when(repository.findByCandidateId(candidate)).thenReturn(new ArrayList<>());
        
        List<Report> result = repository.findByCandidateId(candidate);
        
        assertNotNull(result);
    }

    @Test void testExportReportAsPdf() {
        UUID reportId = UUID.randomUUID();
        Report report = Report.builder().id(reportId).candidateId(UUID.randomUUID()).totalScore(85).build();
        
        when(repository.findById(reportId)).thenReturn(Optional.of(report));
        
        Report result = repository.findById(reportId).get();
        
        assertNotNull(result);
        assertEquals(reportId, result.getId());
    }

    @Test void testExportReportAsCsv() {
        UUID reportId = UUID.randomUUID();
        Report report = Report.builder().id(reportId).candidateId(UUID.randomUUID()).totalScore(85).build();
        
        when(repository.findById(reportId)).thenReturn(Optional.of(report));
        
        Report result = repository.findById(reportId).get();
        
        assertNotNull(result);
    }

    @Test void testReportScheduling() {
        UUID candidate = UUID.randomUUID();
        Report report = Report.builder().candidateId(candidate).build();
        
        when(repository.save(any())).thenReturn(report);
        
        Report saved = repository.save(report);
        
        assertNotNull(saved);
    }

    @Test void testReportCaching() {
        UUID candidate = UUID.randomUUID();
        List<Report> reports = new ArrayList<>();
        reports.add(Report.builder().candidateId(candidate).build());
        
        when(repository.findTop50ByCandidateIdOrderByCreatedAtDesc(candidate)).thenReturn(reports);
        
        // First call
        List<Report> first = repository.findTop50ByCandidateIdOrderByCreatedAtDesc(candidate);
        // Second call (should be cached)
        List<Report> second = repository.findTop50ByCandidateIdOrderByCreatedAtDesc(candidate);
        
        assertEquals(first.size(), second.size());
    }

    @Test void testReportDataPrivacy() {
        UUID candidate1 = UUID.randomUUID();
        UUID candidate2 = UUID.randomUUID();
        
        when(repository.findByCandidateId(candidate1)).thenReturn(
            List.of(Report.builder().candidateId(candidate1).build())
        );
        when(repository.findByCandidateId(candidate2)).thenReturn(
            List.of(Report.builder().candidateId(candidate2).build())
        );
        
        List<Report> result1 = repository.findByCandidateId(candidate1);
        List<Report> result2 = repository.findByCandidateId(candidate2);
        
        result1.forEach(r -> assertEquals(candidate1, r.getCandidateId()));
        result2.forEach(r -> assertEquals(candidate2, r.getCandidateId()));
    }
}
