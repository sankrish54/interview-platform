package com.interviewai.scoring.controller;

import com.interviewai.scoring.repository.ScoreRepository;
import com.interviewai.scoring.service.OpenAiClient;
import com.interviewai.scoring.service.PistonClient;
import com.interviewai.scoring.service.QuestionGeneratorService;
import com.interviewai.scoring.service.ScoringService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import reactor.core.publisher.Mono;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class ScoringControllerTest {

    private ScoringService scoringService;
    private ScoreRepository scoreRepo;
    private PistonClient pistonClient;
    private OpenAiClient openAiClient;
    private QuestionGeneratorService questionGeneratorService;
    private ScoringController controller;

    @BeforeEach
    void setUp() {
        scoringService = mock(ScoringService.class);
        scoreRepo = mock(ScoreRepository.class);
        pistonClient = mock(PistonClient.class);
        openAiClient = mock(OpenAiClient.class);
        questionGeneratorService = mock(QuestionGeneratorService.class);

        controller = new ScoringController(
            scoringService,
            scoreRepo,
            pistonClient,
            openAiClient,
            questionGeneratorService
        );
    }

    @Test
    void executeCodeReturnsAcceptedWhenAllTestsPass() {
        var testCase = new ScoringController.TestCaseDto("1 2", "3");
        var req = new ScoringController.ExecuteRequest(
            "public class Main { public static void main(String[] args) { System.out.println(3); } }",
            "java",
            List.of(testCase)
        );

        when(pistonClient.execute(anyString(), anyString(), eq("")))
            .thenReturn(Mono.just(new PistonClient.ExecutionResult("OK", "3", "", "10ms", "1MB")));
        when(pistonClient.execute(anyString(), anyString(), eq("1 2")))
            .thenReturn(Mono.just(new PistonClient.ExecutionResult("OK", "3", "", "10ms", "1MB")));

        var resp = controller.executeCode(req).block();
        assertNotNull(resp);
        assertEquals(HttpStatus.OK, resp.getStatusCode());
        Map<String, Object> body = resp.getBody();
        assertNotNull(body);
        assertEquals("Accepted", body.get("verdict"));
        assertEquals(1, body.get("passed"));
        assertEquals(1, body.get("total"));
    }

    @Test
    void executeCodeReturnsSecurityBlockEarly() {
        var req = new ScoringController.ExecuteRequest(
            "import os; os.system('ls')",
            "python",
            List.of(new ScoringController.TestCaseDto("", ""))
        );

        when(pistonClient.execute(anyString(), anyString(), anyString()))
            .thenReturn(Mono.just(new PistonClient.ExecutionResult("Blocked", "", "Security restriction", "0ms", "—")));

        var resp = controller.executeCode(req).block();
        assertNotNull(resp);
        assertEquals(HttpStatus.OK, resp.getStatusCode());
        Map<String, Object> body = resp.getBody();
        assertNotNull(body);
        assertEquals("Security Error", body.get("verdict"));
    }

    @Test
    void aiChatDelegatesToOpenAiClient() {
        var req = new ScoringController.AiChatRequest(
            "Two Sum",
            "Find indices that add to target",
            "CODING",
            "I will use a HashMap",
            ""
        );

        when(openAiClient.aiInterviewerChat(any(), any(), any(), any(), any()))
            .thenReturn(Mono.just("Good approach. What is the space complexity?"));

        var resp = controller.aiChat(req).block();
        assertNotNull(resp);
        assertEquals(HttpStatus.OK, resp.getStatusCode());
        Map<String, String> body = resp.getBody();
        assertNotNull(body);
        assertEquals("Good approach. What is the space complexity?", body.get("reply"));
    }
}
