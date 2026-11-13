package com.interviewai.reporting.controller;

import com.interviewai.reporting.dto.ReportDtos.*;
import com.interviewai.reporting.entity.Report;
import com.interviewai.reporting.service.ReportingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/reports")
@RequiredArgsConstructor
public class ReportController {

    private final ReportingService reportingService;

    /** Called by scoring-service after scores are persisted */
    @PostMapping
    public ResponseEntity<ApiResponse<Report>> generate(@Valid @RequestBody GenerateReportRequest req) {
        Report report = reportingService.generateReport(req);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok("Report generated", report));
    }

    /** Get report by session ID — candidate owner or ADMIN only */
    @GetMapping("/session/{sessionId}")
    public ResponseEntity<ApiResponse<Report>> getBySession(
        @PathVariable UUID sessionId,
        @AuthenticationPrincipal String userId,
        org.springframework.security.core.Authentication auth
    ) {
        Report report = reportingService.getBySessionId(sessionId);
        boolean isAdmin = auth != null && auth.getAuthorities().stream()
            .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
        if (!isAdmin && (report.getCandidateId() == null || !report.getCandidateId().toString().equals(userId))) {
            throw new org.springframework.web.server.ResponseStatusException(
                HttpStatus.FORBIDDEN, "You are not authorized to view this report"
            );
        }
        return ResponseEntity.ok(ApiResponse.ok(report));
    }

    /** Dashboard stats for the authenticated user */
    @GetMapping("/dashboard/stats")
    public ResponseEntity<ApiResponse<DashboardStatsResponse>> getStats(
        @AuthenticationPrincipal String userId
    ) {
        return ResponseEntity.ok(ApiResponse.ok(
            reportingService.getDashboardStats(UUID.fromString(userId))
        ));
    }
}
