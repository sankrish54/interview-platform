package com.interviewai.scoring.config;

import com.interviewai.scoring.exception.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.context.request.WebRequest;

import java.time.LocalDateTime;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

/**
 * Unit tests for GlobalExceptionHandler in Scoring Service
 * Tests proper error response handling and HTTP status codes
 */
class GlobalExceptionHandlerTest {

    private GlobalExceptionHandler exceptionHandler;
    private WebRequest mockRequest;

    @BeforeEach
    void setUp() {
        exceptionHandler = new GlobalExceptionHandler();
        mockRequest = mock(WebRequest.class);
        when(mockRequest.getDescription(false)).thenReturn("uri=/test");
    }

    /**
     * TEST 1: Handle compilation exception
     * Verifies compilation errors return 400 Bad Request
     */
    @Test
    void testHandleCompilationException() {
        // Given: Compilation exception
        CompilationException ex = new CompilationException("Syntax error at line 5");

        // When: Exception handler processes it
        ResponseEntity<Object> response = exceptionHandler.handleCompilationException(ex, mockRequest);

        // Then: Should return 400 Bad Request
        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        Map<String, Object> body = (Map<String, Object>) response.getBody();
        assertNotNull(body);
        assertTrue(body.containsKey("message"));
        assertTrue(body.get("message").toString().contains("Syntax error"));
    }

    /**
     * TEST 2: Handle runtime execution exception
     * Verifies runtime errors return proper response
     */
    @Test
    void testHandleRuntimeExecutionException() {
        // Given: Runtime execution exception
        RuntimeExecutionException ex = new RuntimeExecutionException("Null pointer exception at line 10");

        // When: Exception handler processes it
        ResponseEntity<Object> response = exceptionHandler.handleRuntimeExecutionException(ex, mockRequest);

        // Then: Should return 400 or 500
        assertTrue(
            response.getStatusCode().equals(HttpStatus.BAD_REQUEST) ||
            response.getStatusCode().equals(HttpStatus.INTERNAL_SERVER_ERROR)
        );
    }

    /**
     * TEST 3: Handle timeout exception
     * Verifies timeout returns 504 Gateway Timeout
     */
    @Test
    void testHandleTimeoutException() {
        // Given: Timeout exception
        TimeoutException ex = new TimeoutException("Execution exceeded 30 seconds");

        // When: Exception handler processes it
        ResponseEntity<Object> response = exceptionHandler.handleTimeoutException(ex, mockRequest);

        // Then: Should return 504 Gateway Timeout
        assertEquals(HttpStatus.GATEWAY_TIMEOUT, response.getStatusCode());
    }

    /**
     * TEST 4: Handle external service exception
     * Verifies external service errors return 502 Bad Gateway
     */
    @Test
    void testHandleExternalServiceException() {
        // Given: External service exception
        ExternalServiceException ex = new ExternalServiceException("Judge0 API unavailable");

        // When: Exception handler processes it
        ResponseEntity<Object> response = exceptionHandler.handleExternalServiceException(ex, mockRequest);

        // Then: Should return 502 Bad Gateway
        assertEquals(HttpStatus.BAD_GATEWAY, response.getStatusCode());
    }

    /**
     * TEST 5: Handle file processing exception
     * Verifies file processing errors
     */
    @Test
    void testHandleFileProcessingException() {
        // Given: File processing exception
        FileProcessingException ex = new FileProcessingException("PDF parsing failed");

        // When: Exception handler processes it
        ResponseEntity<Object> response = exceptionHandler.handleFileProcessingException(ex, mockRequest);

        // Then: Should return 400 Bad Request
        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
    }

    /**
     * TEST 6: Handle validation exception
     * Verifies validation errors return 400
     */
    @Test
    void testHandleValidationException() {
        // Given: Validation exception
        ValidationException ex = new ValidationException("Invalid language ID");

        // When: Exception handler processes it
        ResponseEntity<Object> response = exceptionHandler.handleValidationException(ex, mockRequest);

        // Then: Should return 400 Bad Request
        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
    }

    /**
     * TEST 7: Error response includes timestamp
     * Verifies all error responses include timestamp
     */
    @Test
    void testErrorResponseIncludesTimestamp() {
        // Given: Exception
        CompilationException ex = new CompilationException("Test error");

        // When: Processing exception
        ResponseEntity<Object> response = exceptionHandler.handleCompilationException(ex, mockRequest);

        // Then: Response should include timestamp
        Map<String, Object> body = (Map<String, Object>) response.getBody();
        assertNotNull(body);
        assertTrue(body.containsKey("timestamp"));
    }

    /**
     * TEST 8: Error response includes path
     * Verifies error response includes request path
     */
    @Test
    void testErrorResponseIncludesPath() {
        // Given: Exception with request
        CompilationException ex = new CompilationException("Test error");

        // When: Processing exception
        ResponseEntity<Object> response = exceptionHandler.handleCompilationException(ex, mockRequest);

        // Then: Response should include path
        Map<String, Object> body = (Map<String, Object>) response.getBody();
        assertNotNull(body);
        assertTrue(body.containsKey("path") || body.containsKey("uri"));
    }

    /**
     * TEST 9: Unhandled exception returns generic error
     * Verifies unknown exceptions don't leak sensitive details
     */
    @Test
    void testUnhandledExceptionReturnsGenericError() {
        // Given: Generic unhandled exception
        Exception ex = new RuntimeException("Internal system error");

        // When: Exception handler processes it
        ResponseEntity<Object> response = exceptionHandler.handleGeneralException(ex, mockRequest);

        // Then: Should return 500 with generic message
        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
        Map<String, Object> body = (Map<String, Object>) response.getBody();
        assertNotNull(body);
        String message = body.get("message").toString();
        assertFalse(message.contains("Internal system error")); // Sensitive info hidden
    }

