package com.interviewai.interview.config;

import jakarta.persistence.EntityNotFoundException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;

import static org.junit.jupiter.api.Assertions.*;

class InterviewGlobalExceptionHandlerTest {
    private GlobalExceptionHandler exceptionHandler;

    @BeforeEach
    void setUp() {
        exceptionHandler = new GlobalExceptionHandler();
    }

    @Test
    void testHandleEntityNotFoundException() {
        EntityNotFoundException ex = new EntityNotFoundException("Interview not found");
        ProblemDetail pd = exceptionHandler.handleNotFound(ex);
        assertEquals(HttpStatus.NOT_FOUND.value(), pd.getStatus());
        assertEquals("Interview not found", pd.getDetail());
    }

    @Test
    void testHandleIllegalArgumentException() {
        IllegalArgumentException ex = new IllegalArgumentException("Invalid argument");
        ProblemDetail pd = exceptionHandler.handleBadRequest(ex);
        assertEquals(HttpStatus.BAD_REQUEST.value(), pd.getStatus());
        assertEquals("Invalid argument", pd.getDetail());
    }

    @Test
    void testHandleBadCredentialsException() {
        BadCredentialsException ex = new BadCredentialsException("Bad credentials");
        ProblemDetail pd = exceptionHandler.handleBadCredentials(ex);
        assertEquals(HttpStatus.UNAUTHORIZED.value(), pd.getStatus());
        assertEquals("Invalid credentials", pd.getDetail());
    }

    @Test
    void testHandleAccessDeniedException() {
        AccessDeniedException ex = new AccessDeniedException("Access denied");
        ProblemDetail pd = exceptionHandler.handleAccessDenied(ex);
        assertEquals(HttpStatus.FORBIDDEN.value(), pd.getStatus());
        assertEquals("Access denied", pd.getDetail());
    }

    @Test
    void testHandleGenericException() {
        RuntimeException ex = new RuntimeException("Unexpected error");
        ProblemDetail pd = exceptionHandler.handleGeneric(ex);
        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR.value(), pd.getStatus());
        assertEquals("An unexpected error occurred", pd.getDetail());
    }
}
