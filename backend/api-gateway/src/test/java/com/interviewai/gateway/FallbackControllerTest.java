package com.interviewai.gateway;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import static org.junit.jupiter.api.Assertions.*;

class FallbackControllerTest {
    private final FallbackController controller = new FallbackController();
    @Test void authFallbackReturnsUnavailablePayload() { var response = controller.authFallback(); assertEquals(HttpStatus.SERVICE_UNAVAILABLE, response.getStatusCode()); assertEquals(false, response.getBody().get("success")); assertEquals("auth-service", response.getBody().get("service")); assertNotNull(response.getBody().get("timestamp")); }
    @Test void genericFallbackIdentifiesService() { var response = controller.serviceFallback(); assertEquals("service", response.getBody().get("service")); assertTrue(response.getBody().get("message").toString().contains("temporarily unavailable")); }
}
