package com.interviewai.scoring.controller;

import com.interviewai.scoring.entity.Score;
import com.interviewai.scoring.ratelimit.RateLimited;
import com.interviewai.scoring.repository.ScoreRepository;
import com.interviewai.scoring.service.OpenAiClient;
import com.interviewai.scoring.service.PistonClient;
import com.interviewai.scoring.service.ScoringService;
import com.interviewai.scoring.service.QuestionGeneratorService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;

@Slf4j
@Validated
@RestController
@RequestMapping("/scoring")
@RequiredArgsConstructor
public class ScoringController {

    private final ScoringService scoringService;
    private final ScoreRepository scoreRepo;
    private final PistonClient pistonClient;
    private final OpenAiClient openAiClient;
    private final QuestionGeneratorService questionGeneratorService;

    /**
     * POST /scoring/execute
     * Runs code against supplied test cases and returns per-case results.
     * Used by both "Run" (visible cases only) and "Submit" (all cases).
     *
     * Rate limited: 10 executions/minute per user/IP (see CodeExecutionRateLimiter).
     * Input validated: code ≤ 64KB, language must be a known value, testCases ≤ 20.
     */
    @RateLimited
    @PostMapping("/execute")
    public Mono<ResponseEntity<Map<String, Object>>> executeCode(
        @Valid @RequestBody ExecuteRequest req
    ) {
        AtomicInteger passed = new AtomicInteger(0);
        AtomicInteger total  = new AtomicInteger(0);

        // Run first test case to check for security block before running all cases
        // This avoids wasted work when code is rejected by the blacklist
        return pistonClient.execute(req.code(), req.language(), "")
            .flatMap(probe -> {
                // If blocked, short-circuit immediately with 400 — don't run test cases
                if ("Blocked".equalsIgnoreCase(probe.status())) {
                    log.warn("Blocked code submission: {}", probe.stderr());
                    return Mono.just(ResponseEntity
                        .<Map<String, Object>>badRequest()
                        .body(Map.of(
                            "verdict",     "Blocked",
                            "passed",      0,
                            "total",       req.testCases().size(),
                            "error",       probe.stderr(),
                            "testResults", java.util.List.of()
                        )));
                }

                // Safe code — run against all test cases
                var testCases = req.testCases() != null ? req.testCases() : java.util.List.<TestCase>of();
                return Flux.fromIterable(testCases)
                    .flatMapSequential(tc -> {
                        total.incrementAndGet();
                        String inputVal = tc.input() != null ? tc.input() : "";
                        return pistonClient.execute(req.code(), req.language(), inputVal)
                            .map(result -> {
                                String actualOut = result.stdout() != null ? result.stdout().trim() : "";
                                String expected  = (tc.expectedOutput() != null ? tc.expectedOutput() : "").trim();
                                boolean pass     = actualOut.equals(expected);
                                if (pass) passed.incrementAndGet();
                                return Map.<String, Object>of(
                                    "input",          inputVal,
                                    "expectedOutput", expected,
                                    "actualOutput",   actualOut,
                                    "stderr",         result.stderr() != null ? result.stderr() : "",
                                    "passed",         pass,
                                    "status",         pass ? "Accepted" : (result.isOk() ? "Wrong Answer" : (result.status() != null ? result.status() : "Error"))
                                );
                            });
                    })
                    .collectList()
                    .map(results -> {
                        int p = passed.get();
                        int t = total.get();
                        String verdict = t == 0 ? "No Tests" : (p == t ? "Accepted" : (p == 0 ? "Wrong Answer" : "Partial"));
                        return ResponseEntity.ok(Map.<String, Object>of(
                            "verdict",     verdict,
                            "passed",      p,
                            "total",       t,
                            "testResults", results
                        ));
                    });
            });
    }

    /**
     * POST /scoring/sessions/{sessionId}/score
     * Called after a session ends to trigger the full AI scoring pipeline.
     */
    @PreAuthorize("hasRole('ADMIN') or hasRole('CANDIDATE')")
    @PostMapping("/sessions/{sessionId}/score")
    public ResponseEntity<Map<String, Object>> scoreSession(
        @PathVariable UUID sessionId,
        @RequestBody ScoreSessionRequest req
    ) {
        scoringService.scoreSession(
            sessionId,
            req.code(),
            req.language(),
            req.problemStatement(),
            req.transcript(),
            req.totalTimeMin(),
            req.usedTimeMin()
        ).subscribe(
            scores -> log.info("Scored session {} — {} metrics", sessionId, scores.size()),
            err    -> log.error("Scoring failed for {}: {}", sessionId, err.getMessage())
        );

        return ResponseEntity.accepted().body(Map.of(
            "status",    "PROCESSING",
            "sessionId", sessionId,
            "message",   "Scoring pipeline started — results will be available shortly"
        ));
    }

    /**
     * GET /scoring/sessions/{sessionId}/scores
     */
    @GetMapping("/sessions/{sessionId}/scores")
    public ResponseEntity<List<Score>> getScores(@PathVariable UUID sessionId) {
        return ResponseEntity.ok(scoreRepo.findBySessionIdOrderByMetricAsc(sessionId));
    }

