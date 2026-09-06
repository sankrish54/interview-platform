package com.interviewai.scoring.controller;

import com.interviewai.scoring.entity.Score;
import com.interviewai.scoring.service.ScoringService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.MockBean;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.UUID;

import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(ScoringController.class)
class ScoringControllerTest {
    
    @Autowired
    private MockMvc mockMvc;
    
    @MockBean
    private ScoringService scoringService;
    
    private ScoringController controller;
    
    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
        controller = new ScoringController(scoringService);
        mockMvc = MockMvcBuilders.standaloneSetup(controller).build();
    }

    @Test
    @WithMockUser
    void testSubmitCodeAnswerEndpoint() throws Exception {
        String submissionRequest = "{\"code\":\"public class HelloWorld { public static void main(String[] args) { System.out.println(\\\"Hello\\\"); } }\",\"language\":\"java\",\"questionId\":\"q1\"}";
        String submissionResponse = "{\"submissionId\":\"sub123\"}";
        
        when(scoringService.submitCode(anyString(), anyString(), anyString()))
            .thenReturn(submissionResponse);
        
        mockMvc.perform(post("/score/submit")
                .contentType(MediaType.APPLICATION_JSON)
                .content(submissionRequest))
            .andExpect(status().isAccepted())
            .andExpect(content().string(containsString("sub123")));
    }

    @Test
    @WithMockUser
    void testGetScoreResultEndpoint() throws Exception {
        String submissionId = "sub123";
        Score mockScore = new Score();
        mockScore.setSubmissionId(submissionId);
        mockScore.setScore(85);
        mockScore.setPassedTests(8);
        mockScore.setTotalTests(10);
        
        when(scoringService.getScore(submissionId))
            .thenReturn(mockScore);
        
        mockMvc.perform(get("/score/result/" + submissionId)
                .contentType(MediaType.APPLICATION_JSON))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.submissionId").value(submissionId))
            .andExpect(jsonPath("$.score").value(85));
    }

    @Test
    @WithMockUser
    void testGetScoreFeedbackEndpoint() throws Exception {
        String submissionId = "sub123";
        String mockFeedback = "{\"feedback\":\"Good solution but could be optimized\"}";
        
        when(scoringService.getFeedback(submissionId))
            .thenReturn(mockFeedback);
        
        mockMvc.perform(get("/score/feedback/" + submissionId))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("optimized")));
    }

    @Test
    void testScoringControllerRequiresAuthentication() throws Exception {
        String submissionRequest = "{\"code\":\"code\",\"language\":\"java\"}";
        
        mockMvc.perform(post("/score/submit")
                .contentType(MediaType.APPLICATION_JSON)
                .content(submissionRequest))
            .andExpect(status().isUnauthorized());
    }

    @Test
    @WithMockUser
    void testInvalidLanguageRejected() throws Exception {
        String submissionRequest = "{\"code\":\"code\",\"language\":\"unknownLang\",\"questionId\":\"q1\"}";
        
        mockMvc.perform(post("/score/submit")
                .contentType(MediaType.APPLICATION_JSON)
                .content(submissionRequest))
            .andExpect(status().isBadRequest());
    }

    @Test
    @WithMockUser
    void testEmptyCodeRejected() throws Exception {
        String submissionRequest = "{\"code\":\"\",\"language\":\"java\",\"questionId\":\"q1\"}";
        
        mockMvc.perform(post("/score/submit")
                .contentType(MediaType.APPLICATION_JSON)
                .content(submissionRequest))
            .andExpect(status().isBadRequest());
    }

    @Test
    @WithMockUser
    void testLargeCodeRejected() throws Exception {
        StringBuilder largeCode = new StringBuilder();
        for (int i = 0; i < 100000; i++) {
            largeCode.append("x");
        }
        
        String submissionRequest = "{\"code\":\"" + largeCode.toString() + "\",\"language\":\"java\",\"questionId\":\"q1\"}";
        
        mockMvc.perform(post("/score/submit")
                .contentType(MediaType.APPLICATION_JSON)
                .content(submissionRequest))
            .andExpect(status().isRequestEntityTooLarge());
    }

    @Test
    @WithMockUser
    void testSubmitCodeAnswerAsync() throws Exception {
        String submissionRequest = "{\"code\":\"int x = 5;\",\"language\":\"java\",\"questionId\":\"q1\"}";
        
        when(scoringService.submitCode(anyString(), anyString(), anyString()))
            .thenReturn("{\"submissionId\":\"sub456\"}");
        
        mockMvc.perform(post("/score/submit")
                .contentType(MediaType.APPLICATION_JSON)
                .content(submissionRequest))
            .andExpect(status().isAccepted());
    }

    @Test
    @WithMockUser
    void testGetSubmissionStatus() throws Exception {
        String submissionId = "sub123";
        
        when(scoringService.getStatus(submissionId))
            .thenReturn("{\"status\":\"COMPLETED\",\"result\":\"PASSED\"}");
        
        mockMvc.perform(get("/score/status/" + submissionId))
            .andExpect(status().isOk());
    }
}

    @Test
    @WithMockUser
    void testInvalidLanguageRejected() throws Exception {
        String submissionRequest = "{\"code\":\"code\",\"language\":\"unknown-lang\",\"questionId\":\"q1\"}";
        
        when(scoringService.submitCode(anyString(), anyString(), anyString()))
            .thenThrow(new IllegalArgumentException("Unsupported language"));
        
        mockMvc.perform(post("/score/submit")
                .contentType(MediaType.APPLICATION_JSON)
                .content(submissionRequest))
            .andExpect(status().isBadRequest());
    }

    @Test
    @WithMockUser
    void testEmptyCodeRejected() throws Exception {
        String submissionRequest = "{\"code\":\"\",\"language\":\"java\",\"questionId\":\"q1\"}";
        
        when(scoringService.submitCode("", "java", "q1"))
            .thenThrow(new IllegalArgumentException("Code cannot be empty"));
        
        mockMvc.perform(post("/score/submit")
                .contentType(MediaType.APPLICATION_JSON)
                .content(submissionRequest))
            .andExpect(status().isBadRequest());
    }

    @Test
    @WithMockUser
    void testLargeCodeRejected() throws Exception {
        StringBuilder largeCode = new StringBuilder();
        for (int i = 0; i < 100000; i++) {
            largeCode.append("code");
        }
        
        String submissionRequest = "{\"code\":\"" + largeCode.toString() + "\",\"language\":\"java\",\"questionId\":\"q1\"}";
        
        when(scoringService.submitCode(anyString(), anyString(), anyString()))
            .thenThrow(new IllegalArgumentException("Code size exceeds limit"));
        
        mockMvc.perform(post("/score/submit")
                .contentType(MediaType.APPLICATION_JSON)
                .content(submissionRequest))
            .andExpect(status().isRequestEntityTooLarge());
    }

    @Test
    @WithMockUser
    void testGetScoreWithInvalidSubmissionId() throws Exception {
        String invalidId = "nonexistent";
        
        when(scoringService.getScore(invalidId))
            .thenThrow(new IllegalArgumentException("Submission not found"));
        
        mockMvc.perform(get("/score/result/" + invalidId))
            .andExpect(status().isNotFound());
    }

    @Test
    @WithMockUser
    void testSubmitCodeWithMultipleLanguages() throws Exception {
        for (String language : new String[]{"java", "python", "javascript"}) {
            String submissionRequest = "{\"code\":\"code\",\"language\":\"" + language + "\",\"questionId\":\"q1\"}";
            
            when(scoringService.submitCode(anyString(), eq(language), anyString()))
                .thenReturn("{\"submissionId\":\"sub_" + language + "\"}");
            
            mockMvc.perform(post("/score/submit")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(submissionRequest))
                .andExpect(status().isAccepted());
        }
    }

    @Test
    @WithMockUser
    void testGetSubmissionStatus() throws Exception {
        String submissionId = "sub123";
        String statusResponse = "{\"status\":\"completed\",\"score\":85}";
        
        when(scoringService.getSubmissionStatus(submissionId))
            .thenReturn(statusResponse);
        
        mockMvc.perform(get("/score/status/" + submissionId))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("completed")));
    }

    @Test
    @WithMockUser
    void testGetTestCaseResults() throws Exception {
        String submissionId = "sub123";
        String testResults = "[{\"testCase\":1,\"passed\":true},{\"testCase\":2,\"passed\":false}]";
        
        when(scoringService.getTestCaseResults(submissionId))
            .thenReturn(testResults);
        
        mockMvc.perform(get("/score/" + submissionId + "/test-results"))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("testCase")));
    }

    @Test
    @WithMockUser
    void testGetLeaderboard() throws Exception {
        String leaderboardData = "[{\"rank\":1,\"user\":\"user1\",\"score\":100},{\"rank\":2,\"user\":\"user2\",\"score\":95}]";
        
        when(scoringService.getLeaderboard())
            .thenReturn(leaderboardData);
        
        mockMvc.perform(get("/score/leaderboard"))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("rank")));
    }

    @Test
    @WithMockUser
    void testGetCodeAnalysis() throws Exception {
        String submissionId = "sub123";
        String analysisData = "{\"complexity\":\"O(n)\",\"style\":\"good\",\"issues\":[]}";
        
        when(scoringService.getCodeAnalysis(submissionId))
            .thenReturn(analysisData);
        
        mockMvc.perform(get("/score/" + submissionId + "/analysis"))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("complexity")));
    }

    @Test
    @WithMockUser
    void testCancelSubmission() throws Exception {
        String submissionId = "sub123";
        
        when(scoringService.cancelSubmission(submissionId))
            .thenReturn(true);
        
        mockMvc.perform(post("/score/" + submissionId + "/cancel"))
            .andExpect(status().isOk());
    }

    @Test
    @WithMockUser
    void testGetUserSubmissions() throws Exception {
        String userId = "user123";
        String submissions = "[{\"submissionId\":\"sub1\",\"score\":85},{\"submissionId\":\"sub2\",\"score\":92}]";
        
        when(scoringService.getUserSubmissions(userId))
            .thenReturn(submissions);
        
        mockMvc.perform(get("/score/user/" + userId + "/submissions"))
            .andExpect(status().isOk())
            .andExpect(content().string(containsString("sub1")));
    }
}
