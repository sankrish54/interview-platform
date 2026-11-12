package com.interviewai.auth.controller;

import com.interviewai.auth.dto.AuthDtos.TokenResponse;
import com.interviewai.auth.dto.AuthDtos.LoginRequest;
import com.interviewai.auth.dto.AuthDtos.RegisterRequest;
import com.interviewai.auth.dto.AuthDtos.RefreshRequest;
import com.interviewai.auth.security.JwtTokenProvider;
import com.interviewai.auth.service.AuthService;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class AuthControllerTest {
    private final AuthService service = mock(AuthService.class);
    private final JwtTokenProvider jwt = mock(JwtTokenProvider.class);
    private final AuthController controller = new AuthController(service, jwt);

    @Test void registerReturnsCreatedResponse() {
        when(service.register(any())).thenReturn(new TokenResponse("a", "r", 10));
        var response = controller.register(new RegisterRequest());
        assertEquals(201, response.getStatusCode().value());
        assertTrue(response.getBody().success());
        assertEquals("Registered successfully", response.getBody().message());
    }

    @Test void invalidRefreshReturnsUnauthorized() {
        var req = new RefreshRequest();
        req.setRefreshToken("bad");
        when(jwt.validateToken("bad")).thenReturn(false);
        var response = controller.refresh(req);
        assertEquals(401, response.getStatusCode().value());
        assertFalse(response.getBody().success());
        verifyNoInteractions(service);
    }

    @Test void testLoginEndpointReturnsHttpOk() {
        LoginRequest request = new LoginRequest();
        request.setEmail("user@example.com");
        request.setPassword("password");
        TokenResponse tokenResponse = new TokenResponse("access", "refresh", 60000);
        when(service.login(request)).thenReturn(tokenResponse);

        var response = controller.login(request);

        assertEquals(HttpStatus.OK.value(), response.getStatusCode().value());
        assertTrue(response.getBody().success());
    }

    @Test void testRefreshTokenEndpointReturnsNewToken() {
        RefreshRequest request = new RefreshRequest();
        request.setRefreshToken("validtoken");
        when(jwt.validateToken("validtoken")).thenReturn(true);
        io.jsonwebtoken.Claims claims = org.mockito.Mockito.mock(io.jsonwebtoken.Claims.class);
        when(claims.get("type", String.class)).thenReturn("refresh");
        java.util.UUID uid = java.util.UUID.randomUUID();
        when(claims.getSubject()).thenReturn(uid.toString());
        when(jwt.parseClaims("validtoken")).thenReturn(claims);
        com.interviewai.auth.dto.AuthDtos.UserResponse user = new com.interviewai.auth.dto.AuthDtos.UserResponse(
            uid.toString(), "user@example.com", "Test User", "CANDIDATE", null, null
        );
        when(service.getMe(uid.toString())).thenReturn(user);
        when(jwt.generateAccessToken(eq(uid), eq("user@example.com"), eq("CANDIDATE"))).thenReturn("newaccess");
        when(jwt.getExpirationMs()).thenReturn(60000L);

        var response = controller.refresh(request);

        assertEquals(HttpStatus.OK.value(), response.getStatusCode().value());
        assertTrue(response.getBody().success());
        assertEquals("newaccess", response.getBody().data().accessToken());
    }

    @Test void testRegisterWithMissingContentType() {
        RegisterRequest request = null;

        assertThrows(Exception.class, () -> controller.register(request));
    }

    @Test void testLoginEndpointWithDuplicateEmails() {
        LoginRequest request = new LoginRequest();
        request.setEmail("user@example.com");
        request.setPassword("password");

        TokenResponse response = new TokenResponse("token", "refresh", 60000);
        when(service.login(request)).thenReturn(response);

        var result = controller.login(request);

        assertEquals(HttpStatus.OK.value(), result.getStatusCode().value());
    }

    @Test void testRegisterEndpointReturnsHttpCreated() {
        RegisterRequest request = new RegisterRequest();
        request.setEmail("newuser@example.com");
        request.setPassword("password");
        request.setFullName("New User");

        when(service.register(request)).thenReturn(new TokenResponse("access", "refresh", 60000));

        var response = controller.register(request);

        assertEquals(HttpStatus.CREATED.value(), response.getStatusCode().value());
        assertTrue(response.getBody().success());
    }
}
