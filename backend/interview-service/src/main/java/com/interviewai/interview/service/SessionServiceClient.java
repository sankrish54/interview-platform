package com.interviewai.interview.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

/**
 * HTTP client for communicating with session-service.
 * Uses Spring 6 RestClient (synchronous, suitable for servlet-based interview-service).
 */
@Slf4j
@Component
public class SessionServiceClient {

    private final RestClient restClient;

    public SessionServiceClient(
        @Value("${session.service.url:http://session-service:8083}") String sessionServiceUrl
    ) {
        this.restClient = RestClient.builder()
            .baseUrl(sessionServiceUrl)
            .defaultHeader("Content-Type", MediaType.APPLICATION_JSON_VALUE)
            .build();
    }

    /**
     * Creates a new session via session-service.
     * POST /sessions/interviews/{interviewId}/start?timeLimitMin={mins}
     *
     * @return the session object from session-service, or null on failure
     */
    public SessionDto createSession(UUID interviewId, UUID candidateId,
                                    int timeLimitMin, String bearerToken) {
        try {
            return restClient.post()
                .uri("/sessions/interviews/{id}/start?timeLimitMin={limit}",
                    interviewId, timeLimitMin)
                .header("Authorization", "Bearer " + bearerToken)
                .retrieve()
                .body(SessionDto.class);
        } catch (RestClientException e) {
            log.error("session-service call failed for interview {}: {}", interviewId, e.getMessage());
            return null;
        }
    }

    /** Minimal projection of session-service Session entity */
    public record SessionDto(
        UUID id,
        UUID interviewId,
        UUID candidateId,
        String jitsiRoom,
        String status,
        Instant startedAt
    ) {}
}
