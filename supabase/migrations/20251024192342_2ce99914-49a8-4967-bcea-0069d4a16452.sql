-- Normalize existing wallet addresses to lowercase in admin_wallets
UPDATE admin_wallets 
SET wallet_address = LOWER(wallet_address) 
WHERE wallet_address != LOWER(wallet_address);

-- Add constraint to ensure all wallet addresses are lowercase going forward
CREATE OR REPLACE FUNCTION ensure_lowercase_wallet_address()
RETURNS TRIGGER AS $$
BEGIN
  NEW.wallet_address = LOWER(NEW.wallet_address);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS ensure_lowercase_admin_wallet ON admin_wallets;
CREATE TRIGGER ensure_lowercase_admin_wallet
  BEFORE INSERT OR UPDATE ON admin_wallets
  FOR EACH ROW
  EXECUTE FUNCTION ensure_lowercase_wallet_address();