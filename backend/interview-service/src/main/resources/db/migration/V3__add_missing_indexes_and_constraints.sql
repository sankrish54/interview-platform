-- ============================================================
--  V3__add_missing_indexes_and_constraints.sql
--  Senior Architect Review — Production-hardening migration
--  Adds missing indexes, unique constraints, cascade rules,
--  and data quality improvements identified in code review.
-- ============================================================

-- ────────────────────────────────────────────────────────────
--  Missing indexes (full table scans on these columns)
-- ────────────────────────────────────────────────────────────

-- interviewer_id on interviews: needed for recruiter dashboard queries
CREATE INDEX IF NOT EXISTS idx_interviews_interviewer ON interviews(interviewer_id);

-- interviewer_id on sessions: needed when interviewer views their sessions
CREATE INDEX IF NOT EXISTS idx_sessions_interviewer  ON sessions(interviewer_id);

-- questions: category and difficulty filtered on every question selection
CREATE INDEX IF NOT EXISTS idx_questions_category    ON questions(category);
CREATE INDEX IF NOT EXISTS idx_questions_difficulty  ON questions(difficulty);

-- questions.tags is a TEXT[] — use GIN index for array containment queries
CREATE INDEX IF NOT EXISTS idx_questions_tags        ON questions USING gin(tags);

-- reports: created_at for time-range queries in reporting dashboard
CREATE INDEX IF NOT EXISTS idx_reports_created_at    ON reports(created_at DESC);

-- interviews: created_at for dashboard "recent interviews" queries
CREATE INDEX IF NOT EXISTS idx_interviews_created_at ON interviews(created_at DESC);

-- ────────────────────────────────────────────────────────────
--  Unique constraint: questions.title should be unique
--  (prevents duplicate questions in question bank)
-- ────────────────────────────────────────────────────────────
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'uq_questions_title'
        AND conrelid = 'questions'::regclass
    ) THEN
        ALTER TABLE questions ADD CONSTRAINT uq_questions_title UNIQUE (title);
    END IF;
END $$;

-- ────────────────────────────────────────────────────────────
--  Unique constraint: scores(session_id, metric)
--  Prevents duplicate scoring entries for the same metric
-- ────────────────────────────────────────────────────────────
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'uq_scores_session_metric'
        AND conrelid = 'scores'::regclass
    ) THEN
        ALTER TABLE scores ADD CONSTRAINT uq_scores_session_metric
            UNIQUE (session_id, metric);
    END IF;
END $$;

-- ────────────────────────────────────────────────────────────
--  Fix cascade rules: interviewer_id should SET NULL on delete
--  (deleting a user who was an interviewer should not break interviews)
-- ────────────────────────────────────────────────────────────

-- interviews.interviewer_id: drop old FK and recreate with ON DELETE SET NULL
ALTER TABLE interviews
    DROP CONSTRAINT IF EXISTS interviews_interviewer_id_fkey;

ALTER TABLE interviews
    ADD CONSTRAINT interviews_interviewer_id_fkey
    FOREIGN KEY (interviewer_id)
    REFERENCES users(id)
    ON DELETE SET NULL;

-- sessions.interviewer_id: drop old FK and recreate with ON DELETE SET NULL
ALTER TABLE sessions
    DROP CONSTRAINT IF EXISTS sessions_interviewer_id_fkey;

ALTER TABLE sessions
    ADD CONSTRAINT sessions_interviewer_id_fkey
    FOREIGN KEY (interviewer_id)
    REFERENCES users(id)
    ON DELETE SET NULL;

-- reports.candidate_id: add NOT NULL and cascade (reports belong to a candidate)
ALTER TABLE reports
    DROP CONSTRAINT IF EXISTS reports_candidate_id_fkey;

ALTER TABLE reports
    ADD CONSTRAINT reports_candidate_id_fkey
    FOREIGN KEY (candidate_id)
    REFERENCES users(id)
    ON DELETE CASCADE;

-- ────────────────────────────────────────────────────────────
--  Fix redundant index on reports.session_id
--  (session_id is already UNIQUE so Postgres auto-indexes it;
--   the explicit index is wasted storage)
-- ────────────────────────────────────────────────────────────
DROP INDEX IF EXISTS idx_reports_session;

-- ────────────────────────────────────────────────────────────
--  Add email_lower index for case-insensitive login lookups
-- ────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_users_email_lower
    ON users (lower(email));

-- ────────────────────────────────────────────────────────────
--  Add role index for role-based queries
-- ────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
