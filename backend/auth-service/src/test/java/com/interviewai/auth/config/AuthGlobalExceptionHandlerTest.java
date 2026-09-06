package com.interviewai.auth.config;

import jakarta.persistence.EntityNotFoundException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.security.authentication.BadCredentialsException;

import static org.junit.jupiter.api.Assertions.*;

class AuthGlobalExceptionHandlerTest {
    private GlobalExceptionHandler exceptionHandler;

    @BeforeEach
    void setUp() {
        exceptionHandler = new GlobalExceptionHandler();
    }

    @Test
    void testHandleNotFound() {
        ProblemDetail response = exceptionHandler.handleNotFound(new EntityNotFoundException("User not found"));
        assertEquals(HttpStatus.NOT_FOUND.value(), response.getStatus());
        assertEquals("User not found", response.getDetail());
    }

    @Test
    void testHandleBadRequest() {
        ProblemDetail response = exceptionHandler.handleBadRequest(new IllegalArgumentException("Invalid request"));
        assertEquals(HttpStatus.BAD_REQUEST.value(), response.getStatus());
    }

    @Test
    void testHandleBadCredentials() {
        ProblemDetail response = exceptionHandler.handleBadCredentials(new BadCredentialsException("Invalid credentials"));
        assertEquals(HttpStatus.UNAUTHORIZED.value(), response.getStatus());
        assertEquals("Invalid credentials", response.getDetail());
    }

    @Test
    void testHandleGenericException() {
        ProblemDetail response = exceptionHandler.handleGeneric(new RuntimeException("Server error"));
        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR.value(), response.getStatus());
    }
}
