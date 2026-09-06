-- ============================================================
--  V3__demo_users.sql
--  Insert demo and admin users for local development
--  Passwords:
--    demo@interviewai.dev  → demo1234
--    admin@interviewai.dev → Admin@123
-- ============================================================

INSERT INTO users (id, email, full_name, password_hash, role, created_at, updated_at)
VALUES
  (
    gen_random_uuid(),
    'demo@interviewai.dev',
    'Demo Candidate',
    '$2b$10$Z8Y.7YWjPz.m.h1AOno6wey9vS9fbDSzyaM2WAwtfa06zTULLGX7i',
    'CANDIDATE',
    NOW(),
    NOW()
  ),
  (
    gen_random_uuid(),
    'admin@interviewai.dev',
    'Admin User',
    '$2b$10$TqKRLV6skYhb1c8hPaSvvu4GkM1JjzA0cO3lkOuyNmMinoyW8oBpW',
    'ADMIN',
    NOW(),
    NOW()
  )
ON CONFLICT (email) DO UPDATE
  SET
    password_hash = EXCLUDED.password_hash,
    full_name     = EXCLUDED.full_name,
    role          = EXCLUDED.role,
    updated_at    = NOW();
