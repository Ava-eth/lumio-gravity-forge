-- Create missing nft_commissions table
-- Referenced in older migrations but never created
-- This table can store commission/royalty data for NFTs

CREATE TABLE IF NOT EXISTS public.nft_commissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_address text NOT NULL,
  token_id text NOT NULL,
  recipient_address text NOT NULL,
  commission_percentage numeric(5,2) NOT NULL DEFAULT 0, -- e.g., 2.50 for 2.5%
  commission_type text NOT NULL DEFAULT 'royalty', -- 'royalty', 'platform', 'creator', etc.
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  -- Constraints
  CONSTRAINT nft_commissions_unique UNIQUE (collection_address, token_id, recipient_address, commission_type),
  CONSTRAINT commission_percentage_check CHECK (commission_percentage >= 0 AND commission_percentage <= 100)
);

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_nft_commissions_collection_token 
  ON public.nft_commissions(collection_address, token_id);

CREATE INDEX IF NOT EXISTS idx_nft_commissions_recipient 
  ON public.nft_commissions(recipient_address);

-- Enable RLS
ALTER TABLE public.nft_commissions ENABLE ROW LEVEL SECURITY;

-- RLS Policies: Allow public read, authenticated write
CREATE POLICY "Enable read access for all users" ON public.nft_commissions
  FOR SELECT USING (true);

CREATE POLICY "Enable insert for authenticated users only" ON public.nft_commissions
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Enable update for authenticated users only" ON public.nft_commissions
  FOR UPDATE USING (auth.role() = 'authenticated');

-- Add updated_at trigger
CREATE TRIGGER update_nft_commissions_updated_at
  BEFORE UPDATE ON public.nft_commissions
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Add comment
COMMENT ON TABLE public.nft_commissions IS 
  'Stores commission and royalty information for NFTs. Used for calculating payouts on sales.';
