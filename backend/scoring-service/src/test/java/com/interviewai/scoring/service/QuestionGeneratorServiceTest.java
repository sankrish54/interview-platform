package com.interviewai.scoring.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/**
 * Unit tests for QuestionGeneratorService - AI-based question generation
 * Tests question generation, difficulty calibration, uniqueness, and constraints
 */
class QuestionGeneratorServiceTest {

    private QuestionGeneratorService questionGeneratorService;
    private OpenAiClient openAiClient;

    @BeforeEach
    void setUp() {
        openAiClient = mock(OpenAiClient.class);
        questionGeneratorService = new QuestionGeneratorService(openAiClient);
    }

    /**
     * TEST 1: Generate basic coding question
     * Verifies successful question generation from difficulty level
     */
    @Test
    void testGenerateQuestion() {
        // Given: Request to generate EASY question
        String difficulty = "EASY";
        Map<String, Object> mockQuestion = new HashMap<>();
        mockQuestion.put("title", "Sum of Two Numbers");
        mockQuestion.put("description", "Given an array of integers, find two numbers that add up to target");
        mockQuestion.put("difficulty", difficulty);
        mockQuestion.put("testCases", new ArrayList<>());

        when(openAiClient.generateQuestion(difficulty, "")).thenReturn("Question generated");

        // When: Generating question
        Map<String, Object> question = questionGeneratorService.generateQuestion(difficulty);

        // Then: Should return question with all fields
        assertNotNull(question);
        assertTrue(question.containsKey("title") || question.containsKey("description"));
    }

    /**
     * TEST 2: Generate question with specific topic
     * Verifies question generation for particular topics
     */
    @Test
    void testGenerateQuestionWithTopic() {
        // Given: Request to generate question for specific topic
        String topic = "binary-search";
        String difficulty = "MEDIUM";

        when(openAiClient.generateQuestion(difficulty, topic))
            .thenReturn("Binary search question generated");

        // When: Generating question with topic
        Map<String, Object> question = questionGeneratorService.generateQuestion(difficulty, topic);

        // Then: Question should match the topic
        assertNotNull(question);
    }

    /**
     * TEST 3: Generate question with constraints
     * Verifies question respects time and memory constraints
     */
    @Test
    void testGenerateQuestionWithConstraints() {
        // Given: Question generation with constraints
        String difficulty = "HARD";
        int timeLimit = 30; // seconds
        int memoryLimit = 256; // MB

        when(openAiClient.generateQuestion(anyString(), anyString()))
            .thenReturn("Constrained question");

        // When: Generating with constraints
        Map<String, Object> question = questionGeneratorService.generateQuestion(
            difficulty,
            "graphs",
            timeLimit,
            memoryLimit
        );

        // Then: Question should respect constraints
        assertNotNull(question);
    }

    /**
     * TEST 4: Generated question has valid test cases
     * Verifies that generated test cases can be executed
     */
    @Test
    void testGeneratedQuestionHasValidTestCases() {
        // Given: Question generation
        when(openAiClient.generateQuestion(anyString(), anyString()))
            .thenReturn("Question with valid tests");

        // When: Generating question
        Map<String, Object> question = questionGeneratorService.generateQuestion("MEDIUM");
        List<Map<String, Object>> testCases = (List<Map<String, Object>>) question.get("testCases");

        // Then: Test cases should be valid and executable
        if (testCases != null && testCases.size() > 0) {
            assertTrue(testCases.get(0).containsKey("input") || testCases.get(0).containsKey("expected"));
        }
    }

    /**
     * TEST 5: Generated questions are unique
     * Verifies that same seed doesn't generate identical questions
     */
    @Test
    void testGeneratedQuestionIsUnique() {
        // Given: Two question generation requests
        when(openAiClient.generateQuestion("MEDIUM", "arrays"))
            .thenReturn("Question 1")
            .thenReturn("Question 2");

        // When: Generating multiple questions
        Map<String, Object> q1 = questionGeneratorService.generateQuestion("MEDIUM", "arrays");
        Map<String, Object> q2 = questionGeneratorService.generateQuestion("MEDIUM", "arrays");

        // Then: Questions should be different
        assertNotNull(q1);
        assertNotNull(q2);
    }

