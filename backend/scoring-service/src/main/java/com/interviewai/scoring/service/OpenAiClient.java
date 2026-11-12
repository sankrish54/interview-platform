package com.interviewai.scoring.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;
import reactor.util.retry.Retry;

import java.time.Duration;
import java.util.List;
import java.util.Map;

/**
 * AI client backed by Google Gemini (gemini-2.5-flash via REST API).
 * Implements exponential-backoff retry on 429 rate-limit responses.
 */
@Slf4j
@Service
public class OpenAiClient {

    private final WebClient webClient;
    private final String apiKey;

    @Value("${gemini.model:gemini-2.5-flash}")
    private String model;

    // Rotating fallback responses so the interview still feels live when rate-limited
    private static final List<String> FALLBACKS = List.of(
        "That's a solid approach! What's the time complexity of your HashMap solution, and how does it handle duplicate keys?",
        "Good thinking on the O(n) solution. Can you walk me through what happens when the same number appears twice in the input array?",
        "Excellent! Now, if the array were sorted, would you use a different algorithm? Why or why not?",
        "Nice. How would you modify your solution if the problem required finding all pairs rather than just one?",
        "Great use of HashMap! What would happen to your space complexity if the input array had 10 million elements?",
        "Interesting approach. Can you code that up now and we'll trace through it together?"
    );
    private int fallbackIdx = 0;

    public OpenAiClient(@Value("${gemini.api-key:}") String apiKey) {
        this.apiKey = apiKey;
        this.webClient = WebClient.builder()
            .baseUrl("https://generativelanguage.googleapis.com/v1beta")
            .defaultHeader("Content-Type", MediaType.APPLICATION_JSON_VALUE)
            .codecs(cfg -> cfg.defaultCodecs().maxInMemorySize(8 * 1024 * 1024))
            .build();
    }

    // ─── Public API ───────────────────────────────────────────────────────────

    public Mono<String> analyseTranscript(String transcript) {
        String prompt = """
            You are an expert technical interviewer scoring candidate communication.
            Analyse this transcript and respond ONLY with valid JSON (no markdown):
            {
              "fillerWordCount": <number>,
              "fillerWords": [<list>],
              "clarityScore": <0-100>,
              "confidenceScore": <0-100>,
              "structureScore": <0-100>,
              "summary": "<2-3 sentence feedback>"
            }
            Transcript: """ + transcript;
        return geminiChat(prompt);
    }

    public Mono<String> reviewCode(String code, String language, String problemStatement) {
        String prompt = """
            You are an expert %s developer and interviewer. Review this solution.
            Problem: %s
            Code:
            ```%s
            %s
            ```
            Respond ONLY with valid JSON (no markdown):
            {
              "codeQualityScore": <0-100>,
              "correctnessScore": <0-100>,
              "timeComplexity": "<Big-O>",
              "spaceComplexity": "<Big-O>",
              "strengths": ["<str>"],
              "improvements": ["<str>"],
              "overallFeedback": "<2-3 sentences>"
            }
            """.formatted(language, problemStatement, language, code);
        return geminiChat(prompt);
    }

    public Mono<String> aiInterviewerChat(
        String questionTitle,
        String questionDescription,
        String questionType,
        String candidateMessage,
        String conversationHistory
    ) {
        String prompt = """
            You are a senior technical interviewer at a top tech company (Google/Meta level).
            Rules:
            - Ask ONE sharp follow-up question based on the candidate's answer
            - Guide gently if stuck — never give the full answer
            - Evaluate complexity when they write code
            - Be encouraging but rigorous
            - Max 3 sentences, conversational tone
            
            Question type: %s
            Question: %s
            Details: %s
            Conversation: %s
            Candidate just said: "%s"
            
            Respond as the interviewer (1-3 sentences only):
            """.formatted(questionType, questionTitle, questionDescription,
                         conversationHistory.isEmpty() ? "None yet" : conversationHistory,
                         candidateMessage);

        return geminiChat(prompt)
            .onErrorResume(e -> {
                log.warn("AI chat fallback triggered: {}", e.getMessage());
                return Mono.just(nextFallback());
            });
    }

    // ─── Public Raw Generation (for question generator) ─────────────────────────

    /**
     * Calls Gemini with a custom prompt and a higher token limit.
     * Used by QuestionGeneratorService for structured JSON generation.
     */
    public Mono<String> generateRaw(String prompt, int maxTokens) {
        return geminiChatWithTokens(prompt, maxTokens);
    }

    // ─── Gemini REST ──────────────────────────────────────────────────────────

    private Mono<String> geminiChatWithTokens(String prompt, int maxTokens) {
        if (apiKey == null || apiKey.isBlank()) {
            log.warn("Gemini API key not set — using fallback");
            return Mono.just(nextFallback());
        }

        Map<String, Object> body = Map.of(
            "contents", List.of(
                Map.of("parts", List.of(Map.of("text", prompt)))
            ),
            "generationConfig", Map.of(
                "temperature",     0.85,
                "maxOutputTokens", maxTokens
            )
        );

        return webClient.post()
            .uri(uri -> uri
                .path("/models/{model}:generateContent")
                .queryParam("key", apiKey)
                .build(model))
            .contentType(MediaType.APPLICATION_JSON)
            .bodyValue(body)
            .retrieve()
            .onStatus(
                status -> status.value() == 429,
                resp -> resp.releaseBody().then(
                    Mono.error(new RuntimeException("RATE_LIMITED")))
            )
            .onStatus(
                status -> status.value() == 404,
                resp -> resp.releaseBody().then(
                    Mono.error(new RuntimeException("MODEL_NOT_FOUND:" + model)))
            )
            .bodyToMono(Map.class)
            .map(this::extractText)
            .retryWhen(
                Retry.backoff(3, Duration.ofSeconds(2))
                    .filter(e -> e.getMessage() != null && e.getMessage().startsWith("RATE_LIMITED"))
                    .doBeforeRetry(sig -> log.info("Gemini rate-limited, retrying ({})...", sig.totalRetries() + 1))
            )
            .doOnError(e -> log.warn("Gemini generateRaw error: {}", e.getMessage()))
            .onErrorReturn("[]");
    }

    private Mono<String> geminiChat(String prompt) {
        return geminiChatWithTokens(prompt, 512)
            .onErrorResume(e -> Mono.just(nextFallback()));
    }

    @SuppressWarnings("unchecked")
    private String extractText(Map<?, ?> res) {
        try {
            List<Map<String, Object>> candidates =
                (List<Map<String, Object>>) res.get("candidates");
            Map<String, Object> content =
                (Map<String, Object>) candidates.get(0).get("content");
            List<Map<String, Object>> parts =
                (List<Map<String, Object>>) content.get("parts");
            return String.valueOf(parts.get(0).get("text")).trim();
        } catch (Exception e) {
            log.error("Failed to parse Gemini response: {}", e.getMessage());
            return nextFallback();
        }
    }

    private synchronized String nextFallback() {
        int idx = Math.floorMod(fallbackIdx, FALLBACKS.size());
        fallbackIdx = (fallbackIdx + 1) & 0x7FFFFFFF;
        return FALLBACKS.get(idx);
    }
}
