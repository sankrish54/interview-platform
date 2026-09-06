package com.interviewai.auth.service;

import com.interviewai.auth.dto.AuthDtos.*;
import com.interviewai.auth.entity.User;
import com.interviewai.auth.repository.UserRepository;
import com.interviewai.auth.security.JwtTokenProvider;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;

    @Transactional
    public TokenResponse register(RegisterRequest req) {
        String email = req.getEmail().toLowerCase().trim();
        if (userRepository.existsByEmail(email)) {
            throw new IllegalArgumentException("Email already registered: " + email);
        }

        User user = User.builder()
            .email(email)
            .passwordHash(passwordEncoder.encode(req.getPassword()))
            .fullName(req.getFullName().trim())
            .role(User.Role.CANDIDATE)
            .build();
        userRepository.save(user);
        log.info("Registered new user: {}", user.getEmail());
        return issueTokens(user);
    }

    @Transactional(readOnly = true)
    public TokenResponse login(LoginRequest req) {
        String email = req.getEmail().toLowerCase().trim();
        User user = userRepository.findByEmail(email)
            .orElseThrow(() -> new BadCredentialsException("Invalid credentials"));

        if (!passwordEncoder.matches(req.getPassword(), user.getPasswordHash())) {
            throw new BadCredentialsException("Invalid credentials");
        }
        log.info("User logged in: {}", user.getEmail());
        return issueTokens(user);
    }

    private TokenResponse issueTokens(User user) {
        String accessToken  = jwtTokenProvider.generateAccessToken(user.getId(), user.getEmail(), user.getRole().name());
        String refreshToken = jwtTokenProvider.generateRefreshToken(user.getId());
        return new TokenResponse(accessToken, refreshToken, jwtTokenProvider.getExpirationMs());
    }

    @Transactional(readOnly = true)
    public UserResponse getMe(String userId) {
        User user = userRepository.findById(java.util.UUID.fromString(userId))
            .orElseThrow(() -> new IllegalArgumentException("User not found"));
        return toResponse(user);
    }

    public static UserResponse toResponse(User user) {
        return new UserResponse(
            user.getId().toString(),
            user.getEmail(),
            user.getFullName(),
            user.getRole().name(),
            user.getAvatarUrl(),
            user.getCreatedAt() != null ? user.getCreatedAt().toString() : null
        );
    }
}
