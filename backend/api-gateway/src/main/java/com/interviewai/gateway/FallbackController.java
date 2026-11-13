package com.interviewai.gateway;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.Map;

/**
 * Circuit breaker fallback responses.
 * Returned when a downstream service is unavailable or circuit is open.
 */
@RestController
@RequestMapping("/fallback")
public class FallbackController {

    @RequestMapping("/auth")
    public ResponseEntity<Map<String, Object>> authFallback() {
        return fallback("auth-service", "Authentication service is temporarily unavailable. Please try again shortly.");
    }

    @RequestMapping("/service")
    public ResponseEntity<Map<String, Object>> serviceFallback() {
        return fallback("service", "A backend service is temporarily unavailable. Please try again shortly.");
    }

    private ResponseEntity<Map<String, Object>> fallback(String service, String message) {
        return ResponseEntity
            .status(HttpStatus.SERVICE_UNAVAILABLE)
            .body(Map.of(
                "success",   false,
                "message",   message,
                "service",   service,
                "timestamp", Instant.now().toString()
            ));
    }
}
