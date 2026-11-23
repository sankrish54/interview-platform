package com.interviewai.scoring.controller;

import com.interviewai.scoring.entity.CustomQuestion;
import com.interviewai.scoring.service.PdfQuestionService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class PdfQuestionControllerTest {

    private PdfQuestionService pdfQuestionService;
    private PdfQuestionController controller;

    @BeforeEach
    void setUp() {
        pdfQuestionService = mock(PdfQuestionService.class);
        controller = new PdfQuestionController(pdfQuestionService);
    }

    @Test
    void getSessionQuestions_ReturnsMappedDtoWithAnswerAndPureDescription() {
        CustomQuestion q = new CustomQuestion();
        q.setId(101L);
        q.setTitle("Spring Bean Scopes");
        q.setDescription("Explain singleton and prototype scopes.");
        q.setAnswer("Singleton is per ApplicationContext, prototype creates new instance every call.");
        q.setQuestionType("THEORY");
        q.setDifficulty("MEDIUM");
        q.setCategory("SPRING");
        q.setTags("spring,scopes,ioc");
        q.setHints("singleton vs prototype; @Lookup");

        when(pdfQuestionService.getRandomQuestions(3, "SPRING")).thenReturn(List.of(q));

        ResponseEntity<Map<String, Object>> response = controller.getSessionQuestions(3, "SPRING");

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());

        Map<String, Object> body = response.getBody();
        assertEquals(1, body.get("count"));
        assertEquals("SPRING", body.get("category"));

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> questions = (List<Map<String, Object>>) body.get("questions");
        assertEquals(1, questions.size());

        Map<String, Object> mapped = questions.get(0);
        assertEquals("pdf-101", mapped.get("id"));
        assertEquals("Spring Bean Scopes", mapped.get("title"));
        assertEquals("Explain singleton and prototype scopes.", mapped.get("description"));
        assertEquals("Singleton is per ApplicationContext, prototype creates new instance every call.", mapped.get("answer"));
        assertEquals("THEORY", mapped.get("questionType"));
        assertEquals("MEDIUM", mapped.get("difficulty"));
        assertEquals("SPRING", mapped.get("category"));
        assertEquals("PDF", mapped.get("source"));

        @SuppressWarnings("unchecked")
        List<String> tags = (List<String>) mapped.get("tags");
        assertEquals(List.of("spring", "scopes", "ioc"), tags);

        @SuppressWarnings("unchecked")
        List<String> hints = (List<String>) mapped.get("hints");
        assertEquals(List.of("singleton vs prototype", "@Lookup"), hints);
    }

    @Test
    void getSessionQuestions_EmptyResultReturnsEmptyQuestionsList() {
        when(pdfQuestionService.getRandomQuestions(5, "ALL")).thenReturn(List.of());

        ResponseEntity<Map<String, Object>> response = controller.getSessionQuestions(5, "ALL");

        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertNotNull(response.getBody());
        assertEquals(0, response.getBody().get("count"));

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> questions = (List<Map<String, Object>>) response.getBody().get("questions");
        assertTrue(questions.isEmpty());
    }
}
