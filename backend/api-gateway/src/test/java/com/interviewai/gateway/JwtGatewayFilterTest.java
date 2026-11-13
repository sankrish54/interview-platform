package com.interviewai.gateway;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.data.redis.core.ReactiveStringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;
import org.springframework.mock.web.server.MockServerWebExchange;
import reactor.core.publisher.Mono;
import reactor.test.StepVerifier;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class JwtGatewayFilterTest {

    private static final String SECRET = "interview-ai-super-secret-jwt-key-change-in-prod-256bit";
    private SecretKey secretKey;
    private ReactiveStringRedisTemplate redisTemplate;
    private JwtGatewayFilter filter;
    private GatewayFilterChain chain;

    @BeforeEach
    void setUp() {
        secretKey = Keys.hmacShaKeyFor(SECRET.getBytes(StandardCharsets.UTF_8));
        redisTemplate = mock(ReactiveStringRedisTemplate.class);
        filter = new JwtGatewayFilter(SECRET, redisTemplate);
        chain = mock(GatewayFilterChain.class);
        when(chain.filter(any())).thenReturn(Mono.empty());
    }

    private String createToken(String userId, String role, String jti, long ttlMs) {
        return Jwts.builder()
            .id(jti)
            .subject(userId)
            .claim("role", role)
            .issuedAt(new Date())
            .expiration(new Date(System.currentTimeMillis() + ttlMs))
            .signWith(secretKey)
            .compact();
    }

    @Test
    void publicPathPassesWithoutTokenAndAddsSecurityHeaders() {
        MockServerHttpRequest request = MockServerHttpRequest.get("/api/auth/login")
            .header("X-User-Id", "spoofed-user")
            .build();
        MockServerWebExchange exchange = MockServerWebExchange.from(request);

        StepVerifier.create(filter.filter(exchange, chain))
            .verifyComplete();

        verify(chain).filter(any());
        assertEquals("DENY", exchange.getResponse().getHeaders().getFirst("X-Frame-Options"));
        assertEquals("nosniff", exchange.getResponse().getHeaders().getFirst("X-Content-Type-Options"));
    }

    @Test
    void protectedPathWithoutTokenReturns401() {
        MockServerHttpRequest request = MockServerHttpRequest.get("/api/interviews").build();
        MockServerWebExchange exchange = MockServerWebExchange.from(request);

        StepVerifier.create(filter.filter(exchange, chain))
            .verifyComplete();

        assertEquals(HttpStatus.UNAUTHORIZED, exchange.getResponse().getStatusCode());
        verify(chain, never()).filter(any());
    }

    @Test
    void protectedPathWithInvalidTokenReturns401() {
        MockServerHttpRequest request = MockServerHttpRequest.get("/api/interviews")
            .header("Authorization", "Bearer invalid-garbage-token")
            .build();
        MockServerWebExchange exchange = MockServerWebExchange.from(request);

        StepVerifier.create(filter.filter(exchange, chain))
            .verifyComplete();

        assertEquals(HttpStatus.UNAUTHORIZED, exchange.getResponse().getStatusCode());
        verify(chain, never()).filter(any());
    }

    @Test
    void protectedPathWithValidTokenPassesAndInjectsIdentityHeaders() {
        String userId = UUID.randomUUID().toString();
        String jti = UUID.randomUUID().toString();
        String token = createToken(userId, "CANDIDATE", jti, 3600_000);

        when(redisTemplate.hasKey("jwt:blacklist:" + jti)).thenReturn(Mono.just(false));

        MockServerHttpRequest request = MockServerHttpRequest.get("/api/interviews")
            .header("Authorization", "Bearer " + token)
            .build();
        MockServerWebExchange exchange = MockServerWebExchange.from(request);

        StepVerifier.create(filter.filter(exchange, chain))
            .verifyComplete();

        verify(chain).filter(argThat(mutatedExchange -> {
            var headers = mutatedExchange.getRequest().getHeaders();
            return userId.equals(headers.getFirst("X-User-Id")) &&
                   "CANDIDATE".equals(headers.getFirst("X-User-Role"));
        }));
    }

    @Test
    void protectedPathWithRevokedTokenInRedisReturns401() {
        String userId = UUID.randomUUID().toString();
        String jti = UUID.randomUUID().toString();
        String token = createToken(userId, "CANDIDATE", jti, 3600_000);

        when(redisTemplate.hasKey("jwt:blacklist:" + jti)).thenReturn(Mono.just(true));

        MockServerHttpRequest request = MockServerHttpRequest.get("/api/interviews")
            .header("Authorization", "Bearer " + token)
            .build();
        MockServerWebExchange exchange = MockServerWebExchange.from(request);

        StepVerifier.create(filter.filter(exchange, chain))
            .verifyComplete();

        assertEquals(HttpStatus.UNAUTHORIZED, exchange.getResponse().getStatusCode());
        verify(chain, never()).filter(any());
    }
}
