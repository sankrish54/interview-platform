package com.interviewai.scoring.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.interviewai.scoring.entity.CustomQuestion;
import com.interviewai.scoring.repository.CustomQuestionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class PdfQuestionService {

    private final OpenAiClient openAiClient;
    private final CustomQuestionRepository customQuestionRepository;
    private final ObjectMapper objectMapper;

    // ── Upload & Parse ────────────────────────────────────────────────────

    /**
     * Accepts a PDF file, extracts its text, sends it to Gemini to parse
     * Q&A pairs into structured JSON, and persists them to the DB.
     *
     * @return number of questions successfully extracted and saved
     */
    public Map<String, Object> processPdf(MultipartFile file) throws IOException {
        String filename = file.getOriginalFilename();
        log.info("Processing PDF: {} ({} bytes)", filename, file.getSize());

        // 1. Extract raw text from PDF using Apache PDFBox
        String rawText = extractText(file);
        if (rawText == null || rawText.isBlank()) {
            throw new IllegalArgumentException("Could not extract any text from the PDF. Make sure it is not a scanned image-only PDF.");
        }
        log.info("Extracted {} characters from PDF: {}", rawText.length(), filename);

        // 2. Chunk text if very large (Gemini context limit)
        List<String> chunks = chunkText(rawText, 8000);
        log.info("Split into {} chunks for Gemini parsing", chunks.size());

        // 3. For each chunk, ask Gemini to extract Q&A pairs as JSON
        List<CustomQuestion> allExtracted = new ArrayList<>();
        for (int i = 0; i < chunks.size(); i++) {
            log.info("Parsing chunk {}/{}", i + 1, chunks.size());
            List<CustomQuestion> chunkQuestions = parseChunkWithGemini(chunks.get(i), filename);
            allExtracted.addAll(chunkQuestions);
        }

        if (allExtracted.isEmpty()) {
            return Map.of(
                "status", "warning",
                "message", "No Q&A pairs could be extracted. The PDF may not contain question-answer content.",
                "count", 0,
                "filename", filename
            );
        }

        // 4. Remove duplicates within this upload (by title)
        List<CustomQuestion> deduped = deduplicateByTitle(allExtracted);

        // 5. Persist to DB
        List<CustomQuestion> saved = customQuestionRepository.saveAll(deduped);
        log.info("Saved {} questions from PDF: {}", saved.size(), filename);

        return Map.of(
            "status", "success",
            "message", String.format("Extracted and saved %d questions from '%s'", saved.size(), filename),
            "count", saved.size(),
            "filename", filename,
            "questions", saved.stream().map(q -> Map.of(
                "id",           q.getId(),
                "title",        q.getTitle(),
                "questionType", q.getQuestionType(),
                "difficulty",   q.getDifficulty(),
                "category",     q.getCategory(),
                "tags",         q.getTags() != null ? q.getTags() : ""
            )).collect(Collectors.toList())
        );
    }

    // ── PDFBox text extraction ────────────────────────────────────────────

    private String extractText(MultipartFile file) throws IOException {
        try (PDDocument doc = Loader.loadPDF(new org.apache.pdfbox.io.RandomAccessReadBuffer(file.getInputStream()))) {
            PDFTextStripper stripper = new PDFTextStripper();
            stripper.setSortByPosition(true);
            return stripper.getText(doc);
        }
    }

    /** Split large text into overlapping chunks so Q&A pairs aren't cut across boundaries */
    private List<String> chunkText(String text, int maxChars) {
        if (text.length() <= maxChars) return List.of(text);
        List<String> chunks = new ArrayList<>();
        int start = 0;
        while (start < text.length()) {
            int end = Math.min(start + maxChars, text.length());
            // Try to break at a paragraph boundary
            if (end < text.length()) {
                int lastNewline = text.lastIndexOf("\n\n", end);
                if (lastNewline > start + maxChars / 2) end = lastNewline;
            }
            chunks.add(text.substring(start, end));
            start = end;
        }
        return chunks;
    }

    // ── Gemini parsing ───────────────────────────────────────────────────

    private List<CustomQuestion> parseChunkWithGemini(String textChunk, String filename) {
        String prompt = buildParsePrompt(textChunk);
        try {
            String raw = openAiClient.generateRaw(prompt, 8192).block();
            if (raw == null || raw.isBlank()) return List.of();
            return parseGeminiResponse(raw, filename);
        } catch (Exception e) {
            log.error("Gemini parsing failed for chunk: {}", e.getMessage());
            return List.of();
        }
    }

    private String buildParsePrompt(String text) {
        return """
            You are an expert technical interview question extractor.
            
            Below is raw text extracted from a PDF of interview questions and answers.
            Extract ALL question-answer pairs from this text and return them as a JSON array.
            
            Rules:
            - Extract EVERY question you find, including partial ones
            - If there is no clear answer, use a short description based on the question context
            - Classify each as "CODING" (algorithm/code problems) or "THEORY" (conceptual questions)
            - Set difficulty: "EASY", "MEDIUM", or "HARD" based on complexity
            - Set category to one of: CODING, DESIGN, JAVA, SPRING, KAFKA, MICROSERVICES, BEHAVIORAL, DSA, GENERAL
            - Tags: comma-separated keywords (3-6 tags max)
            - Hints: 1-2 short hints (can be empty array if none)
            - Keep description concise but complete (max 400 words)
            - Preserve code snippets in description using markdown backticks
            
            Return ONLY a valid JSON array — no markdown, no explanation:
            [
              {
                "title": "Short question title (max 100 chars)",
                "description": "Full question text with context and sub-points",
                "questionType": "THEORY",
                "difficulty": "MEDIUM",
                "category": "SPRING",
                "tags": "spring,beans,ioc",
                "hints": ["Think about the Spring container lifecycle", "Consider @Lazy"]
              }
            ]
            
            Raw PDF text:
            """ + text;
    }

    @SuppressWarnings("unchecked")
    private List<CustomQuestion> parseGeminiResponse(String raw, String filename) {
        try {
            String json = raw.trim();
            // Strip markdown fences
            if (json.startsWith("```")) {
                json = json.replaceAll("^```[a-zA-Z]*\\n?", "").replaceAll("```$", "").trim();
            }
            int start = json.indexOf('[');
            int end   = json.lastIndexOf(']');
            if (start == -1 || end == -1) {
                log.warn("No JSON array in Gemini response for PDF parse");
                return List.of();
            }
            json = json.substring(start, end + 1);

            List<Map<String, Object>> items = objectMapper.readValue(
                json, new TypeReference<List<Map<String, Object>>>() {}
            );

            return items.stream()
                .filter(item -> item.get("title") != null && !String.valueOf(item.get("title")).isBlank())
                .map(item -> toEntity(item, filename))
                .collect(Collectors.toList());

        } catch (Exception e) {
            log.error("Failed to parse Gemini PDF response: {}", e.getMessage());
            return List.of();
        }
    }

    private CustomQuestion toEntity(Map<String, Object> item, String filename) {
        CustomQuestion q = new CustomQuestion();
        q.setTitle(truncate(String.valueOf(item.getOrDefault("title", "Untitled Question")), 300));
        q.setDescription(String.valueOf(item.getOrDefault("description", "")));
        q.setQuestionType(truncate(String.valueOf(item.getOrDefault("questionType", "THEORY")).toUpperCase(), 20));
        q.setDifficulty(truncate(String.valueOf(item.getOrDefault("difficulty", "MEDIUM")).toUpperCase(), 20));
        q.setCategory(truncate(String.valueOf(item.getOrDefault("category", "GENERAL")).toUpperCase(), 50));
        q.setTags(truncate(String.valueOf(item.getOrDefault("tags", "")), 500));
        q.setSourceFile(truncate(filename != null ? filename : "unknown.pdf", 300));

        // Hints: can be a List or a String
        Object hintsObj = item.get("hints");
        if (hintsObj instanceof List<?> hintList) {
            q.setHints(hintList.stream().map(Object::toString).collect(Collectors.joining(" | ")));
        } else if (hintsObj != null) {
            q.setHints(String.valueOf(hintsObj));
        }
        return q;
    }

    private static String truncate(String s, int maxLen) {
        if (s == null) return "";
        return s.length() <= maxLen ? s : s.substring(0, maxLen);
    }

    private List<CustomQuestion> deduplicateByTitle(List<CustomQuestion> questions) {
        Set<String> seen = new HashSet<>();
        return questions.stream()
            .filter(q -> seen.add(q.getTitle().toLowerCase().trim()))
            .collect(Collectors.toList());
    }

    // ── Query helpers for session planning ───────────────────────────────

    /** Returns N random questions from the DB, optionally filtered by category */
    public List<CustomQuestion> getRandomQuestions(int n, String category) {
        if (n <= 0) return List.of();
        if (category == null || category.isBlank() || "ALL".equalsIgnoreCase(category)) {
            return customQuestionRepository.findRandomN(n);
        }
        return customQuestionRepository.findRandomNByCategory(category, n);
    }

    public List<CustomQuestion> getAll() {
        return customQuestionRepository.findAll();
    }

    public List<String> getSourceFiles() {
        return customQuestionRepository.findAllSourceFiles();
    }

    public long countBySource(String filename) {
        return customQuestionRepository.countBySourceFile(filename);
    }

    public void deleteBySourceFile(String filename) {
        List<CustomQuestion> toDelete = customQuestionRepository.findBySourceFile(filename);
        customQuestionRepository.deleteAll(toDelete);
        log.info("Deleted {} questions from source: {}", toDelete.size(), filename);
    }
}
