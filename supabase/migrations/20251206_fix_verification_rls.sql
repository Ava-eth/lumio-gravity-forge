-- Fix RLS policy for collection_verification_requests to allow admin updates
-- The previous policy used current_setting('request.jwt.claim.wallet_address') which doesn't work
-- because the anon key JWT doesn't have wallet_address claim set

-- Step 1: Drop the existing admin update policy
DROP POLICY IF EXISTS "Admins can update verification requests" ON collection_verification_requests;

-- Step 2: Create a new policy that allows any authenticated user who is in admin_wallets to update
-- This checks if the authenticated user's id matches a user with admin privileges

CREATE POLICY "Admins can update verification requests"
ON collection_verification_requests
FOR UPDATE
USING (
  -- Allow update if current user is an admin (check via users table -> admin_wallets)
  EXISTS (
    SELECT 1 
    FROM users u
    INNER JOIN admin_wallets aw ON LOWER(u.wallet_address) = LOWER(aw.wallet_address)
    WHERE u.id = auth.uid()
    AND (aw.privileges ->> 'platform_admin')::boolean = true
  )
)
WITH CHECK (
  -- Same check for the new row
  EXISTS (
    SELECT 1 
    FROM users u
    INNER JOIN admin_wallets aw ON LOWER(u.wallet_address) = LOWER(aw.wallet_address)
    WHERE u.id = auth.uid()
    AND (aw.privileges ->> 'platform_admin')::boolean = true
  )
);

-- Step 3: Also update the admin SELECT policy for consistency
DROP POLICY IF EXISTS "Admins can view all verification requests" ON collection_verification_requests;

CREATE POLICY "Admins can view all verification requests"
ON collection_verification_requests
FOR SELECT
USING (
  EXISTS (
    SELECT 1 
    FROM users u
    INNER JOIN admin_wallets aw ON LOWER(u.wallet_address) = LOWER(aw.wallet_address)
    WHERE u.id = auth.uid()
    AND (aw.privileges ->> 'platform_admin')::boolean = true
  )
);

-- Step 4: Also allow the owner of the request to view it
-- (The existing policy "Users can view their own verification requests" may not work correctly)
DROP POLICY IF EXISTS "Users can view their own verification requests" ON collection_verification_requests;

CREATE POLICY "Users can view their own verification requests"
ON collection_verification_requests
FOR SELECT
USING (
  -- Allow if user's wallet matches owner_wallet
  EXISTS (
    SELECT 1 FROM users u
    WHERE u.id = auth.uid()
    AND LOWER(u.wallet_address) = LOWER(owner_wallet)
  )
);

-- Step 5: Verify the policies are created
SELECT 
  policyname,
  cmd,
  qual IS NOT NULL as has_using,
  with_check IS NOT NULL as has_check
FROM pg_policies 
WHERE tablename = 'collection_verification_requests';
