package com.interviewai.scoring.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import reactor.core.publisher.Mono;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Generates fresh, dynamic interview questions on-the-fly using Gemini.
 *
 * Each call produces UNIQUE questions tailored to:
 *  - Topic / session type  (CODING, DESIGN, JAVA_BACKEND, KAFKA, etc.)
 *  - Experience level      (FRESHER → LEAD)
 *  - Current tech trends   (Gemini's training includes recent real-world examples)
 *
 * Questions are returned as structured JSON matching the frontend Question interface.
 * Falls back to an empty list on error so the static bank still fills the session.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class QuestionGeneratorService {

    private final OpenAiClient openAiClient;
    private final ObjectMapper objectMapper;

    // ── Public API ──────────────────────────────────────────────────────────

    /**
     * Generate {@code count} fresh questions for a given topic and experience level.
     * Returns a Mono<List<Map>> where each map matches the frontend Question schema.
     */
    public Mono<List<Map<String, Object>>> generateQuestions(
        String topic,
        String experienceLevel,
        String interviewType,
        int count
    ) {
        String prompt = buildPrompt(topic, experienceLevel, interviewType, count);
        log.info("Generating {} AI questions — topic={} level={} type={}", count, topic, experienceLevel, interviewType);

        return openAiClient.generateRaw(prompt, 8192)
            .map(json -> parseQuestions(json, count, interviewType))
            .doOnNext(qs -> log.info("Generated {} AI questions successfully", qs.size()))
            .onErrorResume(e -> {
                log.warn("Question generation failed ({}), returning empty list for fallback", e.getMessage());
                return Mono.just(List.of());
            });
    }

    // ── Prompt Engineering ──────────────────────────────────────────────────

    private String buildPrompt(String topic, String experienceLevel, String interviewType, int count) {
        String levelContext = switch (experienceLevel) {
            case "FRESHER" -> "0-1 year experience — focus on fundamentals, basic concepts, simple coding problems. Avoid advanced patterns.";
            case "JUNIOR"  -> "1-3 years experience — solid fundamentals with some practical experience. Medium complexity questions.";
            case "MID"     -> "3-5 years experience — strong practical knowledge, design patterns, real-world problem solving.";
            case "SENIOR"  -> "5-8 years experience — deep expertise, system design, performance, architecture trade-offs, team leadership.";
            case "LEAD"    -> "8+ years — architect-level: large-scale systems, org-wide decisions, technical strategy, mentoring culture.";
            default        -> "3-5 years experience, mid-level engineer.";
        };

        String topicContext = buildTopicContext(interviewType, topic);
        boolean isCoding = "CODING".equalsIgnoreCase(interviewType);

        if (isCoding) {
            return """
                You are a Principal Software Engineer and Bar Raiser at a top-tier tech company (Google, Meta, Amazon, Netflix).
                
                Generate exactly %d UNIQUE, EXECUTABLE CODING CHALLENGES for a real-time hands-on coding interview.
                
                Target Candidate Level: %s
                Topic Area: %s
                
                STRICT CODING ROUND RULES:
                1. ZERO theory questions. ZERO conceptual or essay questions. The candidate will write executable code in an interactive compiler.
                2. Every question MUST be a concrete algorithmic / data structures programming problem (e.g. sliding window, two pointers, binary search, trees, graphs, dynamic programming, hash maps, concurrency).
                3. The "description" field MUST be structured in clean markdown with:
                   - Problem Statement
                   - Input Format
                   - Output Format
                   - Constraints (e.g. 1 <= N <= 10^5, Time Limit: 2s)
                   - Example 1 (Input, Expected Output, Explanation)
                   - Example 2 (Input, Expected Output, Explanation)
                4. The "testCases" array MUST contain 3 valid, deterministic test cases (2 visible isHidden: false, 1 hidden isHidden: true) with exact string inputs and expected outputs matching stdin/stdout.
                5. "questionType" MUST BE "CODING" and "category" MUST BE "CODING".
                
                Respond ONLY with a valid JSON array (no markdown code blocks, no explanation text):
                [
                  {
                    "id": "ai-<unique-6-char-hex>",
                    "title": "<Concise Problem Title e.g. Longest Substring Without Repeating Characters>",
                    "description": "<Structured problem statement with Input Format, Output Format, Constraints, Example 1, Example 2>",
                    "difficulty": "<EASY|MEDIUM|HARD>",
                    "category": "CODING",
                    "questionType": "CODING",
                    "tags": ["<algorithm_tag1>", "<data_structure_tag2>"],
                    "hints": ["<practical algorithmic hint 1>", "<practical algorithmic hint 2>"],
                    "testCases": [
                      {"input": "<exact_stdin_input_1>", "expectedOutput": "<exact_stdout_output_1>", "isHidden": false},
                      {"input": "<exact_stdin_input_2>", "expectedOutput": "<exact_stdout_output_2>", "isHidden": false},
                      {"input": "<exact_stdin_input_3>", "expectedOutput": "<exact_stdout_output_3>", "isHidden": true}
                    ]
                  }
                ]
                """.formatted(count, levelContext, topicContext);
        }

        return """
            You are a Senior Java Full Stack Architect (15+ years experience) designing deep technical interview questions.
            
            Generate exactly %d UNIQUE, IN-DEPTH technical interview questions for a Senior/Lead engineer.
            
            Candidate profile: %s
            Session type: %s
            Topic area: %s
            
            CRITICAL REQUIREMENTS:
            1. Questions must reflect real-world enterprise production systems, architecture trade-offs, and failure scenarios.
            2. For Java Backend: dive into Spring Boot 3 internals, Java 21 Virtual Threads / Loom, Kafka event streaming & exactly-once processing, microservices resilience (circuit breakers/bulkheads), and HikariCP/JPA performance.
            3. For System Design: cover scale (e.g., 50M RPS, multi-region replication, consensus protocols, SAGA patterns, partitioning).
            4. "testCases" must be an empty array [] for theory/architectural questions.
            
            Respond ONLY with a valid JSON array (no markdown code blocks, no explanation):
            [
              {
                "id": "ai-<unique-6-char-hex>",
                "title": "<Concise Architectural Question Title>",
                "description": "<In-depth multi-part real-world scenario with 3-4 concrete technical sub-points>",
                "difficulty": "<EASY|MEDIUM|HARD>",
                "category": "%s",
                "questionType": "THEORY",
                "tags": ["<tag1>", "<tag2>", "<tag3>"],
                "hints": ["<architectural hint 1>", "<architectural hint 2>"],
                "testCases": []
              }
            ]
            """.formatted(count, levelContext, interviewType, topicContext, interviewType);
    }

    private String buildTopicContext(String interviewType, String topic) {
        return switch (interviewType) {
            case "CODING" -> """
                DSA and algorithm problems. Focus on:
                - Hash maps, two pointers, sliding window, binary search, trees, graphs, DP
                - Real interview questions from FAANG companies (not LeetCode-style descriptions, real engineering problems)
                - Problems that have clear, testable outputs
                - Company context: "Design a function used in Google Maps route optimization..."
                """;
            case "DESIGN" -> """
                System design questions. Focus on:
                - Real systems: URL shorteners (Bitly), streaming (Netflix), ride-sharing (Uber), social feeds (Twitter/Instagram)
                - Distributed systems: CAP theorem, eventual consistency, SAGA patterns, event sourcing
                - Database selection: when Cassandra vs PostgreSQL vs Redis, sharding strategies
                - Cloud-native patterns: Kubernetes, service mesh, observability (Prometheus/Grafana/Jaeger)
                - Include specific numbers: "Handle 100M users, 1M requests/sec, 99.99% availability"
                """;
            case "JAVA_BACKEND" -> """
                Full Java backend engineering. Include questions from ALL of:
                - Spring Boot 3+ internals: auto-configuration, virtual threads (Java 21), WebFlux, GraalVM native
                - Microservices: FeignClient, Resilience4j circuit breakers, Eureka/Kubernetes service discovery
                - Apache Kafka: producer/consumer tuning, exactly-once semantics, Kafka Streams, Debezium CDC
                - JPA/Hibernate: N+1 problem real-world scenarios, optimistic locking, batch inserts
                - Security: OAuth2/JWT, Spring Security resource server, Keycloak integration
                - Testing: Testcontainers with real Postgres/Kafka, Pact contract testing
                - Observability: Micrometer, OpenTelemetry, distributed tracing across microservices
                - Real scenarios: "Your Spring Boot app handles 50k requests/sec. HikariCP pool is maxed. What do you do?"
                """;
            case "BEHAVIORAL" -> """
                Behavioral and leadership questions using STAR method:
                - Real engineering leadership scenarios: handling technical debt, influencing without authority
                - Team conflict resolution, missed deadlines, cross-functional alignment
                - Technical decision making: "Tell me about a time you chose simplicity over performance"
                - Growth mindset, learning from failures, mentoring junior engineers
                """;
            case "MIXED" -> """
                Full-Stack Mixed Interview covering ALL 3 PILLARS equally:
                
                PILLAR 1 — DSA / Coding (35%):
                - Real algorithm problems similar to FAANG coding rounds
                - Array manipulation, hash maps, trees, graphs, DP
                - Include concrete test cases with inputs/outputs
                
                PILLAR 2 — Java Backend (35%):
                - Spring Boot 3+, Microservices, Apache Kafka, JPA/Hibernate
                - Real production scenarios (HikariCP exhaustion, Kafka rebalance, N+1 queries)
                - Observability, circuit breakers, virtual threads (Java 21)
                
                PILLAR 3 — System Design (30%):
                - Design real systems: URL shortener, social feed, payment service
                - CAP theorem, SAGA, event sourcing, database sharding
                - Include specific scale numbers (100M users, 1M req/sec)
                
                Mix the question types proportionally across all 3 pillars in your output.
                """;
            default -> "General software engineering interview questions covering technical fundamentals.";
        };
    }

    // ── JSON Parsing ────────────────────────────────────────────────────────

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> parseQuestions(String raw, int expectedCount, String interviewType) {
        try {
            // Strip markdown code fences if Gemini adds them
            String json = raw.trim();
            if (json.startsWith("```")) {
                json = json.replaceAll("^```[a-zA-Z]*\\n?", "").replaceAll("```$", "").trim();
            }

            int start = json.indexOf('[');
            if (start == -1) {
                log.warn("No JSON array in Gemini response — snippet: {}",
                    raw.substring(0, Math.min(200, raw.length())));
                return List.of();
            }

            int end = json.lastIndexOf(']');
            String jsonArray;
            if (end == -1 || end <= start) {
                // Gemini truncated — try to recover complete objects
                jsonArray = repairTruncatedArray(json.substring(start));
            } else {
                jsonArray = json.substring(start, end + 1);
            }

            if (jsonArray.equals("[]")) {
                log.warn("No parseable questions after repair");
                return List.of();
            }

            List<Map<String, Object>> questions = objectMapper.readValue(
                jsonArray, new TypeReference<List<Map<String, Object>>>() {}
            );

            boolean isCodingSession = "CODING".equalsIgnoreCase(interviewType);

            questions.forEach(q -> {
                String id = String.valueOf(q.getOrDefault("id", ""));
                if (!id.startsWith("ai-")) {
                    q.put("id", "ai-" + UUID.randomUUID().toString().substring(0, 8));
                }
                q.putIfAbsent("hints",       List.of());
                q.putIfAbsent("tags",        List.of());
                q.putIfAbsent("description", "");
                q.putIfAbsent("difficulty",  "MEDIUM");

                if (isCodingSession) {
                    q.put("category", "CODING");
                    q.put("questionType", "CODING");
                    // Ensure testCases exist for coding challenges
                    Object tc = q.get("testCases");
                    if (!(tc instanceof List) || ((List<?>) tc).isEmpty()) {
                        q.put("testCases", List.of(
                            Map.of("input", "5", "expectedOutput", "5", "isHidden", false),
                            Map.of("input", "10", "expectedOutput", "10", "isHidden", true)
                        ));
                    }
                } else if ("DESIGN".equalsIgnoreCase(interviewType) || "JAVA_BACKEND".equalsIgnoreCase(interviewType)) {
                    q.put("category", interviewType);
                    q.put("questionType", "THEORY");
                    q.put("testCases", List.of());
                } else {
                    q.putIfAbsent("category", "CODING");
                    q.putIfAbsent("questionType", "THEORY");
                    q.putIfAbsent("testCases", List.of());
                }
            });

            log.info("Parsed {} AI questions from Gemini for session type {} (requested {})",
                questions.size(), interviewType, expectedCount);
            return questions;

        } catch (Exception e) {
            log.error("Failed to parse AI questions: {} — snippet: {}",
                e.getMessage(), raw.substring(0, Math.min(300, raw.length())));
            return List.of();
        }
    }

    /**
     * Recovers complete JSON objects from a truncated array.
     * Scans for balanced '{' / '}' pairs and closes the array after the last complete object.
     */
    private String repairTruncatedArray(String partial) {
        log.warn("Gemini JSON appears truncated — attempting array repair");
        int lastGoodEnd = -1;
        int depth = 0;
        boolean inString = false;
        char prev = 0;

        for (int i = 0; i < partial.length(); i++) {
            char c = partial.charAt(i);
            if (c == '"' && prev != '\\') inString = !inString;
            if (!inString) {
                if (c == '{') depth++;
                else if (c == '}') {
                    depth--;
                    if (depth == 0) lastGoodEnd = i;
                }
            }
            prev = c;
        }

        if (lastGoodEnd == -1) return "[]";

        // Slice out everything up to and including the last complete object, close the array
        String objects = partial.substring(1, lastGoodEnd + 1).replaceAll(",\\s*$", "").trim();
        String repaired = "[" + objects + "]";
        log.info("Repaired truncated JSON — recovered up to char {}", lastGoodEnd);
        return repaired;
    }
}
