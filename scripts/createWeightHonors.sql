CREATE TABLE IF NOT EXISTS public.weight_honors (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  badge_key text NOT NULL,
  awarded_at timestamptz NOT NULL DEFAULT now(),
  reward_title text NOT NULL,
  claimed_at timestamptz,
  PRIMARY KEY (user_id, badge_key)
);

-- Only the authenticated backend handles grants and claims.
ALTER TABLE public.weight_honors ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.weight_honors FROM PUBLIC, anon, authenticated;
