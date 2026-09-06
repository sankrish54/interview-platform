-- ============================================================
--  V1__init_schema.sql
--  Mock Interview Platform — Initial Flyway Migration
--  Matches JPA entity column names exactly
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ────────────────────────────────────────────────────────────
--  USERS  (auth-service)
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
    id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email         TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name     TEXT NOT NULL,
    role          TEXT NOT NULL DEFAULT 'CANDIDATE',
    avatar_url    TEXT,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ────────────────────────────────────────────────────────────
--  QUESTIONS  (interview-service question bank)
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS questions (
    id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title         TEXT NOT NULL,
    description   TEXT NOT NULL,
    difficulty    TEXT NOT NULL DEFAULT 'MEDIUM',
    category      TEXT NOT NULL DEFAULT 'CODING',
    tags          TEXT[],
    test_cases    JSONB,
    starter_code  TEXT,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ────────────────────────────────────────────────────────────
--  INTERVIEWS  (interview-service)
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS interviews (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    candidate_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    interviewer_id  UUID REFERENCES users(id),
    mode            TEXT NOT NULL DEFAULT 'AI',
    type            TEXT NOT NULL DEFAULT 'CODING',
    status          TEXT NOT NULL DEFAULT 'SCHEDULED',
    time_limit_min  INTEGER NOT NULL DEFAULT 45,
    scheduled_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ────────────────────────────────────────────────────────────
--  SESSIONS  (session-service)
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS sessions (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    interview_id    UUID NOT NULL REFERENCES interviews(id) ON DELETE CASCADE,
    candidate_id    UUID NOT NULL REFERENCES users(id),
    interviewer_id  UUID REFERENCES users(id),
    status          TEXT NOT NULL DEFAULT 'ACTIVE',
    jitsi_room      TEXT,
    code_snapshot   TEXT,
    language        TEXT NOT NULL DEFAULT 'java',
    started_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ended_at        TIMESTAMPTZ
);

-- ────────────────────────────────────────────────────────────
--  SCORES  (scoring-service)
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS scores (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id  UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    metric      TEXT NOT NULL,
    value       NUMERIC(5,2) NOT NULL,
    max_value   NUMERIC(5,2) NOT NULL DEFAULT 100,
    weight      NUMERIC(4,2) NOT NULL,
    notes       TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ────────────────────────────────────────────────────────────
--  REPORTS  (reporting-service)
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS reports (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id      UUID NOT NULL UNIQUE REFERENCES sessions(id) ON DELETE CASCADE,
    candidate_id    UUID REFERENCES users(id),
    total_score     NUMERIC(5,2) NOT NULL DEFAULT 0,
    summary         TEXT,
    recommendations JSONB,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ────────────────────────────────────────────────────────────
--  INDEXES
-- ────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_interviews_candidate   ON interviews(candidate_id);
CREATE INDEX IF NOT EXISTS idx_interviews_status      ON interviews(status);
CREATE INDEX IF NOT EXISTS idx_sessions_interview     ON sessions(interview_id);
CREATE INDEX IF NOT EXISTS idx_sessions_candidate     ON sessions(candidate_id);
CREATE INDEX IF NOT EXISTS idx_sessions_status        ON sessions(status);
CREATE INDEX IF NOT EXISTS idx_scores_session         ON scores(session_id);
CREATE INDEX IF NOT EXISTS idx_reports_session        ON reports(session_id);
CREATE INDEX IF NOT EXISTS idx_reports_candidate      ON reports(candidate_id);
