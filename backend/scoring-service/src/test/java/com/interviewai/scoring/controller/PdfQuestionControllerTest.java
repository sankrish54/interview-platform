package com.interviewai.scoring.controller;

import com.interviewai.scoring.service.PdfQuestionService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.multipart.MultipartFile;

import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;

import static org.hamcrest.Matchers.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Unit tests for PdfQuestionController - PDF question upload and management
 * Tests file upload, validation, retrieval, and deletion endpoints
 */
@WebMvcTest(PdfQuestionController.class)
class PdfQuestionControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private PdfQuestionService pdfQuestionService;

    private MockMultipartFile mockPdfFile;

    @BeforeEach
    void setUp() {
        mockPdfFile = new MockMultipartFile(
            "file",
            "questions.pdf",
            "application/pdf",
            "PDF content".getBytes()
        );
    }

    /**
     * TEST 1: Upload PDF endpoint
     * Verifies POST /pdf/upload accepts PDF and returns 201 Created
     */
    @Test
    void testUploadPdfEndpoint() throws Exception {
        // Given: PDF file upload
        Map<String, Object> expectedQuestion = new HashMap<>();
        expectedQuestion.put("id", "q-123");
        expectedQuestion.put("title", "Question from PDF");

        when(pdfQuestionService.uploadAndParsePdf(any(MultipartFile.class)))
            .thenReturn(expectedQuestion);

        // When: Uploading PDF
        mockMvc.perform(multipart("/pdf/upload")
                .file(mockPdfFile)
                .header("Authorization", "Bearer valid-token"))
            .andExpect(status().isCreated()) // 201
            .andExpect(jsonPath("$.id").value("q-123"));

        // Then: Question created from PDF
        verify(pdfQuestionService).uploadAndParsePdf(any());
    }

    /**
     * TEST 2: Get PDF questions endpoint
     * Verifies GET /pdf/questions lists all PDF questions
     */
    @Test
    void testGetPdfQuestionsEndpoint() throws Exception {
        // Given: PDF questions exist
        when(pdfQuestionService.getAllPdfQuestions())
            .thenReturn(Arrays.asList(
                Map.of("id", "q-1", "title", "Question 1"),
                Map.of("id", "q-2", "title", "Question 2")
            ));

        // When: Getting PDF questions
        mockMvc.perform(get("/pdf/questions")
                .header("Authorization", "Bearer valid-token"))
            .andExpect(status().isOk()) // 200
            .andExpect(jsonPath("$", hasSize(2)));

        // Then: List returned
        verify(pdfQuestionService).getAllPdfQuestions();
    }

    /**
     * TEST 3: Delete PDF question endpoint
     * Verifies DELETE /pdf/{id} removes question
     */
    @Test
    void testDeletePdfQuestionEndpoint() throws Exception {
        // Given: PDF question exists
        doNothing().when(pdfQuestionService).deletePdfQuestion("q-123");

        // When: Deleting PDF question
        mockMvc.perform(delete("/pdf/q-123")
                .header("Authorization", "Bearer valid-token"))
            .andExpect(status().isNoContent()); // 204

        // Then: Question deleted
        verify(pdfQuestionService).deletePdfQuestion("q-123");
    }

    /**
     * TEST 4: PDF upload with invalid file type
     * Verifies non-PDF file is rejected
     */
    @Test
    void testPdfUploadWithInvalidFileType() throws Exception {
        // Given: Non-PDF file
        MockMultipartFile invalidFile = new MockMultipartFile(
            "file",
            "document.txt",
            "text/plain",
            "Text content".getBytes()
        );

        when(pdfQuestionService.uploadAndParsePdf(any()))
            .thenThrow(new IllegalArgumentException("File is not PDF"));

        // When: Uploading invalid file
        mockMvc.perform(multipart("/pdf/upload")
                .file(invalidFile)
                .header("Authorization", "Bearer valid-token"))
            .andExpect(status().isBadRequest()); // 400

        // Then: Request rejected
    }

    /**
     * TEST 5: PDF upload file size limit
     * Verifies oversized PDF is rejected
     */
    @Test
    void testPdfUploadFileSizeLimit() throws Exception {
        // Given: Oversized PDF (> 50MB)
        byte[] largeContent = new byte[51 * 1024 * 1024];
        MockMultipartFile largePdf = new MockMultipartFile(
            "file",
            "large.pdf",
            "application/pdf",
            largeContent
        );

        // When: Uploading oversized file
        mockMvc.perform(multipart("/pdf/upload")
                .file(largePdf)
                .header("Authorization", "Bearer valid-token"))
            .andExpect(status().isPayloadTooLarge()); // 413

        // Then: Request rejected
    }

    /**
     * TEST 6: PDF controller requires authentication
     * Verifies all endpoints require JWT token
     */
    @Test
    void testPdfControllerRequiresAuthentication() throws Exception {
        // Given: No authentication token
        // When: Uploading without token
        mockMvc.perform(multipart("/pdf/upload")
                .file(mockPdfFile))
            .andExpect(status().isUnauthorized()); // 401

        // Then: Should reject without authentication
    }

    /**
     * TEST 7: Get PDF question by ID
     * Verifies GET /pdf/{id} returns specific question
     */
    @Test
    void testGetPdfQuestionById() throws Exception {
        // Given: PDF question exists
        when(pdfQuestionService.getPdfQuestion("q-123"))
            .thenReturn(Map.of(
                "id", "q-123",
                "title", "Sample Question",
                "description", "Question from PDF"
            ));

        // When: Getting specific question
        mockMvc.perform(get("/pdf/q-123")
                .header("Authorization", "Bearer valid-token"))
            .andExpect(status().isOk()) // 200
            .andExpect(jsonPath("$.title").value("Sample Question"));

        // Then: Question returned
    }

    /**
     * TEST 8: Update PDF question metadata
     * Verifies PUT /pdf/{id} updates question details
     */
    @Test
    void testUpdatePdfQuestionMetadata() throws Exception {
        // Given: Update request
        Map<String, Object> updateData = new HashMap<>();
        updateData.put("title", "Updated Title");
        updateData.put("difficulty", "MEDIUM");

        when(pdfQuestionService.updatePdfQuestion("q-123", updateData))
            .thenReturn(Map.of("id", "q-123", "title", "Updated Title"));

        // When: Updating question
        mockMvc.perform(put("/pdf/q-123")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"title\":\"Updated Title\",\"difficulty\":\"MEDIUM\"}")
                .header("Authorization", "Bearer valid-token"))
            .andExpect(status().isOk()); // 200

        // Then: Question updated
    }

    /**
     * TEST 9: Batch delete PDF questions
     * Verifies deleting multiple questions at once
     */
    @Test
    void testBatchDeletePdfQuestions() throws Exception {
        // Given: Multiple question IDs to delete
        String[] ids = {"q-1", "q-2", "q-3"};

        when(pdfQuestionService.deletePdfQuestions(any()))
            .thenReturn(3);

        // When: Deleting multiple questions
        mockMvc.perform(delete("/pdf/batch")
                .contentType(MediaType.APPLICATION_JSON)
                .content("[\"q-1\",\"q-2\",\"q-3\"]")
                .header("Authorization", "Bearer valid-token"))
            .andExpect(status().isOk()); // 200

        // Then: Multiple questions deleted
    }

    /**
     * TEST 10: PDF question search
     * Verifies GET /pdf/search?query=term searches questions
     */
    @Test
    void testPdfQuestionSearch() throws Exception {
        // Given: Search term
        when(pdfQuestionService.searchPdfQuestions("binary"))
            .thenReturn(Arrays.asList(
                Map.of("id", "q-1", "title", "Binary Search"),
                Map.of("id", "q-2", "title", "Binary Tree")
            ));

        // When: Searching questions
        mockMvc.perform(get("/pdf/search?query=binary")
                .header("Authorization", "Bearer valid-token"))
            .andExpect(status().isOk()) // 200
            .andExpect(jsonPath("$", hasSize(2)));

        // Then: Matching questions returned
    }

    /**
     * TEST 11: PDF question pagination
     * Verifies pagination in question listing
     */
    @Test
    void testPdfQuestionPagination() throws Exception {
        // Given: Paginated question list
        when(pdfQuestionService.getPdfQuestionsPaged(0, 10))
            .thenReturn(Map.of(
                "questions", Arrays.asList(Map.of("id", "q-1")),
                "totalPages", 5,
                "currentPage", 0
            ));

        // When: Getting paginated questions
        mockMvc.perform(get("/pdf/questions?page=0&size=10")
                .header("Authorization", "Bearer valid-token"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.totalPages").value(5));

        // Then: Paginated results returned
    }

    /**
     * TEST 12: Extract multiple questions from single PDF
     * Verifies uploading PDF with multiple questions
     */
    @Test
    void testExtractMultipleQuestionsFromPdf() throws Exception {
        // Given: PDF with multiple questions
        when(pdfQuestionService.uploadAndParsePdf(any()))
            .thenReturn(Map.of(
                "questions", Arrays.asList(
                    Map.of("id", "q-1", "title", "Q1"),
                    Map.of("id", "q-2", "title", "Q2"),
                    Map.of("id", "q-3", "title", "Q3")
                ),
                "count", 3
            ));

        // When: Uploading PDF with multiple questions
        mockMvc.perform(multipart("/pdf/upload")
                .file(mockPdfFile)
                .header("Authorization", "Bearer valid-token"))
            .andExpect(status().isCreated()); // 201

        // Then: Multiple questions extracted
    }

    /**
     * TEST 13: PDF upload without file
     * Verifies missing file is rejected
     */
    @Test
    void testPdfUploadWithoutFile() throws Exception {
        // When: Uploading without file
        mockMvc.perform(multipart("/pdf/upload")
                .header("Authorization", "Bearer valid-token"))
            .andExpect(status().isBadRequest()); // 400

        // Then: Request rejected
    }

    /**
     * TEST 14: Get PDF question not found
     * Verifies 404 when question doesn't exist
     */
    @Test
    void testGetPdfQuestionNotFound() throws Exception {
        // Given: Non-existent question
        when(pdfQuestionService.getPdfQuestion("invalid-id"))
            .thenReturn(null);

        // When: Getting non-existent question
        mockMvc.perform(get("/pdf/invalid-id")
                .header("Authorization", "Bearer valid-token"))
            .andExpect(status().isNotFound()); // 404

        // Then: 404 returned
    }

    /**
     * TEST 15: Export PDF questions
     * Verifies exporting questions to file format
     */
    @Test
    void testExportPdfQuestions() throws Exception {
        // Given: Export request
        when(pdfQuestionService.exportPdfQuestions(any()))
            .thenReturn("exported_questions.csv".getBytes());

        // When: Exporting questions
        mockMvc.perform(get("/pdf/export?format=csv")
                .header("Authorization", "Bearer valid-token"))
            .andExpect(status().isOk()) // 200
            .andExpect(content().contentType("text/csv"));

        // Then: Export file returned
    }

    /**
     * TEST 16: Duplicate PDF question detection
     * Verifies detection of duplicate uploads
     */
    @Test
    void testDuplicatePdfQuestionDetection() throws Exception {
        // Given: Duplicate PDF upload
        when(pdfQuestionService.uploadAndParsePdf(any()))
            .thenThrow(new IllegalArgumentException("PDF already uploaded"));

        // When: Uploading duplicate
        mockMvc.perform(multipart("/pdf/upload")
                .file(mockPdfFile)
                .header("Authorization", "Bearer valid-token"))
            .andExpect(status().isConflict()); // 409

        // Then: Duplicate rejected
    }
}
