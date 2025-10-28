-- Fix search_path for increment functions
DROP FUNCTION IF EXISTS increment_nfts_sold(text);
DROP FUNCTION IF EXISTS increment_nfts_bought(text);

-- Recreate with proper search_path setting
CREATE OR REPLACE FUNCTION increment_nfts_sold(wallet_addr text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  UPDATE users
  SET nfts_sold = COALESCE(nfts_sold, 0) + 1,
      updated_at = now()
  WHERE LOWER(wallet_address) = LOWER(wallet_addr);
END;
$$;

CREATE OR REPLACE FUNCTION increment_nfts_bought(wallet_addr text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  UPDATE users
  SET nfts_bought = COALESCE(nfts_bought, 0) + 1,
      updated_at = now()
  WHERE LOWER(wallet_address) = LOWER(wallet_addr);
END;
$$;