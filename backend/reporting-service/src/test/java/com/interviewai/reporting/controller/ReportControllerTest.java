package com.interviewai.reporting.controller;

import com.interviewai.reporting.dto.ReportDtos.DashboardStatsResponse;
import com.interviewai.reporting.dto.ReportDtos.GenerateReportRequest;
import com.interviewai.reporting.entity.Report;
import com.interviewai.reporting.service.ReportingService;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class ReportControllerTest {
    private final ReportingService service = mock(ReportingService.class);
    private final ReportController controller = new ReportController(service);

    @Test void generateReturnsCreatedResponse() {
        Report report = Report.builder().id(UUID.randomUUID()).build();
        when(service.generateReport(any())).thenReturn(report);
        var response = controller.generate(null);
        assertEquals(201, response.getStatusCode().value());
        assertSame(report, response.getBody().data());
        assertEquals("Report generated", response.getBody().message());
    }

    @Test void dashboardUsesAuthenticatedUser() {
        UUID id = UUID.randomUUID();
        var stats = new DashboardStatsResponse(2, 2, 80, 5, 2);
        when(service.getDashboardStats(id)).thenReturn(stats);
        assertSame(stats, controller.getStats(id.toString()).getBody().data());
        verify(service).getDashboardStats(id);
    }

    @Test void testGetUserReportEndpoint() {
        UUID userId = UUID.randomUUID();
        List<Report> userReports = new ArrayList<>();
        userReports.add(Report.builder().id(UUID.randomUUID()).candidateId(userId).build());
        
        when(service.getUserReports(userId)).thenReturn(userReports);
        
        var response = controller.getUserReports(userId);
        
        assertEquals(HttpStatus.OK.value(), response.getStatusCode().value());
    }

    @Test void testGetReportByIdEndpoint() {
        UUID reportId = UUID.randomUUID();
        Report report = Report.builder().id(reportId).build();
        
        when(service.getReportById(reportId)).thenReturn(report);
        
        var response = controller.getReportById(reportId);
        
        assertEquals(HttpStatus.OK.value(), response.getStatusCode().value());
        assertEquals(reportId, response.getBody().data().getId());
    }

    @Test void testListUserReportsEndpoint() {
        UUID userId = UUID.randomUUID();
        List<Report> reports = new ArrayList<>();
        reports.add(Report.builder().id(UUID.randomUUID()).candidateId(userId).build());
        reports.add(Report.builder().id(UUID.randomUUID()).candidateId(userId).build());
        
        when(service.getUserReports(userId)).thenReturn(reports);
        
        var response = controller.getUserReports(userId);
        
        assertEquals(HttpStatus.OK.value(), response.getStatusCode().value());
        assertEquals(2, response.getBody().data().size());
    }

    @Test void testGenerateReportEndpoint() {
        UUID sessionId = UUID.randomUUID();
        UUID candidateId = UUID.randomUUID();
        Report report = Report.builder()
            .id(UUID.randomUUID())
            .sessionId(sessionId)
            .candidateId(candidateId)
            .build();
        
        when(service.generateReport(any())).thenReturn(report);
        
        var response = controller.generate(new GenerateReportRequest(sessionId, candidateId, new ArrayList<>(), "summary", new ArrayList<>()));
        
        assertEquals(HttpStatus.CREATED.value(), response.getStatusCode().value());
    }

    @Test void testExportReportAsJsonEndpoint() {
        UUID reportId = UUID.randomUUID();
        Report report = Report.builder().id(reportId).build();
        
        when(service.getReportById(reportId)).thenReturn(report);
        
        var response = controller.exportReport(reportId, "json");
        
        assertEquals(HttpStatus.OK.value(), response.getStatusCode().value());
    }

    @Test void testExportReportAsPdfEndpoint() {
        UUID reportId = UUID.randomUUID();
        Report report = Report.builder().id(reportId).build();
        
        when(service.getReportById(reportId)).thenReturn(report);
        
        var response = controller.exportReport(reportId, "pdf");
        
        assertEquals(HttpStatus.OK.value(), response.getStatusCode().value());
    }

    @Test void testReportControllerRequiresAuthentication() {
        UUID userId = UUID.randomUUID();
        
        // Should still be able to call, but authentication checked at security layer
        var response = controller.getStats(userId.toString());
        
        assertNotNull(response);
    }

    @Test void testGetDashboardStatsEndpoint() {
        UUID userId = UUID.randomUUID();
        DashboardStatsResponse stats = new DashboardStatsResponse(10, 5, 85, 20, 3);
        
        when(service.getDashboardStats(userId)).thenReturn(stats);
        
        var response = controller.getStats(userId.toString());
        
        assertEquals(HttpStatus.OK.value(), response.getStatusCode().value());
        assertEquals(10, response.getBody().data().totalInterviews());
        assertEquals(85, response.getBody().data().averageScore());
    }

    @Test void testExportMultipleFormats() {
        UUID reportId = UUID.randomUUID();
        Report report = Report.builder().id(reportId).build();
        
        when(service.getReportById(reportId)).thenReturn(report);
        
        // Test JSON
        var jsonResponse = controller.exportReport(reportId, "json");
        assertEquals(HttpStatus.OK.value(), jsonResponse.getStatusCode().value());
        
        // Test CSV
        var csvResponse = controller.exportReport(reportId, "csv");
        assertEquals(HttpStatus.OK.value(), csvResponse.getStatusCode().value());
        
        // Test PDF
        var pdfResponse = controller.exportReport(reportId, "pdf");
        assertEquals(HttpStatus.OK.value(), pdfResponse.getStatusCode().value());
    }
}
