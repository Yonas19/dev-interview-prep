-- Users are managed by Supabase Auth
-- This extends with app-specific data

CREATE TABLE IF NOT EXISTS question_sets (
  id          SERIAL PRIMARY KEY,
  user_id     UUID NOT NULL,
  topic       TEXT NOT NULL,
  difficulty  TEXT NOT NULL CHECK (difficulty IN ('junior','mid','senior')),
  questions   JSONB NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS practice_log (
  id              SERIAL PRIMARY KEY,
  user_id         UUID NOT NULL,
  question_set_id INTEGER REFERENCES question_sets(id) ON DELETE CASCADE,
  question_index  INTEGER NOT NULL,
  practiced_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS question_bank (
  id          SERIAL PRIMARY KEY,
  topic       TEXT NOT NULL,
  difficulty  TEXT NOT NULL,
  questions   JSONB NOT NULL,
  refreshed_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cache (
  cache_key   TEXT PRIMARY KEY,
  value       JSONB NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_question_sets_user ON question_sets(user_id);
CREATE INDEX IF NOT EXISTS idx_practice_log_user ON practice_log(user_id);
CREATE INDEX IF NOT EXISTS idx_cache_expires ON cache(expires_at);
