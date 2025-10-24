-- Make nft_id nullable in nft_likes and nft_views since we now use collection_address + token_id
ALTER TABLE nft_likes ALTER COLUMN nft_id DROP NOT NULL;
ALTER TABLE nft_views ALTER COLUMN nft_id DROP NOT NULL;