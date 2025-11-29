-- Update ALL Shard collection tokens to use R2 URLs (Pinata service suspended)
UPDATE nft_metadata 
SET 
  image_url = 'https://pub-947c6214c0e141059634442edf3db4bc.r2.dev/' || token_id || '.png',
  metadata_uri = 'https://pub-947c6214c0e141059634442edf3db4bc.r2.dev/' || token_id || '.json',
  last_synced_at = now()
WHERE collection_address = '0x74316de712d9db0eb8c2f247ff7689154def6c7b';