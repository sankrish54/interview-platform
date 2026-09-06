package com.interviewai.session.config;

import com.interviewai.session.dto.ErrorResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.context.request.WebRequest;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@SpringBootTest
class SessionGlobalExceptionHandlerTest {
    private GlobalExceptionHandler exceptionHandler;
    private WebRequest webRequest;

    @BeforeEach
    void setUp() {
        exceptionHandler = new GlobalExceptionHandler();
        webRequest = mock(WebRequest.class);
    }

    @Test
    void testHandleSessionNotFoundException() {
        IllegalArgumentException exception = new IllegalArgumentException("Session not found");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertNotNull(response);
        assertEquals(HttpStatus.NOT_FOUND, response.getStatusCode());
        assertNotNull(response.getBody());
    }

    @Test
    void testHandleInvalidSessionData() {
        IllegalArgumentException exception = new IllegalArgumentException("Invalid session data");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
    }

    @Test
    void testHandleWebSocketConnectionError() {
        RuntimeException exception = new RuntimeException("WebSocket connection failed");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, response.getStatusCode());
    }

    @Test
    void testHandleSessionTimeout() {
        IllegalStateException exception = new IllegalStateException("Session timeout");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.REQUEST_TIMEOUT, response.getStatusCode());
    }

    @Test
    void testHandleMessageProcessingError() {
        RuntimeException exception = new RuntimeException("Failed to process message");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
    }

    @Test
    void testErrorResponseIncludesTimestamp() {
        IllegalArgumentException exception = new IllegalArgumentException("Test error");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertNotNull(response.getBody().getTimestamp());
    }

    @Test
    void testErrorResponseIncludesPath() {
        IllegalArgumentException exception = new IllegalArgumentException("Test error");
        when(webRequest.getDescription(false)).thenReturn("uri=/sessions/123");
        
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
    void testConcurrentModificationException() {
        RuntimeException exception = new RuntimeException("Concurrent modification detected");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.CONFLICT, response.getStatusCode());
    }

    @Test
    void testDatabaseException() {
        RuntimeException exception = new RuntimeException("Database error occurred");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
    }

    @Test
    void testSessionAlreadyActive() {
        IllegalStateException exception = new IllegalStateException("Session already active");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.CONFLICT, response.getStatusCode());
    }

    @Test
    void testMessageBroadcastError() {
        RuntimeException exception = new RuntimeException("Failed to broadcast message");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
    }

    @Test
    void testUnauthorizedSessionAccess() {
        SecurityException exception = new SecurityException("Unauthorized session access");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.FORBIDDEN, response.getStatusCode());
    }

    @Test
    void testErrorResponseStructure() {
        IllegalArgumentException exception = new IllegalArgumentException("Test error");
        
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
            new IllegalArgumentException("Error 1"),
            new RuntimeException("Error 2"),
            new IllegalStateException("Error 3")
        };
        
        for (Exception ex : exceptions) {
            ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(ex, webRequest);
            assertNotNull(response.getBody());
        }
    }

    @Test
    void testExceptionMessagePreservation() {
        String errorMessage = "Session ID is required";
        IllegalArgumentException exception = new IllegalArgumentException(errorMessage);
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertTrue(response.getBody().getMessage().contains(errorMessage));
    }
}
