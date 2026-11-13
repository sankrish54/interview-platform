package com.interviewai.scoring.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.interviewai.scoring.entity.Score;
import com.interviewai.scoring.repository.ScoreRepository;
import com.interviewai.scoring.service.PistonClient.ExecutionResult;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import reactor.core.publisher.Mono;
import reactor.core.scheduler.Schedulers;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Orchestrates the full scoring pipeline for a completed session.
 *
 * Free-tier design:
 *  - Code execution → local subprocess runner (PistonClient) — 100% free, offline
 *  - AI analysis    → Google Gemini free tier (OpenAiClient) — swappable to OpenAI later
 *  - Persistence    → PostgreSQL via JPA — bridges Reactor → blocking on boundedElastic thread
 *
 * Plug-and-play upgrades:
 *  - Swap PistonClient for Judge0Client by changing the @Primary bean
 *  - Swap OpenAiClient for any LLM by implementing AiClient interface
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ScoringService {

    // FREE: local subprocess runner — swap for Judge0Client for paid sandbox
    private final PistonClient pistonClient;

    // FREE: Gemini free tier — swap for OpenAI/Anthropic by changing config
    private final OpenAiClient openAi;

    private final ScoreRepository scoreRepo;
    private final ObjectMapper objectMapper;

    /** Metric weights — must sum to 1.0 */
    private static final Map<String, Double> WEIGHTS = Map.of(
        "code_correctness",      0.40,
        "code_quality",          0.20,
        "problem_understanding", 0.15,
        "communication",         0.10,
        "confidence",            0.05,
        "timeliness",            0.10
    );

    /**
     * Scores a completed session asynchronously.
     * Returns a Mono<List<Score>> that completes after persistence.
     */
    public Mono<List<Score>> scoreSession(
        UUID sessionId, String code, String language,
        String problemStatement, String transcript,
        int totalTimeMin, int usedTimeMin
    ) {
        // Run code through local executor (free, offline)
        Mono<ExecutionResult> execMono = pistonClient
            .execute(code != null ? code : "", language != null ? language : "python", "")
            .defaultIfEmpty(new ExecutionResult("Skipped", "", "", "0ms", "0"))
            .onErrorReturn(new ExecutionResult("Unavailable", "", "", "0ms", "0"));

        // AI code review (Gemini free tier, falls back gracefully)
        Mono<String> codeReviewMono = openAi
            .reviewCode(code != null ? code : "(no code)", language != null ? language : "python", problemStatement)
            .onErrorReturn("{\"codeQualityScore\":70,\"correctnessScore\":70,\"overallFeedback\":\"Review unavailable\"}");

        // AI transcript analysis (Gemini free tier, falls back gracefully)
        Mono<String> transcriptMono = openAi
            .analyseTranscript(transcript != null ? transcript : "(no transcript)")
            .onErrorReturn("{\"clarityScore\":70,\"confidenceScore\":70,\"summary\":\"Analysis unavailable\"}");

        return Mono.zip(execMono, codeReviewMono, transcriptMono)
            .map(tuple -> buildScores(
                sessionId,
                tuple.getT1(), tuple.getT2(), tuple.getT3(),
                totalTimeMin, usedTimeMin
            ))
            // Bridge to a bounded thread for JPA (blocking operations)
            .flatMap(scores -> Mono
                .fromCallable(() -> persistScores(scores))
                .subscribeOn(Schedulers.boundedElastic())
            )
            .doOnSuccess(scores -> log.info(
                "Scored session {} — {} metrics", sessionId, scores.size()))
            .doOnError(e -> log.error(
                "Scoring pipeline error for session {}: {}", sessionId, e.getMessage()));
    }

    @Transactional
    public List<Score> persistScores(List<Score> scores) {
        List<Score> saved = scoreRepo.saveAll(scores);
        log.info("Persisted {} scores for session {}",
            saved.size(), saved.isEmpty() ? "?" : saved.get(0).getSessionId());
        return saved;
    }

    private List<Score> buildScores(
        UUID sessionId,
        ExecutionResult exec,
        String codeReviewJson,
        String transcriptJson,
        int totalMin, int usedMin
    ) {
        Map<String, Object> codeReview  = parseJsonTyped(codeReviewJson);
        Map<String, Object> transcriptR = parseJsonTyped(transcriptJson);

        // Correctness from local execution verdict
        double correctness = switch (exec.status()) {
            case "OK", "Accepted" -> 100.0;
            case "Wrong Answer"   -> 50.0;
            case "Time Limit Exceeded" -> 30.0;
            case "Runtime Error"  -> 25.0;
            case "Compile Error"  -> 20.0;
            case "Blocked"        -> 10.0;
            default               -> 60.0;
        };

        double codeQuality          = toDouble(codeReview.getOrDefault("codeQualityScore",   70));
        double problemUnderstanding = toDouble(codeReview.getOrDefault("correctnessScore",   70));
        double communication        = toDouble(transcriptR.getOrDefault("clarityScore",       70));
        double confidence           = toDouble(transcriptR.getOrDefault("confidenceScore",    70));
        // Timeliness: bonus for finishing early, full marks if within 80% of time, clamped between 0 and 100
        double timeliness = totalMin > 0
            ? Math.max(0.0, Math.min(100.0, 70.0 + (double)(totalMin - usedMin) / totalMin * 30.0))
            : 80.0;

        return List.of(
            Score.of(sessionId, "code_correctness",      correctness,          WEIGHTS.get("code_correctness"),
                     exec.status() + (exec.stderr().isBlank() ? "" : " — " + exec.stderr().substring(0, Math.min(80, exec.stderr().length())))),
            Score.of(sessionId, "code_quality",          codeQuality,          WEIGHTS.get("code_quality"),
                     extractNote(codeReview, "overallFeedback")),
            Score.of(sessionId, "problem_understanding", problemUnderstanding, WEIGHTS.get("problem_understanding"), ""),
            Score.of(sessionId, "communication",         communication,        WEIGHTS.get("communication"),
                     extractNote(transcriptR, "summary")),
            Score.of(sessionId, "confidence",            confidence,           WEIGHTS.get("confidence"), ""),
            Score.of(sessionId, "timeliness",            timeliness,           WEIGHTS.get("timeliness"),
                     usedMin + " / " + totalMin + " min used")
        );
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> parseJsonTyped(String json) {
        try { return objectMapper.readValue(json, Map.class); }
        catch (Exception e) { return new java.util.HashMap<>(); }
    }

    private double toDouble(Object val) {
        if (val instanceof Number n) return n.doubleValue();
        try { return Double.parseDouble(val.toString()); }
        catch (Exception e) { return 70.0; }
    }

    private String extractNote(Map<String, Object> map, String key) {
        Object val = map.get(key);
        return val != null ? val.toString() : "";
    }
}
