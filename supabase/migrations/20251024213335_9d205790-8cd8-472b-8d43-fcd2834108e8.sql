-- Create NFT commissions table to track commission balance per NFT
CREATE TABLE IF NOT EXISTS public.nft_commissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_address TEXT NOT NULL,
  token_id BIGINT NOT NULL,
  owner_wallet TEXT NOT NULL,
  total_likes BIGINT DEFAULT 0,
  total_views BIGINT DEFAULT 0,
  commission_balance NUMERIC DEFAULT 0,
  last_calculated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(collection_address, token_id)
);

-- Create commission withdrawal requests table
CREATE TABLE IF NOT EXISTS public.commission_withdrawals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_wallet TEXT NOT NULL,
  amount NUMERIC NOT NULL,
  status TEXT DEFAULT 'pending', -- pending, approved, rejected, paid
  nft_details JSONB, -- Store NFT details that contributed to commission
  requested_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  processed_at TIMESTAMP WITH TIME ZONE,
  processed_by_wallet TEXT,
  admin_notes TEXT,
  transaction_hash TEXT
);

-- Enable RLS
ALTER TABLE public.nft_commissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commission_withdrawals ENABLE ROW LEVEL SECURITY;

-- RLS Policies for nft_commissions
CREATE POLICY "NFT commissions are viewable by everyone"
  ON public.nft_commissions FOR SELECT
  USING (true);

CREATE POLICY "System can manage commissions"
  ON public.nft_commissions FOR ALL
  USING (true);

-- RLS Policies for commission_withdrawals
CREATE POLICY "Users can view their own withdrawal requests"
  ON public.commission_withdrawals FOR SELECT
  USING (user_wallet IS NOT NULL);

CREATE POLICY "Users can create withdrawal requests"
  ON public.commission_withdrawals FOR INSERT
  WITH CHECK (user_wallet IS NOT NULL);

CREATE POLICY "Admins can manage all withdrawal requests"
  ON public.commission_withdrawals FOR ALL
  USING (EXISTS (
    SELECT 1 FROM admin_wallets 
    WHERE wallet_address IS NOT NULL 
    AND ((privileges->>'platform_admin')::boolean = true)
  ));

-- Function to calculate and update NFT commission
CREATE OR REPLACE FUNCTION public.update_nft_commission(
  p_collection_address TEXT,
  p_token_id BIGINT,
  p_owner_wallet TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total_likes BIGINT;
  v_total_views BIGINT;
  v_commission NUMERIC;
BEGIN
  -- Count likes for this NFT
  SELECT COUNT(*) INTO v_total_likes
  FROM nft_likes nl
  JOIN nfts n ON nl.nft_id = n.id
  WHERE LOWER(n.contract_address) = LOWER(p_collection_address)
  AND n.token_id = p_token_id;
  
  -- Count views for this NFT
  SELECT COUNT(*) INTO v_total_views
  FROM nft_views nv
  JOIN nfts n ON nv.nft_id = n.id
  WHERE LOWER(n.contract_address) = LOWER(p_collection_address)
  AND n.token_id = p_token_id;
  
  -- Calculate commission: 100 likes = 1 G, 100 views = 0.5 G
  v_commission := (v_total_likes::NUMERIC / 100) + (v_total_views::NUMERIC / 100 * 0.5);
  
  -- Upsert commission record
  INSERT INTO nft_commissions (
    collection_address,
    token_id,
    owner_wallet,
    total_likes,
    total_views,
    commission_balance,
    last_calculated_at
  ) VALUES (
    p_collection_address,
    p_token_id,
    p_owner_wallet,
    v_total_likes,
    v_total_views,
    v_commission,
    now()
  )
  ON CONFLICT (collection_address, token_id)
  DO UPDATE SET
    owner_wallet = EXCLUDED.owner_wallet,
    total_likes = EXCLUDED.total_likes,
    total_views = EXCLUDED.total_views,
    commission_balance = EXCLUDED.commission_balance,
    last_calculated_at = now(),
    updated_at = now();
END;
$$;

-- Function to reset commission on transfer/sale
CREATE OR REPLACE FUNCTION public.reset_nft_commission()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Reset commission when owner changes
  IF OLD.owner_address IS DISTINCT FROM NEW.owner_address THEN
    UPDATE nft_commissions
    SET 
      commission_balance = 0,
      owner_wallet = NEW.owner_address,
      total_likes = 0,
      total_views = 0,
      updated_at = now()
    WHERE LOWER(collection_address) = LOWER(NEW.collection_address)
    AND token_id = NEW.token_id;
    
    -- Delete likes and views for this NFT
    DELETE FROM nft_likes 
    WHERE nft_id IN (
      SELECT id FROM nfts 
      WHERE LOWER(contract_address) = LOWER(NEW.collection_address)
      AND token_id = NEW.token_id
    );
    
    DELETE FROM nft_views
    WHERE nft_id IN (
      SELECT id FROM nfts 
      WHERE LOWER(contract_address) = LOWER(NEW.collection_address)
      AND token_id = NEW.token_id
    );
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger to reset commission on ownership change
CREATE TRIGGER reset_commission_on_transfer
  AFTER UPDATE ON nft_metadata
  FOR EACH ROW
  EXECUTE FUNCTION reset_nft_commission();

-- Index for performance
CREATE INDEX IF NOT EXISTS idx_nft_commissions_owner ON nft_commissions(owner_wallet);
CREATE INDEX IF NOT EXISTS idx_commission_withdrawals_user ON commission_withdrawals(user_wallet);
CREATE INDEX IF NOT EXISTS idx_commission_withdrawals_status ON commission_withdrawals(status);