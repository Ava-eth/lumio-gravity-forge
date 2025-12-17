-- Add rarity score and rank fields to nft_metadata table
-- These will be populated from:
-- 1. Lumio Factory NFTs: extracted from metadata.attributes if present
-- 2. External NFTs: provided by indexer API response

ALTER TABLE public.nft_metadata 
ADD COLUMN IF NOT EXISTS rarity_score NUMERIC,
ADD COLUMN IF NOT EXISTS rarity_rank INTEGER,
ADD COLUMN IF NOT EXISTS external_url TEXT,
ADD COLUMN IF NOT EXISTS animation_url TEXT;

-- Create index for rarity queries (useful for sorting by rarity)
CREATE INDEX IF NOT EXISTS idx_nft_metadata_rarity_rank 
ON public.nft_metadata(collection_address, rarity_rank) 
WHERE rarity_rank IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_nft_metadata_rarity_score 
ON public.nft_metadata(collection_address, rarity_score DESC) 
WHERE rarity_score IS NOT NULL;

-- Comments for documentation
COMMENT ON COLUMN public.nft_metadata.rarity_score IS 'Rarity score calculated from trait distribution. Higher = rarer. NULL if not available.';
COMMENT ON COLUMN public.nft_metadata.rarity_rank IS 'Rank within collection based on rarity (1 = rarest). NULL if not available.';
COMMENT ON COLUMN public.nft_metadata.external_url IS 'External URL from metadata (OpenSea, etc.)';
COMMENT ON COLUMN public.nft_metadata.animation_url IS 'Animation URL for video/3D NFTs';
