-- Drop the incorrect unique constraint on card_id only
ALTER TABLE public.reward_claims DROP CONSTRAINT IF EXISTS reward_claims_card_id_key;

-- Drop the incorrect primary key that includes card_id
ALTER TABLE public.reward_claims DROP CONSTRAINT IF EXISTS reward_claims_pkey;

-- Add proper primary key on just id
ALTER TABLE public.reward_claims ADD CONSTRAINT reward_claims_pkey PRIMARY KEY (id);

-- Add the correct unique constraint on (card_id, user_wallet) to allow each user to claim each card once
-- But since this is a repeatable claim system, we might not want a unique constraint at all
-- Instead, let's just add an index for performance
CREATE INDEX IF NOT EXISTS idx_reward_claims_card_user ON public.reward_claims(card_id, user_wallet);