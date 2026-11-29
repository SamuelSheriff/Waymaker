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

CREATE INDEX IF NOT EXISTS idx_waymark_profile_user ON public.waymark_profile(user_id);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
ALTER TABLE public.waymark_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.waymark_boards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.waymark_profile ENABLE ROW LEVEL SECURITY;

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

-- Enable real-time for live cross-device sync
ALTER PUBLICATION supabase_realtime ADD TABLE public.waymark_goals;
ALTER PUBLICATION supabase_realtime ADD TABLE public.waymark_boards;
