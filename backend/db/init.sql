-- ============================================================
--  Mock Interview Platform — PostgreSQL Schema (init.sql)
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ──────────────────────────────────────────────────────────
--  USERS
-- ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
    id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email         TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name     TEXT NOT NULL,
    role          TEXT NOT NULL DEFAULT 'CANDIDATE', -- CANDIDATE | INTERVIEWER | ADMIN
    avatar_url    TEXT,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ──────────────────────────────────────────────────────────
--  QUESTIONS (bank)
-- ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS questions (
    id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title         TEXT NOT NULL,
    description   TEXT NOT NULL,
    difficulty    TEXT NOT NULL, -- EASY | MEDIUM | HARD
    category      TEXT NOT NULL, -- CODING | DESIGN | BEHAVIORAL
    tags          TEXT[],
    test_cases    JSONB,         -- [{input, expected_output, is_hidden}]
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ──────────────────────────────────────────────────────────
--  INTERVIEWS
-- ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS interviews (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    candidate_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    interviewer_id  UUID REFERENCES users(id),
    mode            TEXT NOT NULL DEFAULT 'AI',  -- AI | PEER
    type            TEXT NOT NULL DEFAULT 'CODING', -- CODING | DESIGN | MIXED
    status          TEXT NOT NULL DEFAULT 'SCHEDULED', -- SCHEDULED | IN_PROGRESS | COMPLETED | CANCELLED
    time_limit_min  INTEGER NOT NULL DEFAULT 45,
    scheduled_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ──────────────────────────────────────────────────────────
--  SESSIONS (runtime state of an interview)
-- ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS sessions (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    interview_id    UUID NOT NULL REFERENCES interviews(id) ON DELETE CASCADE,
    start_time      TIMESTAMPTZ,
    end_time        TIMESTAMPTZ,
    jitsi_room_id   TEXT,
    recording_url   TEXT,
    status          TEXT NOT NULL DEFAULT 'PENDING', -- PENDING | ACTIVE | ENDED
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ──────────────────────────────────────────────────────────
--  SESSION_QUESTIONS (which questions assigned to session)
-- ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS session_questions (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id  UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    question_id UUID NOT NULL REFERENCES questions(id),
    order_num   INTEGER NOT NULL DEFAULT 0,
    allocated_min INTEGER NOT NULL DEFAULT 30
);

-- ──────────────────────────────────────────────────────────
--  ANSWERS (candidate code/design submissions)
-- ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS answers (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id      UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    question_id     UUID NOT NULL REFERENCES questions(id),
    code            TEXT,
    language        TEXT DEFAULT 'java',
    whiteboard_data JSONB,  -- Excalidraw JSON export
    submitted_at    TIMESTAMPTZ DEFAULT NOW(),
    execution_result JSONB  -- Judge0 response: {stdout, stderr, status, time, memory}
);

-- ──────────────────────────────────────────────────────────
--  TRANSCRIPTS
-- ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS transcripts (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id      UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    speaker         TEXT NOT NULL, -- CANDIDATE | INTERVIEWER | AI
    content         TEXT NOT NULL,
    timestamp_ms    BIGINT NOT NULL,  -- ms from session start
    filler_words    TEXT[],           -- detected filler words in this segment
    confidence      NUMERIC(4,2)      -- ASR confidence 0-1
);

-- ──────────────────────────────────────────────────────────
--  SCORES (per metric per session)
-- ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS scores (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id  UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    metric      TEXT NOT NULL,  -- code_correctness | code_quality | communication | confidence | timeliness
    value       NUMERIC(5,2),
    max_value   NUMERIC(5,2) DEFAULT 100,
    weight      NUMERIC(4,2),
    notes       TEXT,
    computed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ──────────────────────────────────────────────────────────
--  REPORTS
-- ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS reports (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id      UUID NOT NULL UNIQUE REFERENCES sessions(id) ON DELETE CASCADE,
    total_score     NUMERIC(5,2),
    summary         TEXT,
    recommendations TEXT[],
    data            JSONB,  -- full structured report
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ──────────────────────────────────────────────────────────
--  REFRESH TOKENS
-- ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS refresh_tokens (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token       TEXT NOT NULL UNIQUE,
    expires_at  TIMESTAMPTZ NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ──────────────────────────────────────────────────────────
--  INDEXES
-- ──────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_interviews_candidate ON interviews(candidate_id);
CREATE INDEX IF NOT EXISTS idx_sessions_interview ON sessions(interview_id);
CREATE INDEX IF NOT EXISTS idx_answers_session ON answers(session_id);
CREATE INDEX IF NOT EXISTS idx_transcripts_session ON transcripts(session_id);
CREATE INDEX IF NOT EXISTS idx_scores_session ON scores(session_id);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user ON refresh_tokens(user_id);

-- ──────────────────────────────────────────────────────────
--  SEED DATA — sample questions
-- ──────────────────────────────────────────────────────────
INSERT INTO questions (title, description, difficulty, category, tags, test_cases) VALUES
(
  'Two Sum',
  'Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target.',
  'EASY',
  'CODING',
  ARRAY['arrays', 'hash-map', 'java'],
  '[{"input": "[2,7,11,15]\n9", "expected_output": "[0,1]", "is_hidden": false}, {"input": "[3,2,4]\n6", "expected_output": "[1,2]", "is_hidden": true}]'::jsonb
),
(
  'Design a URL Shortener',
  'Design a system like bit.ly. Consider scale: 100M new URLs/day, 10B reads/day. Discuss: data model, caching, redirects, analytics.',
  'MEDIUM',
  'DESIGN',
  ARRAY['system-design', 'caching', 'databases', 'distributed-systems'],
  NULL
),
(
  'LRU Cache',
  'Design a data structure that follows the constraints of a Least Recently Used (LRU) cache. Implement the LRUCache class with get and put methods.',
  'MEDIUM',
  'CODING',
  ARRAY['linked-list', 'hash-map', 'design', 'java'],
  '[{"input": "LRUCache(2)\nput(1,1)\nput(2,2)\nget(1)\nput(3,3)\nget(2)\nput(4,4)\nget(1)\nget(3)\nget(4)", "expected_output": "1\n-1\n-1\n3\n4", "is_hidden": false}]'::jsonb
),
(
  'Design Kafka-like Message Queue',
  'Design a distributed message queue system with high throughput and fault tolerance. Discuss producers, consumers, partitioning, replication, and offset management.',
  'HARD',
  'DESIGN',
  ARRAY['kafka', 'distributed-systems', 'message-queue', 'system-design'],
  NULL
),
(
  'Spring Boot Microservice — Rate Limiter',
  'Implement a token-bucket rate limiter in a Spring Boot service using Redis. The limiter should allow 100 requests/minute per user. Write the filter and configuration.',
  'HARD',
  'CODING',
  ARRAY['spring-boot', 'redis', 'rate-limiting', 'java'],
  '[{"input": "userId=user1, 101 requests in 60s", "expected_output": "First 100: 200 OK, 101st: 429 Too Many Requests", "is_hidden": false}]'::jsonb
)
ON CONFLICT DO NOTHING;

-- Custom questions table
CREATE TABLE IF NOT EXISTS custom_questions (
    id            BIGSERIAL PRIMARY KEY,
    title         VARCHAR(300) NOT NULL,
    description   TEXT NOT NULL,
    question_type VARCHAR(20) NOT NULL DEFAULT 'THEORY',
    difficulty    VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',
    category      VARCHAR(50) NOT NULL DEFAULT 'GENERAL',
    tags          VARCHAR(500),
    hints         TEXT,
    answer        TEXT,
    source_file   VARCHAR(300),
    created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_cq_category   ON custom_questions(category);
CREATE INDEX IF NOT EXISTS idx_cq_difficulty ON custom_questions(difficulty);
CREATE INDEX IF NOT EXISTS idx_cq_source     ON custom_questions(source_file);