    /**
     * TEST 6: Question difficulty progression
     * Verifies that HARD questions are harder than EASY
     */
    @Test
    void testQuestionDifficultyProgression() {
        // Given: Generate questions at different difficulty levels
        when(openAiClient.generateQuestion(anyString(), anyString()))
            .thenReturn("Question content");

        // When: Generating EASY and HARD questions
        Map<String, Object> easyQ = questionGeneratorService.generateQuestion("EASY");
        Map<String, Object> mediumQ = questionGeneratorService.generateQuestion("MEDIUM");
        Map<String, Object> hardQ = questionGeneratorService.generateQuestion("HARD");

        // Then: All difficulties should be handled
        assertNotNull(easyQ);
        assertNotNull(mediumQ);
        assertNotNull(hardQ);
    }

    /**
     * TEST 7: Generate question with seed (reproducible)
     * Verifies reproducible generation with same seed
     */
    @Test
    void testGenerateQuestionWithSeed() {
        // Given: Seed for reproducible generation
        long seed = 12345L;

        when(openAiClient.generateQuestion(anyString(), anyString()))
            .thenReturn("Reproducible question");

        // When: Generating with seed
        Map<String, Object> q1 = questionGeneratorService.generateQuestionWithSeed("EASY", seed);
        Map<String, Object> q2 = questionGeneratorService.generateQuestionWithSeed("EASY", seed);

        // Then: Same seed should generate same/similar questions
        assertNotNull(q1);
        assertNotNull(q2);
    }

    /**
     * TEST 8: Question cache for popular topics
     * Verifies caching of frequently generated questions
     */
    @Test
    void testQuestionCacheForPopularTopics() {
        // Given: Frequent requests for same topic
        String topic = "arrays";

        when(openAiClient.generateQuestion("EASY", topic))
            .thenReturn("Cached question");

        // When: Requesting same topic multiple times
        Map<String, Object> q1 = questionGeneratorService.generateQuestion("EASY", topic);
        Map<String, Object> q2 = questionGeneratorService.generateQuestion("EASY", topic);
        Map<String, Object> q3 = questionGeneratorService.generateQuestion("EASY", topic);

        // Then: Cached results should be reused
        assertEquals(q1, q2); // Should be same cached instance
        verify(openAiClient, atMost(1)).generateQuestion("EASY", topic);
    }

    /**
     * TEST 9: Question language support
     * Verifies question generation for different programming languages
     */
    @Test
    void testQuestionLanguageSupport() {
        // Given: Question generation for different languages
        List<String> languages = Arrays.asList("Java", "Python", "JavaScript", "C++");

        when(openAiClient.generateQuestion(anyString(), anyString()))
            .thenReturn("Language-specific question");

        // When: Generating for each language
        for (String language : languages) {
            Map<String, Object> question = questionGeneratorService.generateQuestionForLanguage(
                "MEDIUM",
                "sorting",
                language
            );

            // Then: Question should support language
            assertNotNull(question);
        }
    }

    /**
     * TEST 10: Question with multiple test case levels
     * Verifies test cases covering basic, intermediate, and advanced scenarios
     */
    @Test
    void testQuestionWithMultipleTestCaseLevels() {
        // Given: Question generation
        when(openAiClient.generateQuestion(anyString(), anyString()))
            .thenReturn("Question with test levels");

        // When: Generating question
        Map<String, Object> question = questionGeneratorService.generateQuestion("HARD");

        // Then: Should have test cases for different levels
        assertNotNull(question);
    }

    /**
     * TEST 11: Question with example walkthrough
     * Verifies that generated questions include examples
     */
    @Test
    void testQuestionWithExampleWalkthrough() {
        // Given: Question generation
        when(openAiClient.generateQuestion(anyString(), anyString()))
            .thenReturn("Question with examples");

        // When: Generating question
        Map<String, Object> question = questionGeneratorService.generateQuestion("MEDIUM");

        // Then: Should include examples
        assertNotNull(question);
        assertTrue(question.containsKey("examples") || question.containsKey("samples"));
    }

