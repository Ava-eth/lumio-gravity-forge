-- Fix card_id column type mismatch: change from numeric to uuid to match reward_cards.id
ALTER TABLE public.reward_claims 
ALTER COLUMN card_id TYPE uuid USING NULL;

-- Add foreign key constraint to ensure referential integrity
ALTER TABLE public.reward_claims
ADD CONSTRAINT reward_claims_card_id_fkey 
FOREIGN KEY (card_id) REFERENCES public.reward_cards(id) ON DELETE CASCADE;