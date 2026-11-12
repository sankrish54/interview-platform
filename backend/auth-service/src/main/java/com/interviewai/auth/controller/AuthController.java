package com.interviewai.auth.controller;

import com.interviewai.auth.dto.AuthDtos.*;
import com.interviewai.auth.security.JwtTokenProvider;
import com.interviewai.auth.service.AuthService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final JwtTokenProvider jwtTokenProvider;

    @PostMapping("/register")
    public ResponseEntity<ApiResponse<TokenResponse>> register(@Valid @RequestBody RegisterRequest req) {
        if (req == null) {
            throw new IllegalArgumentException("Request body cannot be null");
        }
        TokenResponse tokens = authService.register(req);
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.ok("Registered successfully", tokens));
    }

    @PostMapping("/login")
    public ResponseEntity<ApiResponse<TokenResponse>> login(@Valid @RequestBody LoginRequest req) {
        TokenResponse tokens = authService.login(req);
        return ResponseEntity.ok(ApiResponse.ok("Login successful", tokens));
    }

    @GetMapping("/me")
    public ResponseEntity<ApiResponse<UserResponse>> getMe(@AuthenticationPrincipal String userId) {
        return ResponseEntity.ok(ApiResponse.ok(authService.getMe(userId)));
    }

    /** H-3: Logout — blacklists the current access token so it cannot be reused. */
    @PostMapping("/logout")
    public ResponseEntity<ApiResponse<Void>> logout(
        @RequestHeader(value = "Authorization", required = false) String authHeader
    ) {
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            String token = authHeader.substring(7);
            authService.logout(token);
        }
        return ResponseEntity.ok(ApiResponse.ok("Logged out successfully", null));
    }

    @PostMapping("/refresh")
    public ResponseEntity<ApiResponse<TokenResponse>> refresh(@Valid @RequestBody RefreshRequest req) {
        // Validate refresh token signature & expiry
        if (!jwtTokenProvider.validateToken(req.getRefreshToken())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(ApiResponse.error("Invalid or expired refresh token"));
        }
        var claims = jwtTokenProvider.parseClaims(req.getRefreshToken());
        if (!"refresh".equals(claims.get("type", String.class))) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(ApiResponse.error("Invalid token type: refresh token required"));
        }
        String userId = claims.getSubject();
        UserResponse user = authService.getMe(userId);
        // Re-issue tokens
        TokenResponse tokens = new TokenResponse(
            jwtTokenProvider.generateAccessToken(
                java.util.UUID.fromString(user.id()),
                user.email(),
                user.role()
            ),
            req.getRefreshToken(),  // reuse refresh token until near-expiry
            jwtTokenProvider.getExpirationMs()
        );
        return ResponseEntity.ok(ApiResponse.ok("Token refreshed", tokens));
    }
}

