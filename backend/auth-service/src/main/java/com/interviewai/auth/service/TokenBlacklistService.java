package com.interviewai.auth.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;

/**
 * H-3: JWT Token Blacklist Service
 *
 * Stores revoked JWT IDs (jti claims) in Redis with a TTL equal to the
 * token's remaining lifetime. This ensures that:
 *   1. Logged-out tokens are rejected even if not yet expired.
 *   2. Redis entries are automatically cleaned up when they would have expired anyway.
 *
 * Key format: "jwt:blacklist:{jti}"
 *
 * For services that validate tokens (interview, session, scoring, reporting),
 * they should also check this blacklist. The simplest approach is to call
 * GET /auth/validate which already checks the blacklist centrally.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class TokenBlacklistService {

    private static final String BLACKLIST_PREFIX = "jwt:blacklist:";

    private final StringRedisTemplate redisTemplate;

    /**
     * Revokes a token by storing its JTI in Redis.
     *
     * @param jti         The JWT ID claim (unique per token).
     * @param ttlSeconds  Remaining validity in seconds. Redis auto-expires this entry.
     */
    public void revoke(String jti, long ttlSeconds) {
        if (jti == null || jti.isBlank()) {
            log.warn("Attempted to revoke token with blank JTI — skipping");
            return;
        }
        String key = BLACKLIST_PREFIX + jti;
        redisTemplate.opsForValue().set(key, "1", Duration.ofSeconds(ttlSeconds));
        log.info("Token revoked: jti={} ttl={}s", jti, ttlSeconds);
    }

    /**
     * Returns true if the token has been revoked (is on the blacklist).
     */
    public boolean isRevoked(String jti) {
        if (jti == null || jti.isBlank()) return false;
        Boolean exists = redisTemplate.hasKey(BLACKLIST_PREFIX + jti);
        return Boolean.TRUE.equals(exists);
    }
}
