-- Run this in the Supabase SQL editor. Enable Anonymous Sign-Ins in Auth settings.
CREATE TABLE IF NOT EXISTS public.world_players (
  player_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 20),
  reputation bigint NOT NULL DEFAULT 0 CHECK (reputation >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.world_players ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.world_players FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.world_players TO authenticated;
DROP POLICY IF EXISTS "Anyone can read leaderboard profiles" ON public.world_players;
CREATE POLICY "Anyone can read leaderboard profiles"
  ON public.world_players FOR SELECT TO authenticated USING (true);

CREATE OR REPLACE FUNCTION public.sync_world_reputation(p_display_name text, p_reputation bigint)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_player_id uuid := auth.uid();
  v_display_name text := left(trim(coalesce(p_display_name, 'Player')), 20);
BEGIN
  IF v_player_id IS NULL THEN
    RAISE EXCEPTION 'Sign-in is required';
  END IF;
  IF v_display_name = '' THEN v_display_name := 'Player'; END IF;

  INSERT INTO public.world_players (player_id, display_name, reputation, updated_at)
  VALUES (v_player_id, v_display_name, greatest(coalesce(p_reputation, 0), 0), now())
  ON CONFLICT (player_id) DO UPDATE SET
    display_name = excluded.display_name,
    reputation = greatest(world_players.reputation, excluded.reputation),
    updated_at = now();
END;
$$;
REVOKE ALL ON FUNCTION public.sync_world_reputation(text, bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sync_world_reputation(text, bigint) TO authenticated;

CREATE OR REPLACE FUNCTION public.leave_world_leaderboard()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, auth
AS $$
  DELETE FROM public.world_players WHERE player_id = auth.uid();
$$;
REVOKE ALL ON FUNCTION public.leave_world_leaderboard() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.leave_world_leaderboard() TO authenticated;

CREATE OR REPLACE VIEW public.world_leaderboard
WITH (security_invoker = true)
AS
SELECT
  player_id,
  display_name,
  reputation,
  row_number() OVER (ORDER BY reputation DESC, player_id ASC)::integer AS place,
  updated_at
FROM public.world_players;
REVOKE ALL ON public.world_leaderboard FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.world_leaderboard TO authenticated;

CREATE TABLE IF NOT EXISTS public.world_daily_first (
  leader_date date PRIMARY KEY,
  player_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reputation bigint NOT NULL
);
ALTER TABLE public.world_daily_first ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.world_daily_first FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS public.world_badges (
  player_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  badge_code text NOT NULL,
  week_start date NOT NULL,
  earned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (player_id, badge_code, week_start)
);
ALTER TABLE public.world_badges ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.world_badges FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS "Players can read their own world badges" ON public.world_badges;
CREATE POLICY "Players can read their own world badges"
  ON public.world_badges FOR SELECT TO authenticated USING (player_id = auth.uid());
GRANT SELECT ON public.world_badges TO authenticated;

CREATE OR REPLACE FUNCTION public.snapshot_daily_world_leader()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_player_id uuid;
  v_reputation bigint;
  v_streak_start date := current_date - 6;
  v_consecutive_days integer;
BEGIN
  IF EXISTS (SELECT 1 FROM public.world_daily_first WHERE leader_date = current_date) THEN
    RETURN;
  END IF;

  SELECT player_id, reputation INTO v_player_id, v_reputation
  FROM public.world_players
  ORDER BY reputation DESC, player_id ASC
  LIMIT 1;
  IF v_player_id IS NULL THEN RETURN; END IF;

  INSERT INTO public.world_daily_first (leader_date, player_id, reputation)
  VALUES (current_date, v_player_id, v_reputation);

  SELECT count(*) INTO v_consecutive_days
  FROM public.world_daily_first
  WHERE player_id = v_player_id
    AND leader_date BETWEEN v_streak_start AND current_date;

  IF v_consecutive_days = 7
     AND NOT EXISTS (
       SELECT 1 FROM public.world_badges
       WHERE player_id = v_player_id AND badge_code = 'WORLD_CHAMPION'
         AND earned_at > now() - interval '6 days'
     ) THEN
    INSERT INTO public.world_badges (player_id, badge_code, week_start)
    VALUES (v_player_id, 'WORLD_CHAMPION', v_streak_start)
    ON CONFLICT DO NOTHING;
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.snapshot_daily_world_leader() FROM PUBLIC, anon, authenticated;

-- Requires the pg_cron extension. Snapshots run daily at 23:59 UTC;
-- the badge is awarded after seven consecutive daily first-place snapshots.
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
GRANT USAGE ON SCHEMA cron TO postgres;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA cron TO postgres;
SELECT cron.unschedule(jobid)
FROM cron.job
WHERE jobname = 'world-leaderboard-daily-snapshot';
SELECT cron.schedule(
  'world-leaderboard-daily-snapshot',
  '59 23 * * *',
  'SELECT public.snapshot_daily_world_leader();'
);