    /**
     * TEST 10: Error response status code matches HTTP standard
     * Verifies proper HTTP status codes are used
     */
    @Test
    void testErrorResponseStatusCodeMatches() {
        // Given: Different exceptions
        Map<Exception, HttpStatus> exceptionMap = Map.of(
            new CompilationException("error"), HttpStatus.BAD_REQUEST,
            new TimeoutException("timeout"), HttpStatus.GATEWAY_TIMEOUT,
            new ExternalServiceException("service down"), HttpStatus.BAD_GATEWAY
        );

        // When & Then: Each exception should map to correct status
        for (Map.Entry<Exception, HttpStatus> entry : exceptionMap.entrySet()) {
            Exception ex = entry.getKey();
            HttpStatus expectedStatus = entry.getValue();
            
            ResponseEntity<Object> response;
            if (ex instanceof CompilationException) {
                response = exceptionHandler.handleCompilationException((CompilationException) ex, mockRequest);
            } else if (ex instanceof TimeoutException) {
                response = exceptionHandler.handleTimeoutException((TimeoutException) ex, mockRequest);
            } else {
                response = exceptionHandler.handleExternalServiceException((ExternalServiceException) ex, mockRequest);
            }
            
            assertEquals(expectedStatus, response.getStatusCode());
        }
    }

    /**
     * TEST 11: Error response includes error code
     * Verifies error response contains error identifier
     */
    @Test
    void testErrorResponseIncludesErrorCode() {
        // Given: Exception
        CompilationException ex = new CompilationException("Test error");

        // When: Processing exception
        ResponseEntity<Object> response = exceptionHandler.handleCompilationException(ex, mockRequest);

        // Then: Response should include error code
        Map<String, Object> body = (Map<String, Object>) response.getBody();
        assertNotNull(body);
        assertTrue(body.containsKey("error") || body.containsKey("errorCode"));
    }

    /**
     * TEST 12: Multiple exception handling
     * Verifies correct handling of various exception types
     */
    @Test
    void testMultipleExceptionHandling() {
        // Given: Multiple different exceptions
        Exception[] exceptions = {
            new CompilationException("Compilation failed"),
            new RuntimeExecutionException("Runtime error"),
            new TimeoutException("Timeout"),
            new ExternalServiceException("Service error"),
            new FileProcessingException("File error")
        };

        // When & Then: Each should be handled
        for (Exception ex : exceptions) {
            ResponseEntity<Object> response = null;
            
            if (ex instanceof CompilationException) {
                response = exceptionHandler.handleCompilationException((CompilationException) ex, mockRequest);
            } else if (ex instanceof RuntimeExecutionException) {
                response = exceptionHandler.handleRuntimeExecutionException((RuntimeExecutionException) ex, mockRequest);
            } else if (ex instanceof TimeoutException) {
                response = exceptionHandler.handleTimeoutException((TimeoutException) ex, mockRequest);
            } else if (ex instanceof ExternalServiceException) {
                response = exceptionHandler.handleExternalServiceException((ExternalServiceException) ex, mockRequest);
            } else if (ex instanceof FileProcessingException) {
                response = exceptionHandler.handleFileProcessingException((FileProcessingException) ex, mockRequest);
            }
            
            assertNotNull(response);
            assertNotNull(response.getStatusCode());
        }
    }

    /**
     * TEST 13: Error response consistency
     * Verifies all error responses have consistent structure
     */
    @Test
    void testErrorResponseConsistency() {
        // Given: Different exceptions
        CompilationException ex1 = new CompilationException("Error 1");
        TimeoutException ex2 = new TimeoutException("Error 2");

        // When: Processing both
        ResponseEntity<Object> response1 = exceptionHandler.handleCompilationException(ex1, mockRequest);
        ResponseEntity<Object> response2 = exceptionHandler.handleTimeoutException(ex2, mockRequest);

        // Then: Both should have same response structure
        Map<String, Object> body1 = (Map<String, Object>) response1.getBody();
        Map<String, Object> body2 = (Map<String, Object>) response2.getBody();

        assertEquals(body1.keySet(), body2.keySet(), "Error response structure should be consistent");
    }

    /**
     * TEST 14: Memory exception handling
     * Verifies handling of out-of-memory errors
     */
    @Test
    void testMemoryExceptionHandling() {
        // Given: Memory limit exceeded
        RuntimeExecutionException ex = new RuntimeExecutionException("Memory limit exceeded");

        // When: Processing exception
        ResponseEntity<Object> response = exceptionHandler.handleRuntimeExecutionException(ex, mockRequest);

        // Then: Should be handled gracefully
        assertNotNull(response);
    }

    /**
     * TEST 15: HTTP 500 error not exposed to client
     * Verifies that stack traces are not exposed
     */
    @Test
    void testHttpErrorNotExposedToClient() {
        // Given: Exception
        CompilationException ex = new CompilationException("Internal error");

        // When: Processing exception
        ResponseEntity<Object> response = exceptionHandler.handleCompilationException(ex, mockRequest);

        // Then: Response should not contain stack trace
        Map<String, Object> body = (Map<String, Object>) response.getBody();
        String bodyString = body.toString();
        assertFalse(bodyString.contains("at "), "Stack trace should not be exposed");
    }
}
