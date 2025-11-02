-- Set some public collections as verified for testing the badge display
-- This will help verify that the badge implementation is working correctly

-- Verify the first 3 public collections for testing
UPDATE user_contracts
SET is_verified = true
WHERE id IN (
  SELECT id
  FROM user_contracts
  WHERE is_public = true
  ORDER BY deployed_at DESC
  LIMIT 3
);

-- Also verify any spotlight collections
UPDATE user_contracts
SET is_verified = true
WHERE is_spotlight = true AND is_public = true;

-- Log the changes
DO $$
DECLARE
  verified_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO verified_count
  FROM user_contracts
  WHERE is_verified = true;
  
  RAISE NOTICE 'Total verified collections: %', verified_count;
END $$;
