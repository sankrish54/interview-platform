package com.interviewai.scoring.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.interviewai.scoring.entity.CustomQuestion;
import com.interviewai.scoring.repository.CustomQuestionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import reactor.core.publisher.Mono;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PdfQuestionServiceTest {

    @Mock
    private OpenAiClient openAiClient;

    @Mock
    private CustomQuestionRepository customQuestionRepository;

    @Spy
    private ObjectMapper objectMapper = new ObjectMapper();

    @InjectMocks
    private PdfQuestionService pdfQuestionService;

    @Test
    void getRandomQuestions_ZeroReturnsEmpty() {
        List<CustomQuestion> result = pdfQuestionService.getRandomQuestions(0, "ALL");
        assertTrue(result.isEmpty());
        verifyNoInteractions(customQuestionRepository);
    }

    @Test
    void getRandomQuestions_AllDelegatesToFindRandomN() {
        when(customQuestionRepository.findRandomN(3)).thenReturn(List.of(new CustomQuestion()));
        List<CustomQuestion> result = pdfQuestionService.getRandomQuestions(3, "ALL");
        assertEquals(1, result.size());
        verify(customQuestionRepository).findRandomN(3);
    }

    @Test
    void getRandomQuestions_CategoryDelegatesToCategoryQuery() {
        when(customQuestionRepository.findRandomNByCategory("JAVA", 5)).thenReturn(List.of(new CustomQuestion()));
        List<CustomQuestion> result = pdfQuestionService.getRandomQuestions(5, "JAVA");
        assertEquals(1, result.size());
        verify(customQuestionRepository).findRandomNByCategory("JAVA", 5);
    }

    @Test
    void processPdf_EmptyPdfThrowsException() {
        MockMultipartFile emptyFile = new MockMultipartFile(
            "file", "empty.pdf", "application/pdf", new byte[0]
        );
        assertThrows(Exception.class, () -> pdfQuestionService.processPdf(emptyFile));
    }
}
