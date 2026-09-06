package com.interviewai.interview.config;

import com.interviewai.interview.dto.ErrorResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.junit.jupiter.SpringJUnitConfig;
import org.springframework.web.context.request.WebRequest;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@SpringBootTest
class InterviewGlobalExceptionHandlerTest {
    private GlobalExceptionHandler exceptionHandler;
    private WebRequest webRequest;

    @BeforeEach
    void setUp() {
        exceptionHandler = new GlobalExceptionHandler();
        webRequest = mock(WebRequest.class);
    }

    @Test
    void testHandleInterviewNotFoundException() {
        IllegalArgumentException exception = new IllegalArgumentException("Interview not found");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertNotNull(response);
        assertEquals(HttpStatus.NOT_FOUND, response.getStatusCode());
        assertNotNull(response.getBody());
        assertTrue(response.getBody().getMessage().contains("Interview"));
    }

    @Test
    void testHandleInvalidInterviewData() {
        IllegalArgumentException exception = new IllegalArgumentException("Invalid interview data: title cannot be empty");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertTrue(response.getBody().getMessage().contains("Invalid"));
    }

    @Test
    void testHandleSessionServiceUnavailable() {
        RuntimeException exception = new RuntimeException("Session service unavailable");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, response.getStatusCode());
    }

    @Test
    void testHandleInterviewAlreadyInProgress() {
        IllegalStateException exception = new IllegalStateException("Interview already in progress");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.CONFLICT, response.getStatusCode());
    }

    @Test
    void testHandleExternalServiceTimeout() {
        RuntimeException exception = new RuntimeException("External service timeout");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.GATEWAY_TIMEOUT, response.getStatusCode());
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
        when(webRequest.getDescription(false)).thenReturn("uri=/interviews/123");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertNotNull(response.getBody().getPath());
    }

    @Test
    void testUnhandledExceptionReturnsGenericError() {
        Exception exception = new Exception("Unexpected error");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
        assertTrue(response.getBody().getMessage().length() > 0);
    }

    @Test
    void testNullPointerExceptionHandling() {
        NullPointerException exception = new NullPointerException("Null value encountered");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
    }

    @Test
    void testArithmeticExceptionHandling() {
        ArithmeticException exception = new ArithmeticException("Division by zero");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
    }

    @Test
    void testInterviewValidationException() {
        IllegalArgumentException exception = new IllegalArgumentException("Duration must be positive");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertTrue(response.getBody().getMessage().contains("Duration"));
    }

    @Test
    void testErrorResponseHasCorrectStatus() {
        IllegalArgumentException exception = new IllegalArgumentException("Invalid data");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertNotNull(response.getStatusCode());
        assertTrue(response.getStatusCode().is4xxClientError() || response.getStatusCode().is5xxServerError());
    }

    @Test
    void testMultipleExceptionsHandling() {
        IllegalArgumentException ex1 = new IllegalArgumentException("Error 1");
        RuntimeException ex2 = new RuntimeException("Error 2");
        IllegalStateException ex3 = new IllegalStateException("Error 3");
        
        ResponseEntity<ErrorResponse> response1 = exceptionHandler.handleException(ex1, webRequest);
        ResponseEntity<ErrorResponse> response2 = exceptionHandler.handleException(ex2, webRequest);
        ResponseEntity<ErrorResponse> response3 = exceptionHandler.handleException(ex3, webRequest);
        
        assertNotNull(response1.getBody());
        assertNotNull(response2.getBody());
        assertNotNull(response3.getBody());
    }

    @Test
    void testExceptionMessagePreservation() {
        String errorMessage = "Interview title is required";
        IllegalArgumentException exception = new IllegalArgumentException(errorMessage);
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertTrue(response.getBody().getMessage().contains(errorMessage));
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
}
