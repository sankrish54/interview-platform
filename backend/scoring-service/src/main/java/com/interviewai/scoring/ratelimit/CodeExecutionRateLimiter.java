package com.interviewai.scoring.ratelimit;

import jakarta.servlet.http.HttpServletRequest;
import lombok.extern.slf4j.Slf4j;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

/**
 * In-process token-bucket rate limiter for code execution endpoints.
 *
 * Policy: 10 executions per minute per IP address (or JWT subject when available).
 * Uses a sliding window reset strategy — simple and effective for single-instance deployments.
 *
 * For multi-instance deployments: replace the ConcurrentHashMap with a
 * Redis-backed implementation using Bucket4j + RedisTemplate.
 */
@Slf4j
@Aspect
@Component
public class CodeExecutionRateLimiter {

    private static final int    MAX_REQUESTS_PER_WINDOW = 10;
    private static final long   WINDOW_MS               = 60_000L; // 1 minute

    /** Key: clientId (IP or userId), Value: [requestCount, windowStartMs] */
    private final Map<String, long[]> buckets = new ConcurrentHashMap<>();

    @Around("@annotation(RateLimited)")
    public Object enforce(ProceedingJoinPoint pjp) throws Throwable {
        String clientId = resolveClientId();
        long   now      = System.currentTimeMillis();

        long[] bucket = buckets.compute(clientId, (k, existing) -> {
            if (existing == null || now - existing[1] > WINDOW_MS) {
                // New window
                return new long[]{1L, now};
            }
            existing[0]++;
            return existing;
        });

        long requestsInWindow = bucket[0];
        if (requestsInWindow > MAX_REQUESTS_PER_WINDOW) {
            long resetAfterMs = WINDOW_MS - (now - bucket[1]);
            log.warn("Rate limit exceeded for client={} requests={}", clientId, requestsInWindow);
            throw new ResponseStatusException(
                HttpStatus.TOO_MANY_REQUESTS,
                "Code execution rate limit exceeded. Max " + MAX_REQUESTS_PER_WINDOW +
                " executions per minute. Retry after " + (resetAfterMs / 1000) + "s."
            );
        }

        return pjp.proceed();
    }

    private String resolveClientId() {
        try {
            var attrs = (ServletRequestAttributes) RequestContextHolder.getRequestAttributes();
            if (attrs == null) return "unknown";
            HttpServletRequest req = attrs.getRequest();

            // Prefer the authenticated user's subject (from JWT filter attribute)
            String userId = (String) req.getAttribute("userId");
            if (userId != null && !userId.isBlank()) return "user:" + userId;

            // Fallback: X-Forwarded-For or remote IP
            String xff = req.getHeader("X-Forwarded-For");
            return "ip:" + (xff != null ? xff.split(",")[0].trim() : req.getRemoteAddr());
        } catch (Exception e) {
            return "unknown";
        }
    }
}
