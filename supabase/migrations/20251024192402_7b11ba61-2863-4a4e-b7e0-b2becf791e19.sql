-- Fix search_path for ensure_lowercase_wallet_address function
CREATE OR REPLACE FUNCTION ensure_lowercase_wallet_address()
RETURNS TRIGGER AS $$
BEGIN
  NEW.wallet_address = LOWER(NEW.wallet_address);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public;