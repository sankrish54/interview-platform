package com.interviewai.reporting.service;

import com.interviewai.reporting.dto.ReportDtos.*;
import com.interviewai.reporting.entity.Report;
import com.interviewai.reporting.repository.ReportRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class ReportingService {

    private final ReportRepository reportRepo;

    /**
     * Aggregates scores, transcript highlights, and code submission
     * into a persisted Report entity.
     */
    @Transactional
    public Report generateReport(GenerateReportRequest req) {
        double totalScore = req.scores().stream()
            .mapToDouble(s -> s.value() * s.weight())
            .sum();
        double roundedTotal = Math.round(totalScore * 10.0) / 10.0;

        Report report = Report.builder()
            .sessionId(req.sessionId())
            .candidateId(req.candidateId())   // BUG FIX: was never set
            .totalScore(roundedTotal)
            .summary(req.summary())
            .recommendations(req.recommendations())
            .build();

        Report saved = reportRepo.save(report);
        log.info("Generated report {} for session {}, score={}",
            saved.getId(), req.sessionId(), roundedTotal);
        return saved;
    }

    @Transactional(readOnly = true)
    public Report getBySessionId(UUID sessionId) {
        return reportRepo.findBySessionId(sessionId)
            .or(() -> reportRepo.findByInterviewId(sessionId))
            .orElseThrow(() -> new IllegalArgumentException("Report not found for session: " + sessionId));
    }

    @Transactional(readOnly = true)
    public List<Report> getForCandidate(UUID candidateId) {
        return reportRepo.findTop50ByCandidateIdOrderByCreatedAtDesc(candidateId);
    }

    /**
     * Dashboard stats: average score, improvement trend, streak
     */
    @Transactional(readOnly = true)
    public DashboardStatsResponse getDashboardStats(UUID candidateId) {
        List<Report> reports = getForCandidate(candidateId);
        if (reports.isEmpty()) {
            return new DashboardStatsResponse(0, 0, 0.0, 0.0, 0);
        }

        double avg = reports.stream().mapToDouble(Report::getTotalScore).average().orElse(0.0);

        // Improvement: compare recent vs earlier sessions
        double improvement = 0.0;
        if (reports.size() >= 2) {
            int window = reports.size() >= 6 ? 3 : reports.size() / 2;
            double recent = reports.subList(0, window)
                .stream().mapToDouble(Report::getTotalScore).average().orElse(avg);
            double earlier = reports.subList(window, Math.min(window * 2, reports.size()))
                .stream().mapToDouble(Report::getTotalScore).average().orElse(avg);
            improvement = recent - earlier;
        }

        return new DashboardStatsResponse(
            reports.size(),
            reports.size(), // simplified: all reports are for completed sessions
            Math.round(avg * 10.0) / 10.0,
            Math.round(improvement * 10.0) / 10.0,
            calculateStreak(reports)
        );
    }

    private int calculateStreak(List<Report> reports) {
        if (reports.isEmpty()) return 0;
        java.util.Set<java.time.LocalDate> uniqueDays = reports.stream()
            .map(r -> r.getCreatedAt().atZone(java.time.ZoneOffset.UTC).toLocalDate())
            .collect(java.util.stream.Collectors.toCollection(java.util.TreeSet::new));
        List<java.time.LocalDate> sortedDays = new java.util.ArrayList<>(uniqueDays);
        if (sortedDays.isEmpty()) return 0;
        int streak = 1;
        for (int i = sortedDays.size() - 1; i > 0; i--) {
            if (sortedDays.get(i).minusDays(1).equals(sortedDays.get(i - 1))) {
                streak++;
            } else {
                break;
            }
        }
        return streak;
    }
}
