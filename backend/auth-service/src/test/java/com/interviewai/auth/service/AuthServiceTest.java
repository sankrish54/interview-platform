package com.interviewai.auth.service;

import com.interviewai.auth.dto.AuthDtos.LoginRequest;
import com.interviewai.auth.dto.AuthDtos.RegisterRequest;
import com.interviewai.auth.entity.User;
import com.interviewai.auth.repository.UserRepository;
import com.interviewai.auth.security.JwtTokenProvider;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class AuthServiceTest {
    private final UserRepository repository = mock(UserRepository.class);
    private final PasswordEncoder encoder = mock(PasswordEncoder.class);
    private final JwtTokenProvider jwt = new JwtTokenProvider("01234567890123456789012345678901", 60000, 120000);
    private final TokenBlacklistService blacklist = mock(TokenBlacklistService.class);
    private final AuthService service = new AuthService(repository, encoder, jwt, blacklist);

    @Test void registerNormalizesInputAndIssuesTokens() {
        RegisterRequest request = new RegisterRequest();
        request.setEmail("  User@Example.COM "); request.setPassword("password"); request.setFullName("  Ada Lovelace ");
        when(repository.existsByEmail("user@example.com")).thenReturn(false);
        when(encoder.encode("password")).thenReturn("hash");
        when(repository.save(any())).thenAnswer(invocation -> {
            User user = invocation.getArgument(0);
            user.setId(UUID.randomUUID());
            return user;
        });
        var response = service.register(request);

        assertTrue(jwt.validateToken(response.accessToken())); assertTrue(jwt.validateToken(response.refreshToken())); assertEquals(60000L, response.expiresIn());
        verify(repository).save(argThat(user -> user.getEmail().equals("user@example.com") && user.getFullName().equals("Ada Lovelace") && user.getPasswordHash().equals("hash")));
    }

    @Test void registerRejectsDuplicateEmail() {
        RegisterRequest request = new RegisterRequest(); request.setEmail("USER@example.com"); request.setPassword("password"); request.setFullName("Ada");
        when(repository.existsByEmail("user@example.com")).thenReturn(true);
        assertThrows(IllegalArgumentException.class, () -> service.register(request));
        verify(repository, never()).save(any());
    }

    @Test void loginRejectsMissingOrWrongPassword() {
        LoginRequest request = new LoginRequest(); request.setEmail("user@example.com"); request.setPassword("wrong");
        when(repository.findByEmail("user@example.com")).thenReturn(Optional.empty());
        assertThrows(BadCredentialsException.class, () -> service.login(request));
        User user = User.builder().id(UUID.randomUUID()).email("user@example.com").passwordHash("hash").fullName("Ada").build();
        when(repository.findByEmail("user@example.com")).thenReturn(Optional.of(user)); when(encoder.matches("wrong", "hash")).thenReturn(false);
        assertThrows(BadCredentialsException.class, () -> service.login(request));
    }

    @Test void getMeMapsUserAndMissingUserFails() {
        UUID id = UUID.randomUUID(); User user = User.builder().id(id).email("a@b.com").passwordHash("h").fullName("Ada").build();
        when(repository.findById(id)).thenReturn(Optional.of(user));
        assertEquals("a@b.com", service.getMe(id.toString()).email());
        when(repository.findById(id)).thenReturn(Optional.empty()); assertThrows(IllegalArgumentException.class, () -> service.getMe(id.toString()));
    }

    @Test void testLoginWithValidCredentials() {
        LoginRequest request = new LoginRequest();
        request.setEmail("user@example.com");
        request.setPassword("password");
        User user = User.builder().id(UUID.randomUUID()).email("user@example.com").passwordHash("hash").fullName("John Doe").build();
        when(repository.findByEmail("user@example.com")).thenReturn(Optional.of(user));
        when(encoder.matches("password", "hash")).thenReturn(true);

        var response = service.login(request);

        assertNotNull(response);
        assertTrue(jwt.validateToken(response.accessToken()));
        assertTrue(jwt.validateToken(response.refreshToken()));
        assertEquals(60000L, response.expiresIn());
    }

    @Test void testRefreshTokenGeneration() {
        UUID userId = UUID.randomUUID();
        String refreshToken = jwt.generateRefreshToken(userId);
        assertTrue(jwt.validateToken(refreshToken));
        assertEquals("refresh", jwt.parseClaims(refreshToken).get("type"));
    }

    @Test void testRegisterWithBlankFields() {
        RegisterRequest request = new RegisterRequest();
        request.setEmail("");
        request.setPassword("");
        request.setFullName("");
        
        assertThrows(IllegalArgumentException.class, () -> service.register(request));
    }

    @Test void testRegisterWithInvalidEmailFormat() {
        RegisterRequest request = new RegisterRequest();
        request.setEmail("invalid-email");
        request.setPassword("password");
        request.setFullName("Ada");
        
        assertThrows(IllegalArgumentException.class, () -> service.register(request));
    }

    @Test void testPasswordHashingNotStoredPlaintext() {
        RegisterRequest request = new RegisterRequest();
        request.setEmail("user@example.com");
        request.setPassword("password");
        request.setFullName("Ada");
        when(repository.existsByEmail("user@example.com")).thenReturn(false);
        when(encoder.encode("password")).thenReturn("hashedpassword");
        when(repository.save(any())).thenAnswer(invocation -> {
            User user = invocation.getArgument(0);
            user.setId(UUID.randomUUID());
            return user;
        });

        service.register(request);

        verify(repository).save(argThat(user -> user.getPasswordHash().equals("hashedpassword") && !user.getPasswordHash().equals("password")));
    }

    @Test void testGetUserById() {
        UUID userId = UUID.randomUUID();
        User user = User.builder().id(userId).email("user@example.com").passwordHash("hash").fullName("Ada").build();
        when(repository.findById(userId)).thenReturn(Optional.of(user));

        var result = service.getMe(userId.toString());

        assertEquals("user@example.com", result.email());
        assertEquals("Ada", result.fullName());
    }

    @Test void testGetUserByIdNotFound() {
        UUID userId = UUID.randomUUID();
        when(repository.findById(userId)).thenReturn(Optional.empty());

        assertThrows(IllegalArgumentException.class, () -> service.getMe(userId.toString()));
    }
}
