package com.interviewai.auth.security;

import org.junit.jupiter.api.Test;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;

class JwtTokenProviderTest {
    private final JwtTokenProvider provider = new JwtTokenProvider("01234567890123456789012345678901", 60000, 120000);

    @Test void accessTokenRoundTripsClaims() {
        UUID id = UUID.randomUUID(); String token = provider.generateAccessToken(id, "ada@example.com", "CANDIDATE");
        assertTrue(provider.validateToken(token)); assertEquals(id, provider.getUserId(token));
        assertEquals("ada@example.com", provider.parseClaims(token).get("email")); assertEquals("CANDIDATE", provider.parseClaims(token).get("role"));
    }

    @Test void refreshTokenHasRefreshTypeAndInvalidTokenIsRejected() {
        String token = provider.generateRefreshToken(UUID.randomUUID());
        assertTrue(provider.validateToken(token)); assertEquals("refresh", provider.parseClaims(token).get("type"));
        assertFalse(provider.validateToken("not-a-token")); assertEquals(60000, provider.getExpirationMs()); assertEquals(120000, provider.getRefreshExpirationMs());
    }

    @Test void testTokenExpirationValidation() {
        // Create a provider with very short expiration
        JwtTokenProvider shortLivedProvider = new JwtTokenProvider("01234567890123456789012345678901", 1, 120000);
        String token = shortLivedProvider.generateAccessToken(UUID.randomUUID(), "test@example.com", "CANDIDATE");
        
        try {
            Thread.sleep(10);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        
        assertFalse(shortLivedProvider.validateToken(token));
    }

    @Test void testTokenWithInvalidSignature() {
        String validToken = provider.generateAccessToken(UUID.randomUUID(), "ada@example.com", "CANDIDATE");
        String tamperedToken = validToken.substring(0, validToken.length() - 1) + "X";
        
        assertFalse(provider.validateToken(tamperedToken));
    }

    @Test void testExtractUserIdFromToken() {
        UUID expectedId = UUID.randomUUID();
        String token = provider.generateAccessToken(expectedId, "ada@example.com", "CANDIDATE");
        
        UUID extractedId = provider.getUserId(token);
        
        assertEquals(expectedId, extractedId);
    }

    @Test void testExtractRolesFromToken() {
        UUID userId = UUID.randomUUID();
        String token = provider.generateAccessToken(userId, "ada@example.com", "INTERVIEWER");
        
        var claims = provider.parseClaims(token);
        assertEquals("INTERVIEWER", claims.get("role"));
    }

    @Test void testAccessTokenExpiresBeforeRefreshToken() {
        assertEquals(60000, provider.getExpirationMs());
        assertEquals(120000, provider.getRefreshExpirationMs());
        assertTrue(provider.getExpirationMs() < provider.getRefreshExpirationMs());
    }

    @Test void testTokenGenerationIncludesAllRequiredClaims() {
        UUID userId = UUID.randomUUID();
        String email = "ada@example.com";
        String role = "CANDIDATE";
        String token = provider.generateAccessToken(userId, email, role);
        
        var claims = provider.parseClaims(token);
        
        assertNotNull(claims.get("sub")); // subject (user ID)
        assertNotNull(claims.get("iat")); // issued at
        assertNotNull(claims.get("exp")); // expiration
        assertEquals(role, claims.get("role"));
        assertEquals(email, claims.get("email"));
    }
}
