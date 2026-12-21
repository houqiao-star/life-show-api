CREATE TABLE IF NOT EXISTS career_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  total_points INTEGER NOT NULL DEFAULT 0,
  available_points INTEGER NOT NULL DEFAULT 0,
  streak_days INTEGER NOT NULL DEFAULT 0,
  last_active_date DATE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS career_progress (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  stage_key VARCHAR(64) NOT NULL,
  task_key VARCHAR(96) NOT NULL,
  progress_value NUMERIC(5,2) NOT NULL DEFAULT 0,
  duration_minutes INTEGER NOT NULL DEFAULT 0,
  source VARCHAR(32) NOT NULL DEFAULT 'app',
  note VARCHAR(500) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, task_key)
);

CREATE INDEX IF NOT EXISTS idx_career_progress_user ON career_progress(user_id);

CREATE TABLE IF NOT EXISTS career_events (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  device_id BIGINT,
  event_key VARCHAR(128) NOT NULL,
  stage_key VARCHAR(64) NOT NULL,
  task_key VARCHAR(96) NOT NULL,
  progress_before NUMERIC(5,2) NOT NULL DEFAULT 0,
  progress_after NUMERIC(5,2) NOT NULL DEFAULT 0,
  duration_minutes INTEGER NOT NULL DEFAULT 0,
  points_earned INTEGER NOT NULL DEFAULT 0,
  source VARCHAR(32) NOT NULL DEFAULT 'app',
  note VARCHAR(500) NOT NULL DEFAULT '',
  occurred_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, event_key)
);

CREATE INDEX IF NOT EXISTS idx_career_events_user_time ON career_events(user_id, occurred_at DESC);

CREATE TABLE IF NOT EXISTS career_assessment_attempts (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  stage_key VARCHAR(64) NOT NULL,
  score INTEGER NOT NULL,
  passed BOOLEAN NOT NULL DEFAULT FALSE,
  answers_json TEXT NOT NULL DEFAULT '[]',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_career_assessment_user_stage ON career_assessment_attempts(user_id, stage_key, score DESC);

CREATE TABLE IF NOT EXISTS career_user_badges (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  badge_key VARCHAR(64) NOT NULL,
  awarded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, badge_key)
);

CREATE TABLE IF NOT EXISTS career_device_tokens (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  device_name VARCHAR(120) NOT NULL DEFAULT 'C#上位机',
  token_hash CHAR(64) NOT NULL UNIQUE,
  token_prefix VARCHAR(16) NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  last_seen_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_career_device_tokens_user ON career_device_tokens(user_id);

CREATE TABLE IF NOT EXISTS career_redemptions (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reward_key VARCHAR(64) NOT NULL,
  reward_title VARCHAR(160) NOT NULL,
  reward_type VARCHAR(40) NOT NULL,
  points_cost INTEGER NOT NULL,
  money_amount NUMERIC(12,2),
  action VARCHAR(16),
  status VARCHAR(40) NOT NULL DEFAULT 'ready_to_claim',
  note VARCHAR(500) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_career_redemptions_user ON career_redemptions(user_id, created_at DESC);

DO $$
DECLARE
  table_name TEXT;
  tables TEXT[] := ARRAY[
    'career_profiles', 'career_progress', 'career_events',
    'career_assessment_attempts', 'career_user_badges',
    'career_device_tokens', 'career_redemptions'
  ];
BEGIN
  FOREACH table_name IN ARRAY tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public' AND tablename = table_name AND policyname = 'owner_only'
    ) THEN
      EXECUTE format(
        'CREATE POLICY owner_only ON public.%I FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id)',
        table_name
      );
    END IF;
  END LOOP;
END $$;
