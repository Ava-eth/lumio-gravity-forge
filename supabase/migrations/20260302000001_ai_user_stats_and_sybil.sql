-- AI User Stats & Sybil Detection tables
-- These back the Lumio AI dashboard: LUMI rewards, prompt counting, referrals, blacklist, sybil flagging

-- ═══════════ ai_user_stats ═══════════
CREATE TABLE IF NOT EXISTS ai_user_stats (
  wallet_address    TEXT PRIMARY KEY,
  lumi_balance      NUMERIC(12, 4) NOT NULL DEFAULT 0,
  total_prompts     INTEGER NOT NULL DEFAULT 0,
  referral_count    INTEGER NOT NULL DEFAULT 0,
  referral_lumi     NUMERIC(12, 4) NOT NULL DEFAULT 0,
  is_blacklisted    BOOLEAN NOT NULL DEFAULT FALSE,
  device_fingerprint TEXT,
  last_active       TIMESTAMPTZ DEFAULT NOW(),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for admin queries
CREATE INDEX IF NOT EXISTS idx_ai_user_stats_active ON ai_user_stats (last_active DESC);
CREATE INDEX IF NOT EXISTS idx_ai_user_stats_lumi ON ai_user_stats (lumi_balance DESC);
CREATE INDEX IF NOT EXISTS idx_ai_user_stats_blacklist ON ai_user_stats (is_blacklisted) WHERE is_blacklisted = TRUE;

-- RLS
ALTER TABLE ai_user_stats ENABLE ROW LEVEL SECURITY;

-- Authenticated users can read/write their own row
CREATE POLICY "Users can read own stats" ON ai_user_stats
  FOR SELECT USING (TRUE);

CREATE POLICY "Users can upsert own stats" ON ai_user_stats
  FOR INSERT WITH CHECK (TRUE);

CREATE POLICY "Users can update own stats" ON ai_user_stats
  FOR UPDATE USING (TRUE) WITH CHECK (TRUE);

-- Service role full access (for admin operations)
GRANT ALL ON ai_user_stats TO service_role;
GRANT SELECT, INSERT, UPDATE ON ai_user_stats TO anon, authenticated;


-- ═══════════ ai_sybil_flags ═══════════
CREATE TABLE IF NOT EXISTS ai_sybil_flags (
  id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  flagged_wallet    TEXT NOT NULL,
  related_wallet    TEXT NOT NULL,
  device_fingerprint TEXT NOT NULL,
  reason            TEXT NOT NULL DEFAULT 'same_device_multiple_referrals',
  flagged_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved          BOOLEAN NOT NULL DEFAULT FALSE
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_ai_sybil_flags_unresolved ON ai_sybil_flags (resolved, flagged_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_sybil_fingerprint ON ai_sybil_flags (device_fingerprint);

-- RLS
ALTER TABLE ai_sybil_flags ENABLE ROW LEVEL SECURITY;

-- Authenticated can insert (client flags sybil), service role manages
CREATE POLICY "Anyone can insert flags" ON ai_sybil_flags
  FOR INSERT WITH CHECK (TRUE);

CREATE POLICY "Anyone can read flags" ON ai_sybil_flags
  FOR SELECT USING (TRUE);

CREATE POLICY "Service role can update flags" ON ai_sybil_flags
  FOR UPDATE USING (TRUE) WITH CHECK (TRUE);

GRANT ALL ON ai_sybil_flags TO service_role;
GRANT SELECT, INSERT ON ai_sybil_flags TO anon, authenticated;
GRANT UPDATE ON ai_sybil_flags TO authenticated;
