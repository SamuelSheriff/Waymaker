-- ============================================================================
-- WAYMAKER SUPABASE SCHEMA (HARDENED SECURITY)
-- Complete User Isolation via Supabase Auth + Header-Scoped RLS
-- Zero-Leak Storage (No third-party AI keys stored in cloud)
-- ============================================================================

-- 1. Goals / Marks Table
CREATE TABLE IF NOT EXISTS public.waymark_goals (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  client_id TEXT NOT NULL DEFAULT 'default_client',
  title TEXT NOT NULL,
  why TEXT DEFAULT '',
  kind TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  target NUMERIC DEFAULT 0,
  current NUMERIC DEFAULT 0,
  unit TEXT DEFAULT '',
  deadline TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  milestones JSONB DEFAULT '[]'::jsonb,
  check_ins JSONB DEFAULT '[]'::jsonb,
  reminder JSONB,
  board_id TEXT,
  category TEXT,
  priority TEXT,
  obstacle TEXT,
  protocol TEXT,
  frequency_per_week NUMERIC,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- CREATE TABLE IF NOT EXISTS does not add columns to a table created earlier.
ALTER TABLE public.waymark_goals
  ADD COLUMN IF NOT EXISTS user_id TEXT,
  ADD COLUMN IF NOT EXISTS client_id TEXT NOT NULL DEFAULT 'default_client';

-- Ultra-fast indexes for both authenticated user_id and device client_id
CREATE INDEX IF NOT EXISTS idx_waymark_goals_client ON public.waymark_goals(client_id);
CREATE INDEX IF NOT EXISTS idx_waymark_goals_user ON public.waymark_goals(user_id);

-- 2. Boards Table (Whiteboard strokes, shapes, and stickies)
CREATE TABLE IF NOT EXISTS public.waymark_boards (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  client_id TEXT NOT NULL DEFAULT 'default_client',
  title TEXT NOT NULL,
  goal_id TEXT,
  strokes JSONB DEFAULT '[]'::jsonb,
  stickies JSONB DEFAULT '[]'::jsonb,
  connections JSONB DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.waymark_boards
  ADD COLUMN IF NOT EXISTS user_id TEXT,
  ADD COLUMN IF NOT EXISTS client_id TEXT NOT NULL DEFAULT 'default_client';

CREATE INDEX IF NOT EXISTS idx_waymark_boards_client ON public.waymark_boards(client_id);
CREATE INDEX IF NOT EXISTS idx_waymark_boards_user ON public.waymark_boards(user_id);

-- 3. Profile Table (Zero-Leak: AI API keys are strictly kept on the client device)
CREATE TABLE IF NOT EXISTS public.waymark_profile (
  id TEXT PRIMARY KEY DEFAULT 'default_client',
  user_id TEXT,
  client_id TEXT NOT NULL DEFAULT 'default_client',
  name TEXT DEFAULT '',
  ai_provider TEXT DEFAULT 'offline',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.waymark_profile
  ADD COLUMN IF NOT EXISTS user_id TEXT,
  ADD COLUMN IF NOT EXISTS client_id TEXT NOT NULL DEFAULT 'default_client',
  ADD COLUMN IF NOT EXISTS favorite_quotes JSONB DEFAULT '[]'::jsonb;

CREATE INDEX IF NOT EXISTS idx_waymark_profile_user ON public.waymark_profile(user_id);

-- 4. Wellness State
CREATE TABLE IF NOT EXISTS public.waymaker_wellness (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  client_id TEXT NOT NULL DEFAULT 'default_client',
  data JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.waymaker_wellness
  ADD COLUMN IF NOT EXISTS user_id TEXT,
  ADD COLUMN IF NOT EXISTS client_id TEXT NOT NULL DEFAULT 'default_client';

CREATE INDEX IF NOT EXISTS idx_waymaker_wellness_user ON public.waymaker_wellness(user_id);
CREATE INDEX IF NOT EXISTS idx_waymaker_wellness_client ON public.waymaker_wellness(client_id);

-- 5. Finance State
CREATE TABLE IF NOT EXISTS public.waymaker_finance (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  client_id TEXT NOT NULL DEFAULT 'default_client',
  data JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.waymaker_finance
  ADD COLUMN IF NOT EXISTS user_id TEXT,
  ADD COLUMN IF NOT EXISTS client_id TEXT NOT NULL DEFAULT 'default_client';

CREATE INDEX IF NOT EXISTS idx_waymaker_finance_user ON public.waymaker_finance(user_id);
CREATE INDEX IF NOT EXISTS idx_waymaker_finance_client ON public.waymaker_finance(client_id);

-- 6. Account-scoped Tasks
CREATE TABLE IF NOT EXISTS public.waymaker_tasks (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  client_id TEXT NOT NULL DEFAULT 'default_client',
  data JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.waymaker_tasks
  ADD COLUMN IF NOT EXISTS user_id TEXT,
  ADD COLUMN IF NOT EXISTS client_id TEXT NOT NULL DEFAULT 'default_client',
  ADD COLUMN IF NOT EXISTS data JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_waymaker_tasks_user ON public.waymaker_tasks(user_id);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
ALTER TABLE public.waymark_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.waymark_boards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.waymark_profile ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.waymaker_wellness ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.waymaker_finance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.waymaker_tasks ENABLE ROW LEVEL SECURITY;

-- Drop legacy wide-open policies
DROP POLICY IF EXISTS "Allow anon all on waymark_goals" ON public.waymark_goals;
DROP POLICY IF EXISTS "Allow anon all on waymark_boards" ON public.waymark_boards;
DROP POLICY IF EXISTS "Allow anon all on waymark_profile" ON public.waymark_profile;
DROP POLICY IF EXISTS "User isolation on waymark_goals" ON public.waymark_goals;
DROP POLICY IF EXISTS "User isolation on waymark_boards" ON public.waymark_boards;
DROP POLICY IF EXISTS "User isolation on waymark_profile" ON public.waymark_profile;
DROP POLICY IF EXISTS "Scoped anon access on waymark_goals" ON public.waymark_goals;
DROP POLICY IF EXISTS "Scoped anon access on waymark_boards" ON public.waymark_boards;
DROP POLICY IF EXISTS "Scoped anon access on waymark_profile" ON public.waymark_profile;
DROP POLICY IF EXISTS "Authenticated user access on waymark_goals" ON public.waymark_goals;
DROP POLICY IF EXISTS "Authenticated user access on waymark_boards" ON public.waymark_boards;
DROP POLICY IF EXISTS "Authenticated user access on waymark_profile" ON public.waymark_profile;
DROP POLICY IF EXISTS "Authenticated user access on waymaker_wellness" ON public.waymaker_wellness;
DROP POLICY IF EXISTS "Authenticated user access on waymaker_finance" ON public.waymaker_finance;
DROP POLICY IF EXISTS "Scoped anon access on waymaker_wellness" ON public.waymaker_wellness;
DROP POLICY IF EXISTS "Scoped anon access on waymaker_finance" ON public.waymaker_finance;
DROP POLICY IF EXISTS "Authenticated user access on waymaker_tasks" ON public.waymaker_tasks;
DROP POLICY IF EXISTS "Scoped anon access on waymaker_tasks" ON public.waymaker_tasks;

-- A. Authenticated Users (Supabase Auth / Anonymous Auth with JWTs)
CREATE POLICY "Authenticated user access on waymark_goals" ON public.waymark_goals
  FOR ALL TO authenticated
  USING (user_id = auth.uid()::text OR client_id = auth.uid()::text)
  WITH CHECK (user_id = auth.uid()::text OR client_id = auth.uid()::text);

CREATE POLICY "Authenticated user access on waymark_boards" ON public.waymark_boards
  FOR ALL TO authenticated
  USING (user_id = auth.uid()::text OR client_id = auth.uid()::text)
  WITH CHECK (user_id = auth.uid()::text OR client_id = auth.uid()::text);

CREATE POLICY "Authenticated user access on waymark_profile" ON public.waymark_profile
  FOR ALL TO authenticated
  USING (user_id = auth.uid()::text OR client_id = auth.uid()::text)
  WITH CHECK (user_id = auth.uid()::text OR client_id = auth.uid()::text);

-- B. Anonymous Requests (Locked down strictly to matching x-client-id header)
CREATE POLICY "Scoped anon access on waymark_goals" ON public.waymark_goals
  FOR ALL TO anon
  USING (
    client_id = COALESCE(
      NULLIF(current_setting('request.headers', true)::json->>'x-client-id', ''),
      '__blocked__'
    )
  )
  WITH CHECK (
    client_id = COALESCE(
      NULLIF(current_setting('request.headers', true)::json->>'x-client-id', ''),
      '__blocked__'
    )
  );

CREATE POLICY "Scoped anon access on waymark_boards" ON public.waymark_boards
  FOR ALL TO anon
  USING (
    client_id = COALESCE(
      NULLIF(current_setting('request.headers', true)::json->>'x-client-id', ''),
      '__blocked__'
    )
  )
  WITH CHECK (
    client_id = COALESCE(
      NULLIF(current_setting('request.headers', true)::json->>'x-client-id', ''),
      '__blocked__'
    )
  );

CREATE POLICY "Scoped anon access on waymark_profile" ON public.waymark_profile
  FOR ALL TO anon
  USING (
    client_id = COALESCE(
      NULLIF(current_setting('request.headers', true)::json->>'x-client-id', ''),
      '__blocked__'
    )
  )
  WITH CHECK (
    client_id = COALESCE(
      NULLIF(current_setting('request.headers', true)::json->>'x-client-id', ''),
      '__blocked__'
    )
  );

CREATE POLICY "Authenticated user access on waymaker_wellness" ON public.waymaker_wellness
  FOR ALL TO authenticated
  USING (user_id = auth.uid()::text OR client_id = auth.uid()::text)
  WITH CHECK (user_id = auth.uid()::text OR client_id = auth.uid()::text);

CREATE POLICY "Authenticated user access on waymaker_finance" ON public.waymaker_finance
  FOR ALL TO authenticated
  USING (user_id = auth.uid()::text OR client_id = auth.uid()::text)
  WITH CHECK (user_id = auth.uid()::text OR client_id = auth.uid()::text);

CREATE POLICY "Authenticated user access on waymaker_tasks" ON public.waymaker_tasks
  FOR ALL TO authenticated
  USING (user_id = auth.uid()::text)
  WITH CHECK (user_id = auth.uid()::text);

CREATE POLICY "Scoped anon access on waymaker_wellness" ON public.waymaker_wellness
  FOR ALL TO anon
  USING (
    client_id = COALESCE(
      NULLIF(current_setting('request.headers', true)::json->>'x-client-id', ''),
      '__blocked__'
    )
  )
  WITH CHECK (
    client_id = COALESCE(
      NULLIF(current_setting('request.headers', true)::json->>'x-client-id', ''),
      '__blocked__'
    )
  );

CREATE POLICY "Scoped anon access on waymaker_finance" ON public.waymaker_finance
  FOR ALL TO anon
  USING (
    client_id = COALESCE(
      NULLIF(current_setting('request.headers', true)::json->>'x-client-id', ''),
      '__blocked__'
    )
  )
  WITH CHECK (
    client_id = COALESCE(
      NULLIF(current_setting('request.headers', true)::json->>'x-client-id', ''),
      '__blocked__'
    )
  );

-- Enable real-time for live cross-device sync
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'waymark_goals'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.waymark_goals;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'waymark_boards'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.waymark_boards;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'waymaker_wellness'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.waymaker_wellness;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'waymaker_finance'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.waymaker_finance;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'waymaker_tasks'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.waymaker_tasks;
  END IF;
END;
$$;

-- ============================================================================
-- 7. Per-device Web Push subscriptions and idempotent reminder delivery
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.waymaker_push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL,
  subscription JSONB NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, endpoint)
);

ALTER TABLE public.waymaker_push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage their own Waymaker push subscriptions"
  ON public.waymaker_push_subscriptions;
CREATE POLICY "Users manage their own Waymaker push subscriptions"
  ON public.waymaker_push_subscriptions
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.waymaker_push_subscriptions TO authenticated;

CREATE TABLE IF NOT EXISTS public.waymaker_push_deliveries (
  subscription_id UUID NOT NULL REFERENCES public.waymaker_push_subscriptions(id) ON DELETE CASCADE,
  reminder_key TEXT NOT NULL,
  delivered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (subscription_id, reminder_key)
);

ALTER TABLE public.waymaker_push_deliveries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.waymaker_push_deliveries FROM anon, authenticated;
GRANT ALL ON public.waymaker_push_deliveries TO service_role;
