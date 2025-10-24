-- Create nft_metadata table for blockchain-synced NFT data
CREATE TABLE IF NOT EXISTS public.nft_metadata (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_address TEXT NOT NULL,
  token_id BIGINT NOT NULL,
  owner_address TEXT NOT NULL,
  name TEXT,
  description TEXT,
  image_url TEXT,
  price NUMERIC DEFAULT 0,
  metadata_uri TEXT,
  attributes JSONB DEFAULT '[]'::jsonb,
  is_listed BOOLEAN DEFAULT false,
  last_synced_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  chain_id INTEGER DEFAULT 1625,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- Unique constraint per NFT
  UNIQUE(collection_address, token_id)
);

-- Create indexes for fast queries
CREATE INDEX IF NOT EXISTS idx_nft_metadata_collection ON public.nft_metadata(collection_address);
CREATE INDEX IF NOT EXISTS idx_nft_metadata_owner ON public.nft_metadata(owner_address);
CREATE INDEX IF NOT EXISTS idx_nft_metadata_token_id ON public.nft_metadata(token_id);
CREATE INDEX IF NOT EXISTS idx_nft_metadata_listed ON public.nft_metadata(is_listed) WHERE is_listed = true;
CREATE INDEX IF NOT EXISTS idx_nft_metadata_last_synced ON public.nft_metadata(last_synced_at);

-- Enable RLS
ALTER TABLE public.nft_metadata ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "NFT metadata is viewable by everyone" 
ON public.nft_metadata FOR SELECT USING (true);

CREATE POLICY "System can insert metadata" 
ON public.nft_metadata FOR INSERT WITH CHECK (true);

CREATE POLICY "System can update metadata" 
ON public.nft_metadata FOR UPDATE USING (true);

-- Create sync status tracking table
CREATE TABLE IF NOT EXISTS public.nft_sync_status (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_address TEXT NOT NULL,
  sync_started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  sync_completed_at TIMESTAMP WITH TIME ZONE,
  tokens_synced INTEGER DEFAULT 0,
  tokens_failed INTEGER DEFAULT 0,
  total_tokens INTEGER DEFAULT 0,
  last_error TEXT,
  status TEXT DEFAULT 'pending', -- pending, running, completed, failed
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sync_status_collection ON public.nft_sync_status(collection_address);
CREATE INDEX IF NOT EXISTS idx_sync_status_status ON public.nft_sync_status(status);

-- Enable RLS
ALTER TABLE public.nft_sync_status ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Sync status is viewable by everyone" 
ON public.nft_sync_status FOR SELECT USING (true);

CREATE POLICY "System can manage sync status" 
ON public.nft_sync_status FOR ALL USING (true);

-- Create function to get collection stats from metadata
CREATE OR REPLACE FUNCTION public.get_collection_stats(collection_addr TEXT)
RETURNS TABLE(
  total_nfts BIGINT,
  total_owners BIGINT,
  floor_price NUMERIC,
  listed_count BIGINT,
  total_volume NUMERIC
) 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    COUNT(*)::BIGINT as total_nfts,
    COUNT(DISTINCT owner_address)::BIGINT as total_owners,
    MIN(price) FILTER (WHERE is_listed = true) as floor_price,
    COUNT(*) FILTER (WHERE is_listed = true)::BIGINT as listed_count,
    SUM(price) FILTER (WHERE is_listed = true) as total_volume
  FROM nft_metadata
  WHERE collection_address = collection_addr;
END;
$$;

-- Create trigger for updating updated_at
CREATE TRIGGER update_nft_metadata_updated_at 
BEFORE UPDATE ON public.nft_metadata
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();