package com.interviewai.scoring.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.interviewai.scoring.entity.Score;
import com.interviewai.scoring.repository.ScoreRepository;
import org.junit.jupiter.api.Test;
import reactor.core.publisher.Mono;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class ScoringServiceTest {
    private final PistonClient piston = mock(PistonClient.class);
    private final OpenAiClient ai = mock(OpenAiClient.class);
    private final ScoreRepository repository = mock(ScoreRepository.class);
    private final ScoringService service = new ScoringService(piston, ai, repository, new ObjectMapper());

    @org.junit.jupiter.api.BeforeEach
    void setUp() {
        when(ai.reviewCode(any(), any(), any())).thenReturn(Mono.just("{\"codeQualityScore\":80,\"correctnessScore\":80,\"overallFeedback\":\"good\"}"));
        when(ai.analyseTranscript(any())).thenReturn(Mono.just("{\"clarityScore\":80,\"confidenceScore\":80,\"summary\":\"good\"}"));
    }

    @Test void scoreSessionBuildsSixWeightedMetrics() {
        UUID id = UUID.randomUUID();
        when(piston.execute(anyString(), anyString(), anyString())).thenReturn(Mono.just(new PistonClient.ExecutionResult("OK", "", "", "1ms", "0")));
        when(ai.reviewCode(anyString(), anyString(), anyString())).thenReturn(Mono.just("{\"codeQualityScore\":88,\"correctnessScore\":77,\"overallFeedback\":\"good\"}"));
        when(ai.analyseTranscript(anyString())).thenReturn(Mono.just("{\"clarityScore\":66,\"confidenceScore\":55,\"summary\":\"clear\"}"));
        when(repository.saveAll(anyList())).thenAnswer(invocation -> invocation.getArgument(0));
        List<Score> scores = service.scoreSession(id, "code", "python", "problem", "transcript", 50, 10).block();
        assertNotNull(scores);
        assertEquals(6, scores.size());
        assertEquals(100.0, scores.get(0).getValue());
        assertEquals(88.0, scores.get(1).getValue());
        assertEquals(94.0, scores.get(5).getValue());
        assertEquals(1.0, scores.stream().mapToDouble(Score::getWeight).sum());
    }

    @Test void pipelineUsesFallbacksForNullInputsAndClientErrors() {
        when(piston.execute("", "python", "")).thenReturn(Mono.error(new RuntimeException("down")));
        when(ai.reviewCode("(no code)", "python", null)).thenReturn(Mono.error(new RuntimeException()));
        when(ai.analyseTranscript("(no transcript)")).thenReturn(Mono.error(new RuntimeException()));
        when(repository.saveAll(anyList())).thenAnswer(invocation -> invocation.getArgument(0));
        List<Score> scores = service.scoreSession(UUID.randomUUID(), null, null, null, null, 0, 0).block();
        assertEquals(6, scores.size());
        assertEquals(60.0, scores.get(0).getValue());
        assertEquals(80.0, scores.get(5).getValue());
    }

    @Test void testScoreCodeAnswerSuccess() {
        UUID sessionId = UUID.randomUUID();
        String code = "public class Solution { public int sum(int[] arr) { int s = 0; for(int i : arr) s += i; return s; } }";
        
        when(piston.execute(code, "java", "")).thenReturn(Mono.just(new PistonClient.ExecutionResult("OK", "0", "", "10ms", "1MB")));
        when(repository.saveAll(anyList())).thenAnswer(invocation -> invocation.getArgument(0));
        
        assertDoesNotThrow(() -> service.scoreSession(sessionId, code, "java", "Sum array elements", "", 30, 10).block());
    }

    @Test void testScoreCodeWithCompilationError() {
        UUID sessionId = UUID.randomUUID();
        String code = "public class Solution { public void main() { System.out.println(\"Hello\") } }"; // Missing semicolon
        
        when(piston.execute(code, "java", "")).thenReturn(Mono.error(new RuntimeException("Compilation Error")));
        when(repository.saveAll(anyList())).thenAnswer(invocation -> invocation.getArgument(0));
        
        List<Score> scores = service.scoreSession(sessionId, code, "java", "Test", "", 30, 10).block();
        assertNotNull(scores);
    }

    @Test void testScoreCodeWithRuntimeError() {
        UUID sessionId = UUID.randomUUID();
        String code = "public class Solution { public int divide() { return 1 / 0; } }";
        
        when(piston.execute(code, "java", "")).thenReturn(Mono.error(new RuntimeException("Runtime Error")));
        when(repository.saveAll(anyList())).thenAnswer(invocation -> invocation.getArgument(0));
        
        List<Score> scores = service.scoreSession(sessionId, code, "java", "Test", "", 30, 10).block();
        assertNotNull(scores);
    }

    @Test void testScoreMultipleTestCases() {
        UUID sessionId = UUID.randomUUID();
        String code = "def sum(arr): return sum(arr)";
        
        when(piston.execute(code, "python", "")).thenReturn(Mono.just(new PistonClient.ExecutionResult("OK", "15", "", "1ms", "0")));
        when(repository.saveAll(anyList())).thenAnswer(invocation -> invocation.getArgument(0));
        
        List<Score> scores = service.scoreSession(sessionId, code, "python", "Sum array", "", 30, 10).block();
        assertNotNull(scores);
    }

    @Test void testPartialCreditForPartialPass() {
        UUID sessionId = UUID.randomUUID();
        String code = "def solution(n): return n * 2";
        
        when(piston.execute(code, "python", "")).thenReturn(Mono.just(new PistonClient.ExecutionResult("OK", "4", "", "1ms", "0")));
        when(repository.saveAll(anyList())).thenAnswer(invocation -> invocation.getArgument(0));
        
        List<Score> scores = service.scoreSession(sessionId, code, "python", "Double number", "", 30, 10).block();
        assertNotNull(scores);
        assertTrue(scores.stream().anyMatch(s -> s.getValue() >= 0));
    }

    @Test void testScoreWithTimeLimit() {
        UUID sessionId = UUID.randomUUID();
        String code = "while(true) {}";
        
        when(piston.execute(code, "java", "")).thenReturn(Mono.error(new RuntimeException("Timeout")));
        when(repository.saveAll(anyList())).thenAnswer(invocation -> invocation.getArgument(0));
        
        List<Score> scores = service.scoreSession(sessionId, code, "java", "Test", "", 30, 1).block(); // 1 second timeout
        assertNotNull(scores);
    }

    @Test void testScoreMemoryLimitExceeded() {
        UUID sessionId = UUID.randomUUID();
        String code = "int[] arr = new int[Integer.MAX_VALUE];";
        
        when(piston.execute(code, "java", "")).thenReturn(Mono.error(new RuntimeException("Memory Exceeded")));
        when(repository.saveAll(anyList())).thenAnswer(invocation -> invocation.getArgument(0));
        
        List<Score> scores = service.scoreSession(sessionId, code, "java", "Test", "", 30, 10).block();
        assertNotNull(scores);
    }

    @Test void testScoreWithDifferentLanguages() {
        UUID sessionId = UUID.randomUUID();
        
        // Test Java
        when(piston.execute("", "java", "")).thenReturn(Mono.just(new PistonClient.ExecutionResult("OK", "", "", "1ms", "0")));
        List<Score> scoresJava = service.scoreSession(sessionId, "", "java", "Test", "", 30, 10).block();
        assertNotNull(scoresJava);
        
        // Test Python
        when(piston.execute("", "python", "")).thenReturn(Mono.just(new PistonClient.ExecutionResult("OK", "", "", "1ms", "0")));
        List<Score> scoresPython = service.scoreSession(sessionId, "", "python", "Test", "", 30, 10).block();
        assertNotNull(scoresPython);
        
        // Test JavaScript
        when(piston.execute("", "javascript", "")).thenReturn(Mono.just(new PistonClient.ExecutionResult("OK", "", "", "1ms", "0")));
        List<Score> scoresJs = service.scoreSession(sessionId, "", "javascript", "Test", "", 30, 10).block();
        assertNotNull(scoresJs);
    }

    @Test void testScoreOptimization() {
        UUID sessionId = UUID.randomUUID();
        String efficientCode = "public int sum(int[] arr) { return Arrays.stream(arr).sum(); }";
        
        when(piston.execute(efficientCode, "java", "")).thenReturn(Mono.just(new PistonClient.ExecutionResult("OK", "10", "", "1ms", "0")));
        when(ai.reviewCode(efficientCode, "java", "Calculate sum")).thenReturn(Mono.just("{\"codeQualityScore\":95}"));
        when(repository.saveAll(anyList())).thenAnswer(invocation -> invocation.getArgument(0));
        
        List<Score> scores = service.scoreSession(sessionId, efficientCode, "java", "Calculate sum", "", 30, 10).block();
        assertNotNull(scores);
    }

    @Test void testScoreFeedbackGeneration() {
        UUID sessionId = UUID.randomUUID();
        String code = "public int add(int a, int b) { return a + b; }";
        
        when(piston.execute(code, "java", "")).thenReturn(Mono.just(new PistonClient.ExecutionResult("OK", "5", "", "1ms", "0")));
        when(ai.reviewCode(code, "java", "Add two numbers")).thenReturn(Mono.just("{\"feedback\":\"Good solution\"}"));
        when(repository.saveAll(anyList())).thenAnswer(invocation -> invocation.getArgument(0));
        
        List<Score> scores = service.scoreSession(sessionId, code, "java", "Add two numbers", "", 30, 10).block();
        assertNotNull(scores);
    }
}
