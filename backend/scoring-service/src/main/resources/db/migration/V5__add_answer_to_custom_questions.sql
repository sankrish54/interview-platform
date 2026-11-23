-- V5: Add answer column to custom_questions table for AI evaluation and scoring
ALTER TABLE custom_questions ADD COLUMN IF NOT EXISTS answer TEXT;
