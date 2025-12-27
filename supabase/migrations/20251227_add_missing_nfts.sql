-- Add 3 missing NFTs to nft_metadata table for collection 0xe433592c7fbb3d995dfbbcb6bc2ff0b73c76f7de
-- These NFTs exist on-chain but were never synced to the database

INSERT INTO nft_metadata (
  collection_address,
  token_id,
  name,
  description,
  image_url,
  owner_address,
  token_uri,
  created_at
)
VALUES 
  (
    '0xe433592c7fbb3d995dfbbcb6bc2ff0b73c76f7de',
    499,
    'Lumio Welcome Pass #499',
    'Your first NFT on the Lumio Marketplace and the official start of your journey.',
    'https://pub-7d8f128a78dd4918a6034b2bcfb8b5bd.r2.dev/499.png',
    '0xe7839e5f3967b14cdf77c61208e8b1f58c9afc36',
    'https://pub-7d8f128a78dd4918a6034b2bcfb8b5bd.r2.dev/499.json',
    NOW()
  ),
  (
    '0xe433592c7fbb3d995dfbbcb6bc2ff0b73c76f7de',
    503,
    'Lumio Welcome Pass #503',
    'Your first NFT on the Lumio Marketplace and the official start of your journey.',
    'https://pub-7d8f128a78dd4918a6034b2bcfb8b5bd.r2.dev/503.png',
    '0xde3c311605c4c035db63ad772cd4cfe327e36cda',
    'https://pub-7d8f128a78dd4918a6034b2bcfb8b5bd.r2.dev/503.json',
    NOW()
  ),
  (
    '0xe433592c7fbb3d995dfbbcb6bc2ff0b73c76f7de',
    520,
    'Lumio Welcome Pass #520',
    'Your first NFT on the Lumio Marketplace and the official start of your journey.',
    'https://pub-7d8f128a78dd4918a6034b2bcfb8b5bd.r2.dev/520.png',
    '0x525868063dfb084a3542e2dfeb60d81e21d79c31',
    'https://pub-7d8f128a78dd4918a6034b2bcfb8b5bd.r2.dev/520.json',
    NOW()
  )
ON CONFLICT (collection_address, token_id) DO NOTHING;

-- Also add mint activities for these 3 NFTs
INSERT INTO activities (
  activity_type,
  from_address,
  collection_address,
  token_id,
  nft_name,
  nft_image_url,
  created_at
)
VALUES
  (
    'mint',
    '0xe7839e5f3967b14cdf77c61208e8b1f58c9afc36',
    '0xe433592c7fbb3d995dfbbcb6bc2ff0b73c76f7de',
    499,
    'Lumio Welcome Pass #499',
    'https://pub-7d8f128a78dd4918a6034b2bcfb8b5bd.r2.dev/499.png',
    NOW()
  ),
  (
    'mint',
    '0xde3c311605c4c035db63ad772cd4cfe327e36cda',
    '0xe433592c7fbb3d995dfbbcb6bc2ff0b73c76f7de',
    503,
    'Lumio Welcome Pass #503',
    'https://pub-7d8f128a78dd4918a6034b2bcfb8b5bd.r2.dev/503.png',
    NOW()
  ),
  (
    'mint',
    '0x525868063dfb084a3542e2dfeb60d81e21d79c31',
    '0xe433592c7fbb3d995dfbbcb6bc2ff0b73c76f7de',
    520,
    'Lumio Welcome Pass #520',
    'https://pub-7d8f128a78dd4918a6034b2bcfb8b5bd.r2.dev/520.png',
    NOW()
  );
