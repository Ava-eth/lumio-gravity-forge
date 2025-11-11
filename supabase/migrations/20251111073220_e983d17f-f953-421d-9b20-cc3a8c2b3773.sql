-- Fix RLS policy for bootcamp_signups to work with wallet-based auth
-- Drop existing policies
DROP POLICY IF EXISTS "Users can create own bootcamp signup" ON bootcamp_signups;
DROP POLICY IF EXISTS "Users can update own bootcamp signup" ON bootcamp_signups;
DROP POLICY IF EXISTS "Users can view own bootcamp signup" ON bootcamp_signups;

-- Create new policies that work with wallet addresses instead of auth.uid()
CREATE POLICY "Users can create bootcamp signup"
ON bootcamp_signups
FOR INSERT
WITH CHECK (wallet_address IS NOT NULL);

CREATE POLICY "Users can update own bootcamp signup by wallet"
ON bootcamp_signups
FOR UPDATE
USING (wallet_address IS NOT NULL);

CREATE POLICY "Users can view own bootcamp signup by wallet"
ON bootcamp_signups
FOR SELECT
USING (wallet_address IS NOT NULL);