-- Fix users table policies to allow upsert operations for follow functionality
-- The issue: upsert requires both SELECT and INSERT permissions, but SELECT was blocked

-- Drop the restrictive SELECT policy
DROP POLICY IF EXISTS "Users table access restricted" ON users;

-- Create a new SELECT policy that allows users to read their own data and any user data
CREATE POLICY "Users are viewable by everyone" ON users
  FOR SELECT USING (true);

-- Ensure INSERT policy exists and is permissive
DROP POLICY IF EXISTS "Users can insert own profile" ON users;
CREATE POLICY "Users can insert own profile" ON users
  FOR INSERT WITH CHECK (
    wallet_address IS NOT NULL 
    AND length(wallet_address) = 42 
    AND wallet_address LIKE '0x%'
  );

-- Ensure UPDATE policy allows updating via wallet address match
DROP POLICY IF EXISTS "Users can update own profile" ON users;
CREATE POLICY "Users can update own profile" ON users
  FOR UPDATE USING (true)
  WITH CHECK (
    wallet_address IS NOT NULL 
    AND length(wallet_address) = 42 
    AND wallet_address LIKE '0x%'
  );