    /**
     * GET /scoring/sessions/{sessionId}/total
     */
    @GetMapping("/sessions/{sessionId}/total")
    public ResponseEntity<Map<String, Object>> getTotalScore(@PathVariable UUID sessionId) {
        Double total = scoreRepo.computeTotalScore(sessionId);
        return ResponseEntity.ok(Map.of(
            "sessionId",  sessionId,
            "totalScore", total != null ? Math.round(total * 10.0) / 10.0 : 0.0
        ));
    }

    /**
     * POST /scoring/chat
     * Real-time AI interviewer chat powered by OpenAI/Gemini.
     * Guides candidate strictly on the CURRENT question without introducing new problems.
     */
    @PostMapping("/chat")
    public Mono<ResponseEntity<Map<String, String>>> aiChat(
        @RequestBody AiChatRequest req
    ) {
        return openAiClient.aiInterviewerChat(
            req.questionTitle(),
            req.questionDescription(),
            req.questionType(),
            req.candidateMessage(),
            req.conversationHistory()
        ).map(reply -> ResponseEntity.ok(Map.of("reply", reply)));
    }

    /**
     * POST /scoring/analyze-answer
     * Evaluates a candidate's verbal or written answer for the current question.
     * Returns structured feedback and score without asking a new question.
     */
    @PostMapping("/analyze-answer")
    public Mono<ResponseEntity<Map<String, String>>> analyzeAnswer(
        @RequestBody AnalyzeAnswerRequest req
    ) {
        return openAiClient.analyzeAnswer(
            req.questionTitle(),
            req.questionDescription(),
            req.candidateAnswer(),
            req.modelAnswer()
        ).map(reply -> ResponseEntity.ok(Map.of("reply", reply)));
    }

    /**
     * POST /scoring/rephrase-question
     * Formats question for clear spoken interviewer dictation.
     */
    @PostMapping("/rephrase-question")
    public Mono<ResponseEntity<Map<String, String>>> rephraseQuestion(
        @RequestBody RephraseQuestionRequest req
    ) {
        return openAiClient.rephraseQuestion(
            req.title(),
            req.description()
        ).map(reply -> ResponseEntity.ok(Map.of("reply", reply)));
    }

    /**
     * POST /scoring/generate-questions
     * Dynamically generates fresh interview questions using Gemini AI.
     * Every call produces UNIQUE questions tailored to topic + experience level.
     *
     * Request body:
     *   { "topic": "JAVA_BACKEND", "experienceLevel": "MID", "interviewType": "JAVA_BACKEND", "count": 5 }
     *
     * Returns an array of Question objects matching the frontend Question interface.
     */
    @PostMapping("/generate-questions")
    public Mono<ResponseEntity<Map<String, Object>>> generateQuestions(
        @RequestBody GenerateQuestionsRequest req
    ) {
        int count = Math.min(Math.max(req.count(), 1), 8); // clamp 1-8 questions
        return questionGeneratorService.generateQuestions(
            req.topic(),
            req.experienceLevel(),
            req.interviewType(),
            count
        ).map(questions -> ResponseEntity.ok(Map.<String, Object>of(
            "questions",   questions,
            "count",       questions.size(),
            "generated",   true,
            "topic",       req.topic(),
            "level",       req.experienceLevel()
        )));
    }

    // ── Request records ────────────────────────────────────────────────

    public record TestCase(
        @Size(max = 4_096, message = "Test case input must not exceed 4096 characters")
        String input,
        @Size(max = 4_096, message = "Expected output must not exceed 4096 characters")
        String expectedOutput
    ) {}

    public record ExecuteRequest(
        @NotBlank(message = "Code must not be blank")
        @Size(max = 65_536, message = "Code must not exceed 64KB")
        String code,

        @NotBlank(message = "Language must not be blank")
        @Pattern(
            regexp = "^(java|python|javascript|cpp|go|rust|typescript|kotlin|csharp)$",
            message = "Language must be one of: java, python, javascript, cpp, go, rust, typescript, kotlin, csharp"
        )
        String language,

        @NotNull(message = "testCases must not be null")
        @Size(max = 20, message = "Cannot submit more than 20 test cases at once")
        List<@Valid TestCase> testCases
    ) {}

    public record ScoreSessionRequest(
        String code,
        String language,
        String problemStatement,
        String transcript,
        int totalTimeMin,
        int usedTimeMin
    ) {}

    public record AiChatRequest(
        String questionTitle,
        String questionDescription,
        String questionType,
        String candidateMessage,
        String conversationHistory
    ) {}

    public record GenerateQuestionsRequest(
        String topic,
        String experienceLevel,
        String interviewType,
        int count
    ) {}

    public record AnalyzeAnswerRequest(
        String questionTitle,
        String questionDescription,
        String candidateAnswer,
        String modelAnswer
    ) {}

    public record RephraseQuestionRequest(
        String title,
        String description
    ) {}
}
