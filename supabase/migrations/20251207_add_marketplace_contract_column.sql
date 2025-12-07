-- Migration: Add marketplace_contract column to track which marketplace an NFT is listed on
-- This enables V1/V2 delist detection

-- Add marketplace_contract column to nft_metadata
ALTER TABLE public.nft_metadata 
ADD COLUMN IF NOT EXISTS marketplace_contract text;

-- Add comment explaining the column
COMMENT ON COLUMN public.nft_metadata.marketplace_contract IS 
'The marketplace contract address where this NFT is listed. 
V1: 0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473
V2: 0x7626B51d7Dc02d4FFE15336fCF26BacEA2Ff6140
NULL means not listed or unknown (legacy data)';

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_nft_metadata_marketplace_contract 
ON public.nft_metadata(marketplace_contract) 
WHERE is_listed = true;

-- Backfill: Set existing listed NFTs to V1 marketplace (they were listed before V2 migration)
-- Only update NFTs that are currently listed and don't have a marketplace_contract set
UPDATE public.nft_metadata
SET marketplace_contract = '0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473'
WHERE is_listed = true 
  AND marketplace_contract IS NULL
  AND owner_address = '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473'; -- V1 marketplace owns listed NFTs

-- Also add to marketplace_items table if it exists and doesn't have the column
ALTER TABLE public.marketplace_items 
ADD COLUMN IF NOT EXISTS marketplace_contract text;

COMMENT ON COLUMN public.marketplace_items.marketplace_contract IS 
'The marketplace contract address for this listing';

-- Backfill marketplace_items with V1 address for existing active listings
UPDATE public.marketplace_items
SET marketplace_contract = '0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473'
WHERE is_active = true 
  AND marketplace_contract IS NULL;
