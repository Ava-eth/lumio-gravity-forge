-- Migration: Remove nft_id foreign key from marketplace_items
-- This allows us to drop the unused nfts table later
-- marketplace_items already has contract_address + token_id for NFT reference

-- Step 1: Make nft_id nullable (allow existing records to stay)
ALTER TABLE marketplace_items ALTER COLUMN nft_id DROP NOT NULL;

-- Step 2: Drop foreign key constraint to nfts table
ALTER TABLE marketplace_items DROP CONSTRAINT IF EXISTS marketplace_items_nft_id_fkey;

-- Step 3: Add comment explaining the change
COMMENT ON COLUMN marketplace_items.nft_id IS 
'DEPRECATED: Legacy column from nfts table. Use contract_address + token_id instead. Will be removed in future migration.';

-- The nft_id column is kept for now to avoid breaking existing code
-- It will be removed in a later migration after all code references are updated
