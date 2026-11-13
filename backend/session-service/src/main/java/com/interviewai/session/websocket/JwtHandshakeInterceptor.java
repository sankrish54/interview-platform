package com.interviewai.session.websocket;

import com.interviewai.session.security.JwtTokenProvider;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.http.server.ServletServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.server.HandshakeInterceptor;

import java.util.Map;

/**
 * H-4: JWT authentication at the WebSocket handshake level.
 *
 * Rejects the upgrade request with HTTP 401 if the connection does not carry
 * a valid JWT. The token is accepted from two locations (in priority order):
 *
 *   1. Query parameter: ws://host/ws?token=<JWT>   (STOMP/SockJS clients)
 *   2. Authorization header: Bearer <JWT>           (raw WebSocket clients)
 *
 * On success, the authenticated userId is stored in WebSocket session attributes
 * so downstream handlers (SessionWebSocketHandler) can read it without
 * re-parsing the token.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class JwtHandshakeInterceptor implements HandshakeInterceptor {

    private final JwtTokenProvider jwtTokenProvider;
    private final org.springframework.data.redis.core.StringRedisTemplate redisTemplate;

    @Override
    public boolean beforeHandshake(
        ServerHttpRequest  request,
        ServerHttpResponse response,
        WebSocketHandler   wsHandler,
        Map<String, Object> attributes
    ) throws Exception {

        String token = extractToken(request);

        if (token == null || token.isBlank()) {
            log.warn("WebSocket handshake rejected — no JWT provided from {}", request.getRemoteAddress());
            response.setStatusCode(org.springframework.http.HttpStatus.UNAUTHORIZED);
            return false;
        }

        if (!jwtTokenProvider.validateToken(token)) {
            log.warn("WebSocket handshake rejected — invalid/expired JWT from {}", request.getRemoteAddress());
            response.setStatusCode(org.springframework.http.HttpStatus.UNAUTHORIZED);
            return false;
        }

        try {
            String jti = jwtTokenProvider.parseClaims(token).getId();
            if (jti != null && Boolean.TRUE.equals(redisTemplate.hasKey("jwt:blacklist:" + jti))) {
                log.warn("WebSocket handshake rejected — revoked JWT (jti={}) from {}", jti, request.getRemoteAddress());
                response.setStatusCode(org.springframework.http.HttpStatus.UNAUTHORIZED);
                return false;
            }
        } catch (Exception ignored) {}

        // Store authenticated userId in WS session attributes for downstream use
        String userId = jwtTokenProvider.getUserId(token).toString();
        attributes.put("userId", userId);
        log.debug("WebSocket handshake authenticated: userId={}", userId);
        return true;
    }

    @Override
    public void afterHandshake(
        ServerHttpRequest request,
        ServerHttpResponse response,
        WebSocketHandler wsHandler,
        Exception exception
    ) {
        // No post-handshake action needed
    }

    private String extractToken(ServerHttpRequest request) {
        // 1. Try query parameter: ?token=...  (SockJS clients)
        if (request instanceof ServletServerHttpRequest servletReq) {
            String tokenParam = servletReq.getServletRequest().getParameter("token");
            if (tokenParam != null && !tokenParam.isBlank()) {
                return tokenParam;
            }
        }
        // 2. Try Authorization: Bearer ... header
        String authHeader = request.getHeaders().getFirst("Authorization");
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            return authHeader.substring(7);
        }
        return null;
    }
}
