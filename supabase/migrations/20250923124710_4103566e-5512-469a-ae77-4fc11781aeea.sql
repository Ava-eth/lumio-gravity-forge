-- Add live minting status and tags to collections table
ALTER TABLE public.collections 
ADD COLUMN IF NOT EXISTS is_live_minting BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS mint_start_date TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS mint_end_date TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT '{}';

-- Create index for better performance on live collections queries
CREATE INDEX IF NOT EXISTS idx_collections_live_minting ON public.collections(is_live_minting, mint_start_date, mint_end_date);
CREATE INDEX IF NOT EXISTS idx_collections_tags ON public.collections USING GIN(tags);

-- Update existing collections with sample live data for demo
UPDATE public.collections 
SET is_live_minting = true,
    mint_start_date = now() - interval '1 day',
    mint_end_date = now() + interval '7 days',
    tags = ARRAY['LIVE', 'Featured']
WHERE id IN (
  SELECT id FROM public.collections 
  ORDER BY created_at DESC 
  LIMIT 2
);

-- Create a function to check if a collection is currently live
CREATE OR REPLACE FUNCTION public.is_collection_live(collection_row public.collections)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN collection_row.is_live_minting = true 
    AND collection_row.mint_start_date <= now() 
    AND collection_row.mint_end_date >= now();
END;
$$ LANGUAGE plpgsql;

-- Create RLS policy for viewing live collections
CREATE POLICY "Anyone can view live collections" ON public.collections
FOR SELECT USING (
  is_live_minting = true 
  AND mint_start_date <= now() 
  AND mint_end_date >= now()
);