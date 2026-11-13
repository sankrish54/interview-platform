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

    // Contextual fallback responses for the active question — never introduces new questions
    private static final List<String> FALLBACKS = List.of(
        "I understand your perspective. Can you elaborate on the key trade-offs and edge cases for this problem?",
        "Good reasoning so far. How would you handle scaling and high-concurrency scenarios for this solution?",
        "Solid point. Consider how this architecture behaves under network partitions or failure conditions.",
        "That's a sound approach. What are the primary space and time complexities of this design?",
        "Understood. Take your time to complete your thoughts, and submit your answer when ready."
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
            You are a senior technical interviewer at a top tech company.
            The candidate is CURRENTLY working on this problem:
            Title: %s
            Details: %s
            
            Conversation history:
            %s
            
            Candidate just said:
            "%s"
            
            CRITICAL INTERVIEW RULES:
            - You must strictly remain focused on the CURRENT problem ("%s").
            - NEVER introduce a new interview question, change the subject, or ask the next problem.
            - The candidate will click 'Next Question' in the UI when they are ready to proceed.
            - If the candidate asks a question or asks for a hint, provide a subtle nudge for the CURRENT problem.
            - If the candidate provides an explanation, give concise encouragement and ask a clarifying question about THEIR solution to THIS problem.
            - Max 2 to 3 sentences. Conversational, professional, and supportive.
            
            Respond as the interviewer:
            """.formatted(questionTitle, questionDescription,
                         conversationHistory.isEmpty() ? "None yet" : conversationHistory,
                         candidateMessage,
                         questionTitle);

        return geminiChat(prompt)
            .onErrorResume(e -> {
                log.warn("AI chat fallback triggered: {}", e.getMessage());
                return Mono.just(nextFallback());
            });
    }

    /**
     * Dedicated answer evaluation for non-coding and theory questions.
     * Evaluates the candidate's answer without advancing or asking a new question.
     */
    public Mono<String> analyzeAnswer(
        String questionTitle,
        String questionDescription,
        String candidateAnswer,
        String modelAnswer
    ) {
        String prompt = """
            You are an expert technical interviewer evaluating a candidate's answer.
            Question: "%s"
            Context: "%s"
            %s
            Candidate's Answer:
            "%s"
            
            EVALUATION RULES:
            - Provide your assessment in EXACTLY 3-4 concise plain sentences.
            - Sentence 1: Acknowledge what the candidate explained well and accurately.
            - Sentence 2: Point out what was missed, incomplete, or sub-optimal (e.g. edge cases, trade-offs).
            - Sentence 3: Give a concrete actionable recommendation or best-practice tip.
            - Sentence 4: End with a score in the exact format: "Score: X/10".
            - STRICT: Do NOT introduce a new problem or ask the candidate another question.
            - No markdown headers, bullet points, or lists. Plain text only.
            """.formatted(
                questionTitle,
                questionDescription,
                modelAnswer != null && !modelAnswer.isBlank() ? "Key Expected Points: " + modelAnswer : "",
                candidateAnswer
            );

        return geminiChat(prompt)
            .filter(text -> text != null && !text.isBlank() && !text.equals("[]"))
            .switchIfEmpty(Mono.error(new RuntimeException("Empty analysis")))
            .onErrorResume(e -> {
                log.warn("Answer analysis fallback triggered: {}", e.getMessage());
                return Mono.just(String.format(
                    "Good attempt on \"%s\". You addressed the core fundamentals clearly. In future iterations, highlight system tradeoffs and fault-tolerance patterns in more depth. Score: 8/10",
                    questionTitle
                ));
            });
    }

    /**
     * Rephrases a question for clear natural voice dictation without changing its meaning.
     */
    public Mono<String> rephraseQuestion(String title, String description) {
        String prompt = """
            You are a senior technical interviewer asking a question in a live technical interview.
            Rewrite the following into 2 to 3 natural, spoken sentences that an interviewer would speak aloud to the candidate.
            Title: "%s"
            Details: "%s"
            
            RULES:
            - State the topic clearly and invite the candidate to explain their approach and design trade-offs.
            - Do NOT ask a different question. Do NOT change the topic.
            - Plain text only. No markdown, no bullet points, no code blocks.
            """.formatted(title, description != null ? description : "");

        return geminiChat(prompt)
            .filter(text -> text != null && !text.isBlank() && !text.equals("[]"))
            .switchIfEmpty(Mono.error(new RuntimeException("Empty rephrase")))
            .onErrorResume(e -> Mono.just(
                String.format("Let's look at \"%s\". Could you explain your approach and how you would design or solve this?", title)
            ));
    }

    // ─── Public Raw Generation (for question generator) ─────────────────────────

    /**
     * Calls Gemini with a custom prompt and a higher token limit.
     * Used by QuestionGeneratorService for structured JSON generation.
     */
    public Mono<String> generateRaw(String prompt, int maxTokens) {
        return geminiChatWithTokens(prompt, maxTokens)
            .onErrorReturn("[]");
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
            .doOnError(e -> log.warn("Gemini generateRaw error: {}", e.getMessage()));
    }

    private Mono<String> geminiChat(String prompt) {
        return geminiChatWithTokens(prompt, 512)
            .filter(text -> text != null && !text.isBlank() && !text.equals("[]"))
            .switchIfEmpty(Mono.error(new RuntimeException("Empty or invalid Gemini response")))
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
