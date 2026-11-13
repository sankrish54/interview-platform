package com.interviewai.gateway;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.data.redis.core.ReactiveStringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.http.server.reactive.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Set;

/**
 * Global JWT validation filter at the API Gateway level.
 *
 * <p>Every request passes through this filter BEFORE being forwarded to a
 * microservice. Public endpoints are whitelisted; everything else requires
 * a valid {@code Authorization: Bearer <jwt>} header.
 *
 * <p>On success the filter adds two downstream headers so microservices can
 * trust caller identity without re-parsing the JWT:
 * <ul>
 *   <li>{@code X-User-Id}  — UUID of the authenticated user</li>
 *   <li>{@code X-User-Role} — role string (CANDIDATE / ADMIN / INTERVIEWER)</li>
 * </ul>
 *
 * <p>Security headers (HSTS, X-Frame-Options, etc.) are added to every response.
 */
@Slf4j
@Component
public class JwtGatewayFilter implements GlobalFilter, Ordered {

    private final SecretKey secretKey;
    private final ReactiveStringRedisTemplate redisTemplate;

    // Paths that are always accessible without a token
    private static final Set<String> PUBLIC_PATHS = Set.of(
        "/api/auth/login",
        "/api/auth/register",
        "/api/auth/refresh",
        "/api/auth/logout",       // also allowed unauthenticated (no-op if token invalid)
        "/actuator/health",
        "/fallback/auth",
        "/fallback/service"
    );

    // Path prefixes that are always accessible (WebSocket upgrade)
    private static final List<String> PUBLIC_PREFIXES = List.of(
        "/ws"                     // WebSocket — JWT validated via query param in session-service
    );

    public JwtGatewayFilter(
        @Value("${jwt.secret}") String secret,
        @Autowired(required = false) ReactiveStringRedisTemplate redisTemplate
    ) {
        this.secretKey = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.redisTemplate = redisTemplate;
    }

    @Override
    public int getOrder() {
        return -100; // Run before all other filters
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        ServerHttpRequest request  = exchange.getRequest();
        ServerHttpResponse response = exchange.getResponse();
        String path = request.getURI().getPath();

        // Always add security headers to every response
        addSecurityHeaders(response);

        // Allow public paths through without a token (strip any untrusted spoofed identity headers)
        if (isPublicPath(path)) {
            ServerHttpRequest sanitized = request.mutate()
                .headers(h -> {
                    h.remove("X-User-Id");
                    h.remove("X-User-Role");
                })
                .build();
            return chain.filter(exchange.mutate().request(sanitized).build());
        }

        // Require Bearer token for all other paths
        String header = request.getHeaders().getFirst("Authorization");
        if (!StringUtils.hasText(header) || !header.startsWith("Bearer ")) {
            log.warn("[Gateway] Missing Bearer token for path: {}", path);
            return unauthorized(response, "Missing or malformed Authorization header");
        }

        String token = header.substring(7);
        Claims claims;
        try {
            claims = Jwts.parser()
                .verifyWith(secretKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();
        } catch (JwtException | IllegalArgumentException e) {
            log.warn("[Gateway] JWT validation failed for path {}: {}", path, e.getMessage());
            return unauthorized(response, "Invalid or expired token — please log in again");
        }

        String userId = claims.getSubject();
        String parsedRole = claims.get("role", String.class);
        final String role = parsedRole != null ? parsedRole : "CANDIDATE";
        String jti = claims.getId();

        Mono<Boolean> isRevokedMono = (redisTemplate != null && StringUtils.hasText(jti))
            ? redisTemplate.hasKey("jwt:blacklist:" + jti).onErrorReturn(false)
            : Mono.just(false);

        return isRevokedMono.flatMap(isRevoked -> {
            if (Boolean.TRUE.equals(isRevoked)) {
                log.warn("[Gateway] Revoked token attempted for path {}: jti={}", path, jti);
                return unauthorized(response, "Token has been revoked — please log in again");
            }

            log.debug("[Gateway] Authenticated user={} role={} path={}", userId, role, path);

            // Forward user identity to downstream services via trusted headers
            ServerHttpRequest mutated = request.mutate()
                .header("X-User-Id",   userId)
                .header("X-User-Role", role)
                .build();

            return chain.filter(exchange.mutate().request(mutated).build());
        });
    }

    // ── Helpers ──────────────────────────────────────────────────────────────

    private boolean isPublicPath(String path) {
        if (PUBLIC_PATHS.contains(path)) return true;
        return PUBLIC_PREFIXES.stream().anyMatch(path::startsWith);
    }

    private Mono<Void> unauthorized(ServerHttpResponse response, String message) {
        response.setStatusCode(HttpStatus.UNAUTHORIZED);
        response.getHeaders().setContentType(MediaType.APPLICATION_JSON);
        String body = String.format(
            "{\"error\":\"Unauthorized\",\"message\":\"%s\",\"status\":401}", message);
        var buffer = response.bufferFactory().wrap(body.getBytes(StandardCharsets.UTF_8));
        return response.writeWith(Mono.just(buffer));
    }

    private void addSecurityHeaders(ServerHttpResponse response) {
        var headers = response.getHeaders();
        // Prevent clickjacking
        headers.set("X-Frame-Options", "DENY");
        // Prevent MIME-type sniffing
        headers.set("X-Content-Type-Options", "nosniff");
        // XSS protection (legacy browsers)
        headers.set("X-XSS-Protection", "1; mode=block");
        // Referrer policy
        headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
        // Basic Content Security Policy
        headers.set("Content-Security-Policy",
            "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'");
        // HSTS — only useful over HTTPS but safe to add
        headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    }
}
