-- Create collection_follows table for users to follow collections
CREATE TABLE IF NOT EXISTS public.collection_follows (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_wallet TEXT NOT NULL,
  collection_address TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- Ensure unique follows
  UNIQUE(user_wallet, collection_address)
);

-- Enable RLS
ALTER TABLE public.collection_follows ENABLE ROW LEVEL SECURITY;

-- Allow users to view all collection follows
CREATE POLICY "collection_follows_select_all"
ON public.collection_follows
FOR SELECT
USING (true);

-- Allow users to insert their own follows
CREATE POLICY "collection_follows_insert_own"
ON public.collection_follows
FOR INSERT
WITH CHECK (true);

-- Allow users to delete their own follows
CREATE POLICY "collection_follows_delete_own"
ON public.collection_follows
FOR DELETE
USING (true);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_collection_follows_user ON public.collection_follows(user_wallet);
CREATE INDEX IF NOT EXISTS idx_collection_follows_collection ON public.collection_follows(collection_address);

-- Add comment
COMMENT ON TABLE public.collection_follows IS 'Tracks which collections users follow';
