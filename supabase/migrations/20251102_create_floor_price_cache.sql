-- Create floor price cache table for tracking historical floor prices
CREATE TABLE IF NOT EXISTS public.collection_floor_price_cache (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  collection_address TEXT NOT NULL,
  floor_price NUMERIC NOT NULL,
  recorded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add index for faster queries
CREATE INDEX IF NOT EXISTS idx_collection_floor_price_cache_address 
  ON public.collection_floor_price_cache(collection_address);

CREATE INDEX IF NOT EXISTS idx_collection_floor_price_cache_recorded_at 
  ON public.collection_floor_price_cache(collection_address, recorded_at DESC);

-- Enable RLS
ALTER TABLE public.collection_floor_price_cache ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Allow public read access to floor price cache"
  ON public.collection_floor_price_cache
  FOR SELECT
  USING (true);

CREATE POLICY "Allow authenticated users to insert floor price cache"
  ON public.collection_floor_price_cache
  FOR INSERT
  WITH CHECK (true);

-- Add comment
COMMENT ON TABLE public.collection_floor_price_cache IS 'Stores historical floor prices for collections to track trends';
