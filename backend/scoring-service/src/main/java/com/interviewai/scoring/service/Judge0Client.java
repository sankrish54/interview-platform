package com.interviewai.scoring.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

import java.util.Base64;
import java.util.Map;

/**
 * Submits code to Judge0 (self-hosted) and returns execution results.
 * Language IDs: Java=62, Python=71, JavaScript=63, C++=54, Go=60
 */
@Slf4j
@Service
public class Judge0Client {

    private static final Map<String, Integer> LANG_IDS = Map.of(
        "java",       62,
        "python",     71,
        "javascript", 63,
        "cpp",        54,
        "go",         60
    );

    private final WebClient webClient;

    public Judge0Client(
        @Value("${judge0.base-url:http://localhost:2358}") String baseUrl,
        @Value("${judge0.auth-token:}") String authToken
    ) {
        WebClient.Builder builder = WebClient.builder()
            .baseUrl(baseUrl)
            .defaultHeader(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE);

        if (!authToken.isBlank()) {
            builder.defaultHeader("X-Auth-Token", authToken);
        }
        this.webClient = builder.build();
    }

    /**
     * Submit code and wait for result (synchronous batch submission).
     */
    public Mono<ExecutionResult> executeCode(String sourceCode, String language, String stdin) {
        int langId = LANG_IDS.getOrDefault(language.toLowerCase(), 62);

        Map<String, Object> submission = Map.of(
            "source_code", Base64.getEncoder().encodeToString(sourceCode.getBytes()),
            "language_id", langId,
            "stdin",        Base64.getEncoder().encodeToString(stdin != null ? stdin.getBytes() : new byte[0]),
            "encode_base64_fields", true,
            "wait", true    // wait=true: synchronous submission (no polling needed)
        );

        return webClient.post()
            .uri("/submissions?wait=true&base64_encoded=true")
            .bodyValue(submission)
            .retrieve()
            .bodyToMono(Map.class)
            .map(this::mapResult)
            .doOnError(e -> log.error("Judge0 error: {}", e.getMessage()));
    }

    @SuppressWarnings("unchecked")
    private ExecutionResult mapResult(Map<String, Object> raw) {
        Map<String, Object> status = (Map<String, Object>) raw.getOrDefault("status", Map.of());
        int statusId = (int) status.getOrDefault("id", 0);
        String statusDesc = (String) status.getOrDefault("description", "Unknown");

        String stdout  = decodeB64((String) raw.get("stdout"));
        String stderr  = decodeB64((String) raw.get("stderr"));
        String time    = (String) raw.getOrDefault("time", "0");
        String memory  = String.valueOf(raw.getOrDefault("memory", "0"));

        return new ExecutionResult(statusId, statusDesc, stdout, stderr, time, memory);
    }

    private String decodeB64(String encoded) {
        if (encoded == null || encoded.isBlank()) return "";
        return new String(Base64.getDecoder().decode(encoded));
    }

    public record ExecutionResult(
        int statusId,
        String status,
        String stdout,
        String stderr,
        String time,
        String memoryKb
    ) {
        public boolean isAccepted()    { return statusId == 3; }
        public boolean isRuntimeError(){ return statusId >= 6 && statusId <= 12; }
        public boolean isCompileError(){ return statusId == 6; }
    }
}
