package com.interviewai.auth.config;

import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;

/**
 * Validates mandatory environment variables at startup.
 * Causes a fast, descriptive failure before any traffic is served
 * rather than a cryptic NPE or weak-key exception at runtime.
 */
@Configuration
public class StartupSecurityValidator {

    @Value("${jwt.secret}")
    private String jwtSecret;

    @PostConstruct
    public void validate() {
        if (jwtSecret == null || jwtSecret.isBlank()) {
            throw new IllegalStateException(
                "[SECURITY] JWT_SECRET environment variable is not set. " +
                "Set a cryptographically random value of at least 32 characters. " +
                "Example: export JWT_SECRET=$(openssl rand -hex 32)"
            );
        }
        if (jwtSecret.length() < 32) {
            throw new IllegalStateException(
                "[SECURITY] JWT_SECRET is too short (" + jwtSecret.length() + " chars). " +
                "Minimum 32 characters required for HMAC-SHA256 security."
            );
        }
    }
}
