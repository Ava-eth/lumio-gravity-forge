-- Update nft_likes and nft_views to reference nft_metadata instead of nfts
-- First, add new columns for collection_address and token_id
ALTER TABLE nft_likes ADD COLUMN IF NOT EXISTS collection_address TEXT;
ALTER TABLE nft_likes ADD COLUMN IF NOT EXISTS token_id BIGINT;

ALTER TABLE nft_views ADD COLUMN IF NOT EXISTS collection_address TEXT;
ALTER TABLE nft_views ADD COLUMN IF NOT EXISTS token_id BIGINT;

-- Create unique constraint to prevent duplicate likes per user per NFT
CREATE UNIQUE INDEX IF NOT EXISTS idx_nft_likes_user_nft 
  ON nft_likes(user_id, collection_address, token_id) 
  WHERE collection_address IS NOT NULL AND token_id IS NOT NULL;

-- Update the commission calculation function to work with nft_metadata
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
  -- Count likes for this NFT using collection_address and token_id
  SELECT COUNT(*) INTO v_total_likes
  FROM nft_likes
  WHERE LOWER(collection_address) = LOWER(p_collection_address)
  AND token_id = p_token_id;
  
  -- Count views for this NFT using collection_address and token_id
  SELECT COUNT(*) INTO v_total_views
  FROM nft_views
  WHERE LOWER(collection_address) = LOWER(p_collection_address)
  AND token_id = p_token_id;
  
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

-- Update reset trigger to work with new structure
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
    
    -- Delete likes and views for this NFT using collection_address and token_id
    DELETE FROM nft_likes 
    WHERE LOWER(collection_address) = LOWER(NEW.collection_address)
    AND token_id = NEW.token_id;
    
    DELETE FROM nft_views
    WHERE LOWER(collection_address) = LOWER(NEW.collection_address)
    AND token_id = NEW.token_id;
  END IF;
  
  RETURN NEW;
END;
$$;