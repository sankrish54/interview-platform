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
            .map(json -> {
                List<Map<String, Object>> parsed = parseQuestions(json, count, interviewType);
                if (parsed.isEmpty()) {
                    log.info("AI returned empty parseable list — generating calibrated fallback challenges for {}", interviewType);
                    return buildFallbackQuestions(experienceLevel, interviewType, count);
                }
                return parsed;
            })
            .doOnNext(qs -> log.info("Generated {} AI questions successfully", qs.size()))
            .onErrorResume(e -> {
                log.warn("Question generation failed ({}), generating calibrated fallback challenges for {}", e.getMessage(), interviewType);
                return Mono.just(buildFallbackQuestions(experienceLevel, interviewType, count));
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

    /**
     * Fallback question factory that generates real, senior-level challenges
     * when external AI APIs are rate-limited, leaked, or unreachable.
     * Guarantees 100% CODING problems with valid test cases for CODING sessions.
     */
    private List<Map<String, Object>> buildFallbackQuestions(String experienceLevel, String interviewType, int count) {
        if ("CODING".equalsIgnoreCase(interviewType)) {
            List<Map<String, Object>> bank = List.of(
                Map.of(
                    "id", "ai-c-" + UUID.randomUUID().toString().substring(0, 6),
                    "title", "Longest Substring Without Repeating Characters",
                    "description", """
                        **Problem Statement**
                        Given a string `s`, find the length of the longest substring without repeating characters.
                        
                        **Input Format**
                        A single string `s` from stdin.
                        
                        **Output Format**
                        An integer representing the length of the longest non-repeating substring.
                        
                        **Constraints**
                        - `0 <= s.length <= 5 * 10^4`
                        - `s` consists of English letters, digits, symbols, and spaces.
                        
                        **Example 1**
                        Input: `abcabcbb`
                        Output: `3`
                        Explanation: The answer is "abc", with length 3.
                        
                        **Example 2**
                        Input: `bbbbb`
                        Output: `1`
                        Explanation: The answer is "b", with length 1.
                        """,
                    "difficulty", "MEDIUM",
                    "category", "CODING",
                    "questionType", "CODING",
                    "tags", List.of("hash-table", "two-pointers", "sliding-window"),
                    "hints", List.of("Use a sliding window with a HashSet or HashMap to track characters in the current window.", "When a duplicate character is encountered, advance the left pointer past its previous index."),
                    "testCases", List.of(
                        Map.of("input", "abcabcbb", "expectedOutput", "3", "isHidden", false),
                        Map.of("input", "bbbbb", "expectedOutput", "1", "isHidden", false),
                        Map.of("input", "pwwkew", "expectedOutput", "3", "isHidden", true)
                    )
                ),
                Map.of(
                    "id", "ai-c-" + UUID.randomUUID().toString().substring(0, 6),
                    "title", "Trapping Rain Water",
                    "description", """
                        **Problem Statement**
                        Given `n` non-negative integers representing an elevation map where the width of each bar is `1`, compute how much water it can trap after raining.
                        
                        **Input Format**
                        Space-separated integers on a single line representing the bar heights.
                        
                        **Output Format**
                        A single integer representing the total trapped water volume.
                        
                        **Constraints**
                        - `n == height.length`
                        - `1 <= n <= 2 * 10^4`
                        - `0 <= height[i] <= 10^5`
                        
                        **Example 1**
                        Input: `0 1 0 2 1 0 1 3 2 1 2 1`
                        Output: `6`
                        
                        **Example 2**
                        Input: `4 2 0 3 2 5`
                        Output: `9`
                        """,
                    "difficulty", "HARD",
                    "category", "CODING",
                    "questionType", "CODING",
                    "tags", List.of("two-pointers", "dynamic-programming", "monotonic-stack"),
                    "hints", List.of("Water trapped above an index depends on min(maxLeft, maxRight) - height[i].", "A two-pointer approach from both ends can solve this in O(N) time and O(1) space."),
                    "testCases", List.of(
                        Map.of("input", "0 1 0 2 1 0 1 3 2 1 2 1", "expectedOutput", "6", "isHidden", false),
                        Map.of("input", "4 2 0 3 2 5", "expectedOutput", "9", "isHidden", false),
                        Map.of("input", "3 0 2 0 4", "expectedOutput", "7", "isHidden", true)
                    )
                ),
                Map.of(
                    "id", "ai-c-" + UUID.randomUUID().toString().substring(0, 6),
                    "title", "Subarray Sum Equals K",
                    "description", """
                        **Problem Statement**
                        Given an array of integers `nums` and an integer `k`, return the total number of subarrays whose sum equals `k`.
                        
                        **Input Format**
                        Line 1: Space-separated integers representing `nums`.
                        Line 2: The integer `k`.
                        
                        **Output Format**
                        An integer representing the count of continuous subarrays with sum `k`.
                        
                        **Example 1**
                        Input:
                        1 1 1
                        2
                        Output: 2
                        
                        **Example 2**
                        Input:
                        1 2 3
                        3
                        Output: 2
                        """,
                    "difficulty", "MEDIUM",
                    "category", "CODING",
                    "questionType", "CODING",
                    "tags", List.of("prefix-sum", "hash-map"),
                    "hints", List.of("Notice that sum(i, j) = prefixSum[j] - prefixSum[i-1].", "Store the frequency of prefix sums in a HashMap for O(N) lookups."),
                    "testCases", List.of(
                        Map.of("input", "1 1 1\n2", "expectedOutput", "2", "isHidden", false),
                        Map.of("input", "1 2 3\n3", "expectedOutput", "2", "isHidden", false),
                        Map.of("input", "1 -1 0\n0", "expectedOutput", "3", "isHidden", true)
                    )
                )
            );
            return bank.subList(0, Math.min(count, bank.size()));
        }

        // Java Backend / Enterprise Architecture fallback
        if ("JAVA_BACKEND".equalsIgnoreCase(interviewType)) {
            List<Map<String, Object>> bank = List.of(
                Map.of(
                    "id", "ai-j-" + UUID.randomUUID().toString().substring(0, 6),
                    "title", "Spring Boot 3 Virtual Threads & HikariCP Connection Pool Exhaustion",
                    "description", """
                        In a high-throughput payment microservice running Spring Boot 3 on Java 21 with virtual threads (Project Loom enabled via `spring.threads.virtual.enabled=true`), the service experiences connection timeout exceptions from HikariCP under 35,000 RPS.
                        
                        1. Explain the interaction between lightweight virtual threads and JDBC connection pool limits.
                        2. How does thread pinning occur with `synchronized` blocks in older third-party JDBC drivers, and what diagnostics detect it?
                        3. What architectural adjustments (pool sizing formulas, reactive R2DBC vs Hikari, work-stealing executors) would you implement?
                        """,
                    "difficulty", "SENIOR",
                    "category", "JAVA_BACKEND",
                    "questionType", "THEORY",
                    "tags", List.of("spring-boot-3", "virtual-threads", "hikaricp", "concurrency"),
                    "hints", List.of("Virtual threads make thread creation nearly free, but database connections remain scarce physical resources.", "Look into -Djdk.tracePinnedThreads=full and Little's Law for pool sizing."),
                    "testCases", List.of()
                ),
                Map.of(
                    "id", "ai-j-" + UUID.randomUUID().toString().substring(0, 6),
                    "title", "Kafka Exactly-Once Semantics & Rebalance Storms in Microservices",
                    "description", """
                        Your team manages an order processing cluster with 64 partitions across 16 Kafka consumer group instances. When instances undergo prolonged GC pauses or deployment restarts, the entire consumer group stalls due to cascading rebalance storms.
                        
                        1. Compare Eager Rebalance vs Cooperative Sticky Assignor protocols in Kafka 3.x+.
                        2. How do you configure `max.poll.interval.ms`, `heartbeat.interval.ms`, and `session.timeout.ms` to differentiate between dead consumers and long-running batch transactions?
                        3. Explain how to implement Exactly-Once Semantics (EOS) using Kafka Transactions and the Transactional Outbox pattern with Debezium CDC.
                        """,
                    "difficulty", "SENIOR",
                    "category", "JAVA_BACKEND",
                    "questionType", "THEORY",
                    "tags", List.of("kafka", "distributed-systems", "event-driven", "cdc"),
                    "hints", List.of("CooperativeStickyAssignor allows active consumers to continue processing unaffected partitions during rebalancing.", "Transactional producers require transactional.id and read_committed isolation level on consumers."),
                    "testCases", List.of()
                )
            );
            return bank.subList(0, Math.min(count, bank.size()));
        }

        // Generic System Design fallback
        List<Map<String, Object>> designBank = List.of(
            Map.of(
                "id", "ai-d-" + UUID.randomUUID().toString().substring(0, 6),
                "title", "Design a Distributed Real-Time Rate Limiter at 100M RPS",
                "description", """
                    Design a low-latency, distributed rate limiter to protect multi-tenant APIs against DDoS attacks and abusive traffic at 100 million requests per second across global regions.
                    
                    1. Evaluate Token Bucket vs Leaky Bucket vs Sliding Window Counter algorithms.
                    2. Design a Redis Cluster / Memory-Grid architecture with local memory caching to achieve sub-millisecond check latency.
                    3. How do you handle clock skew, network partitions between regions, and graceful degradation during cache failures?
                    """,
                "difficulty", "HARD",
                "category", "DESIGN",
                "questionType", "THEORY",
                "tags", List.of("system-design", "rate-limiter", "redis", "distributed-systems"),
                "hints", List.of("Consider Redis Lua scripts for atomic token decrement without race conditions.", "Use local memory L1 cache with periodic batch synchronization to reduce Redis round trips."),
                "testCases", List.of()
            )
        );
        return designBank.subList(0, Math.min(count, designBank.size()));
    }
}
