-- Add premium API branding columns to ai_user_stats
-- premium_api: toggled by admin to grant white-label branding override
-- branding_name: the name the AI will introduce itself as for that wallet's API calls

ALTER TABLE ai_user_stats
  ADD COLUMN IF NOT EXISTS premium_api boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS branding_name text;

-- Index for quick lookup during edge function auth
CREATE INDEX IF NOT EXISTS idx_ai_user_stats_premium_api
  ON ai_user_stats (wallet_address)
  WHERE premium_api = true;

COMMENT ON COLUMN ai_user_stats.premium_api IS 'Admin-granted premium tier: allows white-label AI branding override via API';
COMMENT ON COLUMN ai_user_stats.branding_name IS 'Custom brand name shown by the AI when premium_api is true (e.g. "AcmeNFT")';
