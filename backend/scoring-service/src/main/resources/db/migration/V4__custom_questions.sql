-- V4: Add custom_questions table for PDF-uploaded and domain-custom questions
CREATE TABLE IF NOT EXISTS custom_questions (
    id            BIGSERIAL PRIMARY KEY,
    title         VARCHAR(300) NOT NULL,
    description   TEXT NOT NULL,
    question_type VARCHAR(20) NOT NULL DEFAULT 'THEORY',
    difficulty    VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',
    category      VARCHAR(50) NOT NULL DEFAULT 'GENERAL',
    tags          VARCHAR(500),
    hints         TEXT,
    source_file   VARCHAR(300),
    created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_cq_category   ON custom_questions(category);
CREATE INDEX IF NOT EXISTS idx_cq_difficulty ON custom_questions(difficulty);
CREATE INDEX IF NOT EXISTS idx_cq_source     ON custom_questions(source_file);