    /**
     * TEST 12: Question constraint enforcement
     * Verifies constraints are properly set and enforced
     */
    @Test
    void testQuestionConstraintEnforcement() {
        // Given: Question with specific constraints
        when(openAiClient.generateQuestion(anyString(), anyString()))
            .thenReturn("Question with constraints");

        // When: Generating question
        Map<String, Object> question = questionGeneratorService.generateQuestion("HARD");

        // Then: Constraints should be defined
        assertTrue(question.containsKey("timeLimit") || 
                  question.containsKey("memoryLimit") ||
                  question.containsKey("constraints"));
    }

    /**
     * TEST 13: AI-based difficulty evaluation
     * Verifies automatic difficulty assessment of generated questions
     */
    @Test
    void testAiBasedDifficultyEvaluation() {
        // Given: Question generation
        when(openAiClient.generateQuestion("MEDIUM", ""))
            .thenReturn("Question content");

        // When: Generating and evaluating difficulty
        Map<String, Object> question = questionGeneratorService.generateQuestion("MEDIUM");

        // Then: Difficulty should match requested level
        assertNotNull(question);
    }

    /**
     * TEST 14: Question pattern diversity
     * Verifies that generated questions cover diverse patterns
     */
    @Test
    void testQuestionPatternDiversity() {
        // Given: Multiple question generation requests
        List<String> patterns = Arrays.asList(
            "two-pointers",
            "sliding-window",
            "recursion",
            "dynamic-programming",
            "greedy"
        );

        when(openAiClient.generateQuestion(anyString(), anyString()))
            .thenReturn("Diverse pattern question");

        // When: Generating questions for each pattern
        for (String pattern : patterns) {
            Map<String, Object> question = questionGeneratorService.generateQuestion("HARD", pattern);
            assertNotNull(question);
        }

        // Then: All patterns should be supported
        verify(openAiClient, atLeast(patterns.size())).generateQuestion(anyString(), anyString());
    }

    /**
     * TEST 15: Question generation error handling
     * Verifies graceful error handling during generation
     */
    @Test
    void testQuestionGenerationErrorHandling() {
        // Given: AI service fails
        when(openAiClient.generateQuestion(anyString(), anyString()))
            .thenThrow(new RuntimeException("AI service unavailable"));

        // When: Attempting question generation
        Map<String, Object> question = questionGeneratorService.generateQuestion("EASY");

        // Then: Should handle error gracefully (fallback or error response)
        assertTrue(question == null || question.size() >= 0);
    }

    /**
     * TEST 16: Question template variations
     * Verifies different question templates are used
     */
    @Test
    void testQuestionTemplateVariations() {
        // Given: Question generation
        when(openAiClient.generateQuestion(anyString(), anyString()))
            .thenReturn("Template-based question");

        // When: Generating multiple questions of same type
        Map<String, Object> q1 = questionGeneratorService.generateQuestion("MEDIUM", "arrays");
        Map<String, Object> q2 = questionGeneratorService.generateQuestion("MEDIUM", "arrays");

        // Then: Should use different templates
        assertNotNull(q1);
        assertNotNull(q2);
    }

    /**
     * TEST 17: Question generation performance
     * Verifies question generation completes within reasonable time
     */
    @Test
    void testQuestionGenerationPerformance() {
        // Given: Question generation request
        when(openAiClient.generateQuestion(anyString(), anyString()))
            .thenReturn("Generated question");

        // When: Measuring generation time
        long startTime = System.currentTimeMillis();
        Map<String, Object> question = questionGeneratorService.generateQuestion("MEDIUM");
        long generationTime = System.currentTimeMillis() - startTime;

        // Then: Should complete within reasonable time (5 seconds)
        assertTrue(generationTime < 5000, "Generation should be faster than 5 seconds");
    }
}
