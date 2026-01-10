-- ============================================================================
-- Fix Lumio Factory Collection Sync to marketplace_collections
-- Date: 2026-01-10
-- 
-- Issues fixed:
-- 1. deployer_address was using user_id (UUID) instead of wallet_address
-- 2. Trigger only fired for is_public = true (but new collections default null)
-- 3. Need to get wallet_address from users table via join
-- ============================================================================

-- ============================================================================
-- Step 1: Update user_contracts to default is_public = true
-- New collections should be visible by default
-- ============================================================================
ALTER TABLE user_contracts 
  ALTER COLUMN is_public SET DEFAULT true;

-- Set existing null values to true
UPDATE user_contracts 
SET is_public = true 
WHERE is_public IS NULL;

-- ============================================================================
-- Step 2: Improved sync function that gets wallet address properly
-- ============================================================================
CREATE OR REPLACE FUNCTION sync_lumio_factory_collection()
RETURNS TRIGGER AS $$
DECLARE
  v_wallet_address TEXT;
BEGIN
  -- Get the creator's wallet address from users table
  SELECT wallet_address INTO v_wallet_address
  FROM users
  WHERE id = NEW.user_id;

  -- Insert or update the collection in marketplace_collections
  INSERT INTO marketplace_collections (
    collection_address,
    collection_name,
    collection_symbol,
    collection_image,
    collection_type,
    total_supply,
    is_verified,
    is_featured,
    category,
    deployer_address,
    first_seen_at,
    last_synced_at,
    updated_at
  )
  VALUES (
    LOWER(NEW.contract_address),
    NEW.contract_name,
    NEW.contract_symbol,
    NEW.display_image,
    'lumio_factory',
    COALESCE(NEW.max_supply, 0),
    COALESCE(NEW.is_verified, false),
    COALESCE(NEW.is_featured, false),
    NEW.category,
    LOWER(v_wallet_address), -- Use actual wallet address
    COALESCE(NEW.deployed_at, NOW()),
    NOW(),
    NOW()
  )
  ON CONFLICT (collection_address) 
  DO UPDATE SET
    collection_name = EXCLUDED.collection_name,
    collection_symbol = EXCLUDED.collection_symbol,
    collection_image = COALESCE(EXCLUDED.collection_image, marketplace_collections.collection_image),
    total_supply = COALESCE(EXCLUDED.total_supply, marketplace_collections.total_supply),
    is_verified = COALESCE(EXCLUDED.is_verified, marketplace_collections.is_verified),
    is_featured = COALESCE(EXCLUDED.is_featured, marketplace_collections.is_featured),
    category = COALESCE(EXCLUDED.category, marketplace_collections.category),
    deployer_address = COALESCE(EXCLUDED.deployer_address, marketplace_collections.deployer_address),
    last_synced_at = NOW(),
    updated_at = NOW();

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- Step 3: Recreate trigger without is_public restriction
-- ============================================================================
DROP TRIGGER IF EXISTS trigger_sync_lumio_factory_collection ON user_contracts;
CREATE TRIGGER trigger_sync_lumio_factory_collection
  AFTER INSERT OR UPDATE ON user_contracts
  FOR EACH ROW
  EXECUTE FUNCTION sync_lumio_factory_collection();

-- ============================================================================
-- Step 4: Re-sync all existing Lumio Factory collections
-- This ensures all existing collections are in marketplace_collections
-- with correct deployer_address (wallet address, not UUID)
-- ============================================================================
INSERT INTO marketplace_collections (
  collection_address,
  collection_name,
  collection_symbol,
  collection_image,
  collection_type,
  total_supply,
  is_verified,
  is_featured,
  category,
  deployer_address,
  first_seen_at,
  last_synced_at
)
SELECT 
  LOWER(uc.contract_address),
  uc.contract_name,
  uc.contract_symbol,
  uc.display_image,
  'lumio_factory',
  COALESCE(uc.max_supply, 0),
  COALESCE(uc.is_verified, false),
  COALESCE(uc.is_featured, false),
  uc.category,
  LOWER(u.wallet_address), -- Get actual wallet address from users
  COALESCE(uc.deployed_at, uc.created_at),
  NOW()
FROM user_contracts uc
JOIN users u ON uc.user_id = u.id
ON CONFLICT (collection_address) 
DO UPDATE SET
  collection_name = EXCLUDED.collection_name,
  collection_symbol = EXCLUDED.collection_symbol,
  collection_image = COALESCE(EXCLUDED.collection_image, marketplace_collections.collection_image),
  total_supply = COALESCE(EXCLUDED.total_supply, marketplace_collections.total_supply),
  is_verified = COALESCE(EXCLUDED.is_verified, marketplace_collections.is_verified),
  is_featured = COALESCE(EXCLUDED.is_featured, marketplace_collections.is_featured),
  category = COALESCE(EXCLUDED.category, marketplace_collections.category),
  deployer_address = COALESCE(EXCLUDED.deployer_address, marketplace_collections.deployer_address),
  last_synced_at = NOW(),
  updated_at = NOW();

-- ============================================================================
-- Step 5: Add display_image column to user_contracts if missing
-- (Some older migrations may not have this)
-- ============================================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'user_contracts' AND column_name = 'display_image'
  ) THEN
    ALTER TABLE user_contracts ADD COLUMN display_image TEXT;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'user_contracts' AND column_name = 'is_public'
  ) THEN
    ALTER TABLE user_contracts ADD COLUMN is_public BOOLEAN DEFAULT true;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'user_contracts' AND column_name = 'is_featured'
  ) THEN
    ALTER TABLE user_contracts ADD COLUMN is_featured BOOLEAN DEFAULT false;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'user_contracts' AND column_name = 'category'
  ) THEN
    ALTER TABLE user_contracts ADD COLUMN category TEXT;
  END IF;
END $$;

-- ============================================================================
-- Log completion
-- ============================================================================
DO $$
DECLARE
  synced_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO synced_count 
  FROM marketplace_collections 
  WHERE collection_type = 'lumio_factory';
  
  RAISE NOTICE 'Lumio Factory sync completed. Total collections: %', synced_count;
END $$;
