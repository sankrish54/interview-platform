package com.interviewai.scoring.controller;

import com.interviewai.scoring.entity.CustomQuestion;
import com.interviewai.scoring.service.PdfQuestionService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/scoring/pdf")
@RequiredArgsConstructor
@Slf4j
public class PdfQuestionController {

    private final PdfQuestionService pdfQuestionService;

    // ── Admin: Upload a PDF ───────────────────────────────────────────────

    /**
     * POST /scoring/pdf/upload
     * Candidate or Admin uploads a PDF of Q&A pairs. Ingests into practice bank.
     */
    @PreAuthorize("hasAnyRole('ADMIN', 'CANDIDATE')")
    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Map<String, Object>> uploadPdf(
            @RequestParam("file") MultipartFile file) {

        if (file.isEmpty()) {
            return ResponseEntity.badRequest()
                .body(Map.of("error", "No file provided", "status", "error"));
        }

        String filename = file.getOriginalFilename() != null ? file.getOriginalFilename() : "unknown.pdf";
        if (!filename.toLowerCase().endsWith(".pdf")) {
            return ResponseEntity.badRequest()
                .body(Map.of("error", "Only PDF files are accepted", "status", "error"));
        }

        if (file.getSize() > 20 * 1024 * 1024) { // 20 MB limit
            return ResponseEntity.badRequest()
                .body(Map.of("error", "PDF too large (max 20 MB)", "status", "error"));
        }

        try {
            Map<String, Object> result = pdfQuestionService.processPdf(file);
            return ResponseEntity.ok(result);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest()
                .body(Map.of("error", e.getMessage(), "status", "error"));
        } catch (Exception e) {
            log.error("PDF upload failed", e);
            return ResponseEntity.internalServerError()
                .body(Map.of("error", "Failed to process PDF: " + e.getMessage(), "status", "error"));
        }
    }

    // ── List all uploaded PDFs ────────────────────────────────────────────

    @GetMapping("/sources")
    public ResponseEntity<List<Map<String, Object>>> listSources() {
        List<String> files = pdfQuestionService.getSourceFiles();
        List<Map<String, Object>> result = files.stream()
            .map(f -> Map.of(
                "filename", (Object) f,
                "count",    pdfQuestionService.countBySource(f)
            ))
            .collect(Collectors.toList());
        return ResponseEntity.ok(result);
    }

    // ── List all questions in the bank ────────────────────────────────────

    @GetMapping("/questions")
    public ResponseEntity<List<Map<String, Object>>> listQuestions(
            @RequestParam(defaultValue = "") String category) {

        List<CustomQuestion> questions = category.isBlank()
            ? pdfQuestionService.getAll()
            : pdfQuestionService.getRandomQuestions(100, category);

        List<Map<String, Object>> result = questions.stream()
            .map(q -> Map.<String, Object>of(
                "id",           q.getId(),
                "title",        q.getTitle(),
                "description",  q.getDescription(),
                "questionType", q.getQuestionType(),
                "difficulty",   q.getDifficulty(),
                "category",     q.getCategory(),
                "tags",         q.getTags() != null ? q.getTags() : "",
                "hints",        q.getHints() != null ? q.getHints() : "",
                "sourceFile",   q.getSourceFile() != null ? q.getSourceFile() : ""
            ))
            .collect(Collectors.toList());

        return ResponseEntity.ok(result);
    }

    // ── Session integration: random sample for session building ──────────

    /**
     * GET /scoring/pdf/session-questions?n=3&category=SPRING
     * Called by the frontend during session init to get random PDF questions.
     */
    @GetMapping("/session-questions")
    public ResponseEntity<Map<String, Object>> getSessionQuestions(
            @RequestParam(defaultValue = "3")  int    n,
            @RequestParam(defaultValue = "ALL") String category) {

        List<CustomQuestion> questions = pdfQuestionService.getRandomQuestions(n, category);

        List<Map<String, Object>> mapped = questions.stream()
            .map(q -> {
                List<String> hints = q.getHints() != null && !q.getHints().isBlank()
                    ? List.of(q.getHints().split("\\s*(\\||;|\\n)\\s*"))
                    : List.of();
                List<String> tags = q.getTags() != null && !q.getTags().isBlank()
                    ? List.of(q.getTags().split(","))
                    : List.of();
                Map<String, Object> item = new HashMap<>();
                item.put("id",           "pdf-" + q.getId());
                item.put("title",        q.getTitle());
                item.put("description",  q.getDescription());
                item.put("questionType", q.getQuestionType());
                item.put("difficulty",   q.getDifficulty());
                item.put("category",     q.getCategory());
                item.put("tags",         tags);
                item.put("hints",        hints);
                item.put("testCases",    List.of());
                item.put("answer",       q.getAnswer() != null ? q.getAnswer() : "");
                item.put("source",       "PDF");
                return item;
            })
            .collect(Collectors.toList());

        return ResponseEntity.ok(Map.of(
            "questions", mapped,
            "count",     mapped.size(),
            "category",  category
        ));
    }

    // ── Delete a source PDF's questions ──────────────────────────────────

    @PreAuthorize("hasRole('ADMIN')")
    @DeleteMapping("/sources/{filename}")
    public ResponseEntity<Map<String, Object>> deleteSource(@PathVariable String filename) {
        long countBefore = pdfQuestionService.countBySource(filename);
        pdfQuestionService.deleteBySourceFile(filename);
        return ResponseEntity.ok(Map.of(
            "deleted",  countBefore,
            "filename", filename,
            "status",   "success"
        ));
    }
}
