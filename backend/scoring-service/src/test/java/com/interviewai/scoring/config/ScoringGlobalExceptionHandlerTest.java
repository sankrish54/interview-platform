package com.interviewai.scoring.config;

import com.interviewai.scoring.dto.ErrorResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.context.request.WebRequest;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@SpringBootTest
class ScoringGlobalExceptionHandlerTest {
    private GlobalExceptionHandler exceptionHandler;
    private WebRequest webRequest;

    @BeforeEach
    void setUp() {
        exceptionHandler = new GlobalExceptionHandler();
        webRequest = mock(WebRequest.class);
    }

    @Test
    void testHandleCompilationException() {
        RuntimeException exception = new RuntimeException("Compilation error: syntax error at line 5");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertTrue(response.getBody().getMessage().contains("Compilation"));
    }

    @Test
    void testHandleRuntimeExecutionException() {
        RuntimeException exception = new RuntimeException("Runtime error: NullPointerException");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
    }

    @Test
    void testHandleTimeoutException() {
        RuntimeException exception = new RuntimeException("Execution timeout: exceeded 5000ms");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.GATEWAY_TIMEOUT, response.getStatusCode());
    }

    @Test
    void testHandleExternalServiceException() {
        RuntimeException exception = new RuntimeException("External service error");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.BAD_GATEWAY, response.getStatusCode());
    }

    @Test
    void testHandleFileProcessingException() {
        RuntimeException exception = new RuntimeException("File processing error: invalid format");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
    }

    @Test
    void testHandleMemoryLimitException() {
        RuntimeException exception = new RuntimeException("Memory limit exceeded: 512MB");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
    }

    @Test
    void testHandleInvalidLanguageException() {
        IllegalArgumentException exception = new IllegalArgumentException("Unsupported language: cobol");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
    }

    @Test
    void testHandleInvalidCodeException() {
        IllegalArgumentException exception = new IllegalArgumentException("Code cannot be empty");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
    }

    @Test
    void testHandleCodeSizeLimitException() {
        RuntimeException exception = new RuntimeException("Code size exceeds maximum limit");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.REQUEST_ENTITY_TOO_LARGE, response.getStatusCode());
    }

    @Test
    void testHandleSubmissionNotFoundException() {
        IllegalArgumentException exception = new IllegalArgumentException("Submission not found");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.NOT_FOUND, response.getStatusCode());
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
        when(webRequest.getDescription(false)).thenReturn("uri=/score/submit");
        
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
    void testStackOverflowException() {
        StackOverflowError error = new StackOverflowError("Stack overflow detected");
        RuntimeException exception = new RuntimeException(error);
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
    }

    @Test
    void testWrongAnswerException() {
        RuntimeException exception = new RuntimeException("Wrong answer: expected 10 but got 5");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertTrue(response.getBody().getMessage().contains("Wrong answer"));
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
            new RuntimeException("Compilation error"),
            new RuntimeException("Timeout"),
            new IllegalArgumentException("Invalid code")
        };
        
        for (Exception ex : exceptions) {
            ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(ex, webRequest);
            assertNotNull(response.getBody());
        }
    }

    @Test
    void testExceptionMessagePreservation() {
        String errorMessage = "Syntax error at line 15: unexpected token";
        RuntimeException exception = new RuntimeException(errorMessage);
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertTrue(response.getBody().getMessage().contains("Syntax error"));
    }

    @Test
    void testOutputTooLargeException() {
        RuntimeException exception = new RuntimeException("Program output exceeds maximum size");
        
        ResponseEntity<ErrorResponse> response = exceptionHandler.handleException(exception, webRequest);
        
        assertEquals(HttpStatus.REQUEST_ENTITY_TOO_LARGE, response.getStatusCode());
    }
}
