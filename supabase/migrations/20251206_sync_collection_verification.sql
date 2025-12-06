-- Migration: Sync Collection Verification with Creator Verification Status
-- 
-- IMPORTANT: Verified badge logic requires BOTH conditions:
--   1. Creator is verified (users.is_verified_creator = true)
--   2. Collection is verified on-chain (Open Marketplace verifiedCollections mapping = true)
--
-- This migration syncs user_contracts.is_verified with creator status for internal tracking,
-- but the frontend MUST also check on-chain verification before showing badge.

-- Step 1: Update existing contracts to match creator verification status
UPDATE user_contracts
SET is_verified = users.is_verified_creator
FROM users
WHERE user_contracts.user_id = users.id;

-- Step 2: Create function to sync verification when user verification status changes
CREATE OR REPLACE FUNCTION sync_contract_verification()
RETURNS TRIGGER AS $$
BEGIN
  -- When a user's is_verified_creator status changes, update all their contracts
  UPDATE user_contracts
  SET is_verified = NEW.is_verified_creator,
      updated_at = NOW()
  WHERE user_id = NEW.id;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Step 3: Create trigger on users table
DROP TRIGGER IF EXISTS sync_contract_verification_trigger ON users;
CREATE TRIGGER sync_contract_verification_trigger
  AFTER UPDATE OF is_verified_creator ON users
  FOR EACH ROW
  WHEN (OLD.is_verified_creator IS DISTINCT FROM NEW.is_verified_creator)
  EXECUTE FUNCTION sync_contract_verification();

-- Step 4: Create function to auto-set verification when creating new contract
CREATE OR REPLACE FUNCTION set_contract_verification_on_insert()
RETURNS TRIGGER AS $$
BEGIN
  -- When a new contract is created, set is_verified based on creator status
  SELECT is_verified_creator INTO NEW.is_verified
  FROM users
  WHERE id = NEW.user_id;
  
  -- If user not found or not verified, default to false
  NEW.is_verified := COALESCE(NEW.is_verified, false);
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Step 5: Create trigger for new contracts
DROP TRIGGER IF EXISTS set_contract_verification_on_insert_trigger ON user_contracts;
CREATE TRIGGER set_contract_verification_on_insert_trigger
  BEFORE INSERT ON user_contracts
  FOR EACH ROW
  EXECUTE FUNCTION set_contract_verification_on_insert();

-- Step 6: Add comment explaining the is_verified field
COMMENT ON COLUMN user_contracts.is_verified IS 'Auto-synced with creator verification status (users.is_verified_creator). Collections from verified creators automatically show verified badge.';

-- Verification query to check the sync worked
DO $$
DECLARE
  synced_count INTEGER;
  total_verified_creator_contracts INTEGER;
BEGIN
  -- Count contracts that should be verified (creator is verified)
  SELECT COUNT(*)
  INTO total_verified_creator_contracts
  FROM user_contracts uc
  JOIN users u ON uc.user_id = u.id
  WHERE u.is_verified_creator = true;
  
  -- Count contracts that are now verified
  SELECT COUNT(*)
  INTO synced_count
  FROM user_contracts
  WHERE is_verified = true;
  
  RAISE NOTICE '✅ Synced % contracts from verified creators', synced_count;
  RAISE NOTICE '📊 Total contracts from verified creators: %', total_verified_creator_contracts;
END $$;
