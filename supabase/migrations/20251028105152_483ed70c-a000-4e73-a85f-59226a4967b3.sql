-- Create function to increment nfts_sold counter
CREATE OR REPLACE FUNCTION increment_nfts_sold(wallet_addr text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE users
  SET nfts_sold = COALESCE(nfts_sold, 0) + 1,
      updated_at = now()
  WHERE LOWER(wallet_address) = LOWER(wallet_addr);
END;
$$;

-- Create function to increment nfts_bought counter
CREATE OR REPLACE FUNCTION increment_nfts_bought(wallet_addr text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE users
  SET nfts_bought = COALESCE(nfts_bought, 0) + 1,
      updated_at = now()
  WHERE LOWER(wallet_address) = LOWER(wallet_addr);
END;
$$;