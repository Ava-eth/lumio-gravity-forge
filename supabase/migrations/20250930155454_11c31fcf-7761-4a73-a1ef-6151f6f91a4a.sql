-- First, ensure the admin wallet is in the table
INSERT INTO admin_wallets (wallet_address, privileges)
VALUES ('0xC928E0e89F1267A5bd7bF900536884441D4b8E30', '{"platform_admin": true, "deploy_free": true, "manage_upcoming": true}'::jsonb)
ON CONFLICT (wallet_address) DO UPDATE
SET privileges = '{"platform_admin": true, "deploy_free": true, "manage_upcoming": true}'::jsonb;

-- Fix RLS policies to work without auth (wallet-based)
DROP POLICY IF EXISTS "Only authenticated admins can view admin wallets" ON admin_wallets;

-- Create simpler policy that allows anyone to check admin status
CREATE POLICY "Anyone can view admin wallets"
  ON admin_wallets
  FOR SELECT
  USING (true);

-- Policy for admins to manage other admins
CREATE POLICY "Platform admins can manage admin wallets"
  ON admin_wallets
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM admin_wallets
      WHERE wallet_address IN (
        SELECT wallet_address FROM users WHERE wallet_address IS NOT NULL
      )
      AND ((privileges ->> 'platform_admin')::boolean = true)
    )
  );

-- Create function to check if wallet is admin
CREATE OR REPLACE FUNCTION public.is_platform_admin(check_wallet TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM admin_wallets
    WHERE wallet_address = check_wallet
    AND ((privileges ->> 'platform_admin')::boolean = true)
  );
END;
$$;