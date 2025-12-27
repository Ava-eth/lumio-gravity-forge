-- Backfill mint activities from nft_metadata table
-- This creates mint activities for NFTs that don't already have one recorded
-- Only includes token_ids that fit in INTEGER range (< 2147483647)

INSERT INTO activities (
  activity_type,
  from_address,
  collection_address,
  token_id,
  nft_name,
  nft_image_url,
  created_at
)
SELECT 
  'mint' as activity_type,
  nm.owner_address as from_address,
  nm.collection_address,
  nm.token_id::INTEGER,
  nm.name as nft_name,
  nm.image_url as nft_image_url,
  nm.created_at
FROM nft_metadata nm
WHERE NOT EXISTS (
  SELECT 1 FROM activities a 
  WHERE a.collection_address = nm.collection_address 
  AND a.token_id = nm.token_id::INTEGER
  AND a.activity_type = 'mint'
)
AND nm.collection_address IS NOT NULL
AND nm.token_id IS NOT NULL
AND nm.token_id < 2147483647;
