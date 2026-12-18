-- Add closed-app Web Push reminder storage to an existing Waymaker Supabase project.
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
