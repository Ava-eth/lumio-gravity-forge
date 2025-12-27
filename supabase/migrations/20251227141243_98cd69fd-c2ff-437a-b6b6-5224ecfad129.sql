-- Reward card claim system expects these columns on reward_claims (used by check_reward_eligibility/process_reward_claim)
ALTER TABLE public.reward_claims
  ADD COLUMN IF NOT EXISTS claimed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS discord_id TEXT,
  ADD COLUMN IF NOT EXISTS lp_awarded INTEGER NOT NULL DEFAULT 0;

-- next_claim_at must be a timestamp (not "time") for cooldown logic
ALTER TABLE public.reward_claims
  ALTER COLUMN next_claim_at TYPE TIMESTAMP WITH TIME ZONE
  USING (
    CASE
      WHEN next_claim_at IS NULL THEN NULL
      ELSE (requested_at::date + next_claim_at)::timestamptz
    END
  );