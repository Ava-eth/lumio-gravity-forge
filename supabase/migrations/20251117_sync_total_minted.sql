-- ============================================================================
-- SYNC TOTAL_MINTED FROM NFT_METADATA
-- ============================================================================
-- Problem: total_minted in user_contracts is always 0
-- Reality: Actual minted NFTs are tracked in nft_metadata table
-- Solution: Sync total_minted from nft_metadata and add trigger for auto-updates
-- ============================================================================

-- ============================================================================
-- STEP 1: Create function to sync total_minted
-- ============================================================================

CREATE OR REPLACE FUNCTION sync_collection_total_minted()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  updated_count INTEGER;
BEGIN
  -- Update total_minted for all collections based on nft_metadata
  WITH minted_counts AS (
    SELECT 
      LOWER(collection_address) as collection_address,
      COUNT(DISTINCT token_id) as minted_count
    FROM nft_metadata
    GROUP BY LOWER(collection_address)
  )
  UPDATE user_contracts uc
  SET 
    total_minted = COALESCE(mc.minted_count, 0),
    updated_at = NOW()
  FROM minted_counts mc
  WHERE LOWER(uc.contract_address) = mc.collection_address
    AND uc.total_minted != COALESCE(mc.minted_count, 0);
  
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RAISE NOTICE 'Synced total_minted for % collections from nft_metadata', updated_count;
END;
$$;

COMMENT ON FUNCTION sync_collection_total_minted() IS
'Synchronizes total_minted in user_contracts with actual minted count from nft_metadata table';

-- ============================================================================
-- STEP 2: Create trigger function to auto-update on mint
-- ============================================================================

CREATE OR REPLACE FUNCTION update_collection_total_minted()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- When a new NFT is minted (INSERT), increment total_minted
  IF (TG_OP = 'INSERT') THEN
    UPDATE user_contracts
    SET 
      total_minted = total_minted + 1,
      updated_at = NOW()
    WHERE LOWER(contract_address) = LOWER(NEW.collection_address);
    RETURN NEW;
  
  -- When an NFT is burned/deleted (DELETE), decrement total_minted
  ELSIF (TG_OP = 'DELETE') THEN
    UPDATE user_contracts
    SET 
      total_minted = GREATEST(0, total_minted - 1),
      updated_at = NOW()
    WHERE LOWER(contract_address) = LOWER(OLD.collection_address);
    RETURN OLD;
  END IF;
  
  RETURN NULL;
END;
$$;

COMMENT ON FUNCTION update_collection_total_minted() IS
'Trigger function to automatically update total_minted when NFTs are added/removed from nft_metadata';

-- ============================================================================
-- STEP 3: Create trigger on nft_metadata
-- ============================================================================

DROP TRIGGER IF EXISTS trigger_update_total_minted ON nft_metadata;

CREATE TRIGGER trigger_update_total_minted
  AFTER INSERT OR DELETE ON nft_metadata
  FOR EACH ROW
  EXECUTE FUNCTION update_collection_total_minted();

COMMENT ON TRIGGER trigger_update_total_minted ON nft_metadata IS
'Automatically updates user_contracts.total_minted when NFTs are minted or burned';

-- ============================================================================
-- STEP 4: Execute initial sync for existing data
-- ============================================================================

DO $$
DECLARE
  v_total_collections INTEGER;
  v_total_minted BIGINT;
BEGIN
  -- Count collections before sync
  SELECT COUNT(*) INTO v_total_collections FROM user_contracts;
  
  RAISE NOTICE 'Starting sync for % collections...', v_total_collections;
  
  -- Execute the sync
  PERFORM sync_collection_total_minted();
  
  -- Count total minted after sync
  SELECT SUM(uc.total_minted) INTO v_total_minted FROM user_contracts uc;
  
  RAISE NOTICE '✓ Sync complete! Total NFTs minted across all collections: %', COALESCE(v_total_minted, 0);
END $$;

-- ============================================================================
-- STEP 5: Verify results
-- ============================================================================

DO $$
DECLARE
  v_collections_with_mints INTEGER;
  v_sample_record RECORD;
BEGIN
  -- Count collections with minted NFTs
  SELECT COUNT(*) INTO v_collections_with_mints 
  FROM user_contracts 
  WHERE total_minted > 0;
  
  RAISE NOTICE '';
  RAISE NOTICE '========================================';
  RAISE NOTICE 'SYNC RESULTS';
  RAISE NOTICE '========================================';
  RAISE NOTICE 'Collections with minted NFTs: %', v_collections_with_mints;
  RAISE NOTICE '';
  RAISE NOTICE 'Top 5 collections by minted count:';
  
  FOR v_sample_record IN
    SELECT 
      contract_name,
      total_minted,
      max_supply,
      ROUND((total_minted::numeric / NULLIF(max_supply, 0)) * 100, 2) as mint_percentage
    FROM user_contracts
    WHERE total_minted > 0
    ORDER BY total_minted DESC
    LIMIT 5
  LOOP
    RAISE NOTICE '  - %: % / % (% percent minted)', 
      v_sample_record.contract_name,
      v_sample_record.total_minted,
      v_sample_record.max_supply,
      v_sample_record.mint_percentage;
  END LOOP;
  
  RAISE NOTICE '';
  RAISE NOTICE '✓ total_minted will now auto-update when NFTs are minted!';
END $$;
