CREATE TABLE public.ad_survey_config (
  id integer PRIMARY KEY DEFAULT 1,
  lp_amount integer NOT NULL DEFAULT 15,
  dwell_seconds integer NOT NULL DEFAULT 30,
  cooldown_hours integer NOT NULL DEFAULT 5,
  session_ttl_minutes integer NOT NULL DEFAULT 10,
  enabled boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT single_row CHECK (id = 1)
);

GRANT SELECT ON public.ad_survey_config TO anon, authenticated;
GRANT ALL ON public.ad_survey_config TO service_role;

ALTER TABLE public.ad_survey_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ad_survey_config public read" ON public.ad_survey_config FOR SELECT USING (true);

INSERT INTO public.ad_survey_config (id) VALUES (1) ON CONFLICT DO NOTHING;

CREATE TABLE public.ad_survey_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_address text NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  clicked_at timestamptz,
  claimed_at timestamptz,
  lp_awarded integer,
  ip_hash text,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_ad_survey_sessions_wallet ON public.ad_survey_sessions (lower(wallet_address), claimed_at DESC);
CREATE INDEX idx_ad_survey_sessions_started ON public.ad_survey_sessions (started_at DESC);

GRANT SELECT ON public.ad_survey_sessions TO anon, authenticated;
GRANT ALL ON public.ad_survey_sessions TO service_role;

ALTER TABLE public.ad_survey_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ad_survey_sessions public read own" ON public.ad_survey_sessions FOR SELECT USING (true);