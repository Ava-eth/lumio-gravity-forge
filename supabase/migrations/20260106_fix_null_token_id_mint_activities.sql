-- Fix existing mint activities that have null token_id
-- This backfills token_id from nft_metadata based on matching collection_address and minter

-- ============================================================================
-- TEST QUERY: Preview what would be updated (run this first to verify)
-- ============================================================================
-- SELECT 
--   a.id,
--   a.activity_type,
--   a.collection_address,
--   a.from_address,
--   a.token_id as current_token_id,
--   a.created_at,
--   (
--     SELECT nm.token_id 
--     FROM public.nft_metadata nm 
--     WHERE nm.collection_address = a.collection_address
--       AND nm.owner_address = LOWER(a.from_address)
--       AND nm.created_at BETWEEN a.created_at - INTERVAL '10 minutes' AND a.created_at + INTERVAL '10 minutes'
--     ORDER BY ABS(EXTRACT(EPOCH FROM (nm.created_at - a.created_at)))
--     LIMIT 1
--   ) as would_be_token_id
-- FROM public.activities a
-- WHERE a.activity_type = 'mint'
--   AND a.token_id IS NULL
--   AND a.collection_address IS NOT NULL
--   AND a.from_address IS NOT NULL;

-- ============================================================================
-- ACTUAL UPDATE: For activities where we can match by from_address (minter) and collection,
-- find the NFT minted by that address in that collection closest to the activity time
-- ============================================================================
UPDATE public.activities a
SET token_id = (
  SELECT nm.token_id 
  FROM public.nft_metadata nm 
  WHERE nm.collection_address = a.collection_address
    AND nm.owner_address = LOWER(a.from_address)
    AND nm.created_at BETWEEN a.created_at - INTERVAL '10 minutes' AND a.created_at + INTERVAL '10 minutes'
  ORDER BY ABS(EXTRACT(EPOCH FROM (nm.created_at - a.created_at)))
  LIMIT 1
)
WHERE a.activity_type = 'mint'
  AND a.token_id IS NULL
  AND a.collection_address IS NOT NULL
  AND a.from_address IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM public.nft_metadata nm 
    WHERE nm.collection_address = a.collection_address
      AND nm.owner_address = LOWER(a.from_address)
  );

-- Log remaining unfixed records for manual review
-- SELECT id, collection_address, from_address, created_at, transaction_hash 
-- FROM public.activities 
-- WHERE activity_type = 'mint' AND token_id IS NULL;
