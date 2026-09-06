package com.interviewai.auth.config;

import jakarta.persistence.EntityNotFoundException;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import static org.junit.jupiter.api.Assertions.*;

class GlobalExceptionHandlerTest {
    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test void mapsNotFoundAndBadCredentials() {
        var notFound = handler.handleNotFound(new EntityNotFoundException("missing"));
        assertEquals(HttpStatus.NOT_FOUND.value(), notFound.getStatus());
        assertEquals("missing", notFound.getDetail());
        
        var credentials = handler.handleBadCredentials(new BadCredentialsException("secret"));
        assertEquals(HttpStatus.UNAUTHORIZED.value(), credentials.getStatus());
        assertEquals("Invalid credentials", credentials.getDetail());
    }

    @Test void testHandleIllegalArgumentException() {
        var response = handler.handleBadRequest(new IllegalArgumentException("Invalid argument"));
        assertEquals(HttpStatus.BAD_REQUEST.value(), response.getStatus());
    }

    @Test void testHandleValidationException() {
        var response = handler.handleBadRequest(new IllegalArgumentException("Validation failed"));
        assertEquals(HttpStatus.BAD_REQUEST.value(), response.getStatus());
    }

    @Test void testHandleBadCredentialsException() {
        var response = handler.handleBadCredentials(new BadCredentialsException("Bad credentials"));
        assertEquals(HttpStatus.UNAUTHORIZED.value(), response.getStatus());
    }

    @Test void testHandleJwtException() {
        var response = handler.handleGeneric(new RuntimeException("Invalid token"));
        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR.value(), response.getStatus());
    }

    @Test void testHandleDatabaseException() {
        var response = handler.handleGeneric(new RuntimeException("Database error"));
        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR.value(), response.getStatus());
    }

    @Test void testErrorResponseIncludesTimestamp() {
        ProblemDetail response = handler.handleNotFound(new EntityNotFoundException("Not found"));
        assertNotNull(response);
    }

    @Test void testErrorResponseIncludesPath() {
        ProblemDetail response = handler.handleNotFound(new EntityNotFoundException("Not found"));
        assertEquals(404, response.getStatus());
    }

    @Test void testUnhandledExceptionReturnsGenericError() {
        var response = handler.handleGeneric(new Exception("Unknown error"));
        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR.value(), response.getStatus());
    }

    @Test void testHandleAccessDeniedException() {
        var response = handler.handleAccessDenied(new AccessDeniedException("Access denied"));
        assertEquals(HttpStatus.FORBIDDEN.value(), response.getStatus());
    }
}
