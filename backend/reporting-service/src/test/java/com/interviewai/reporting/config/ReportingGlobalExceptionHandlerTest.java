package com.interviewai.reporting.config;

import com.interviewai.reporting.dto.ErrorResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.context.request.WebRequest;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@SpringBootTest
class ReportingGlobalExceptionHandlerTest {
    private GlobalExceptionHandler exceptionHandler;
    private WebRequest webRequest;

    @BeforeEach
    void setUp() {
        exceptionHandler = new GlobalExceptionHandler();
        webRequest = mock(WebRequest.class);
    }

    @Test
    void testHandleReportGenerationException() {
        RuntimeException exception = new RuntimeException("Failed to generate report");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
        assertTrue(response.getBody().getMessage().contains("report"));
    }

    @Test
    void testHandleUnauthorizedAccess() {
        SecurityException exception = new SecurityException("Unauthorized access to report");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.FORBIDDEN, response.getStatusCode());
    }

    @Test
    void testHandleReportNotFound() {
        IllegalArgumentException exception = new IllegalArgumentException("Report not found");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.NOT_FOUND, response.getStatusCode());
    }

    @Test
    void testHandleInvalidDateRange() {
        IllegalArgumentException exception = new IllegalArgumentException("Invalid date range: from date after to date");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertTrue(response.getBody().getMessage().contains("date"));
    }

    @Test
    void testHandleExportException() {
        RuntimeException exception = new RuntimeException("Failed to export report");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
    }

    @Test
    void testHandleDataAccessException() {
        RuntimeException exception = new RuntimeException("Database access error");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
    }

    @Test
    void testHandleInvalidReportFormat() {
        IllegalArgumentException exception = new IllegalArgumentException("Invalid report format: supported formats are PDF, CSV, JSON");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
    }

    @Test
    void testHandleReportGenerationTimeout() {
        RuntimeException exception = new RuntimeException("Report generation timeout");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.GATEWAY_TIMEOUT, response.getStatusCode());
    }

    @Test
    void testHandleInsufficientDataException() {
        IllegalArgumentException exception = new IllegalArgumentException("Insufficient data to generate report");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
    }

    @Test
    void testHandleFilesystemException() {
        RuntimeException exception = new RuntimeException("Filesystem error: failed to write report file");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
    }

    @Test
    void testErrorResponseIncludesTimestamp() {
        RuntimeException exception = new RuntimeException("Test error");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertNotNull(response.getBody().getTimestamp());
    }

    @Test
    void testErrorResponseIncludesPath() {
        RuntimeException exception = new RuntimeException("Test error");
        when(webRequest.getDescription(false)).thenReturn("uri=/reports/user/123");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertNotNull(response.getBody().getPath());
    }

    @Test
    void testUnhandledExceptionReturnsGenericError() {
        Exception exception = new Exception("Unexpected error");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
    }

    @Test
    void testHandleInvalidUserException() {
        IllegalArgumentException exception = new IllegalArgumentException("User not found");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.NOT_FOUND, response.getStatusCode());
    }

    @Test
    void testHandleSchedulingException() {
        RuntimeException exception = new RuntimeException("Failed to schedule report generation");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
    }

    @Test
    void testErrorResponseStructure() {
        RuntimeException exception = new RuntimeException("Test error");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        ErrorResponse body = response.getBody();
        
        assertNotNull(body.getTimestamp());
        assertNotNull(body.getStatus());
        assertNotNull(body.getMessage());
        assertNotNull(body.getPath());
    }

    @Test
    void testMultipleErrorsHandling() {
        Exception[] exceptions = {
            new RuntimeException("Generation error"),
            new SecurityException("Access denied"),
            new IllegalArgumentException("Invalid format")
        };
        
        for (Exception ex : exceptions) {
            ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(ex, webRequest);
            assertNotNull(response.getBody());
        }
    }

    @Test
    void testExceptionMessagePreservation() {
        String errorMessage = "Cannot access report: user does not have permission";
        SecurityException exception = new SecurityException(errorMessage);
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertTrue(response.getBody().getMessage().contains("permission"));
    }

    @Test
    void testMemoryExceptionHandling() {
        OutOfMemoryError error = new OutOfMemoryError("Heap space exhausted");
        RuntimeException exception = new RuntimeException(error);
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
    }
}
