-- Create activities table for tracking on-chain activity
CREATE TABLE IF NOT EXISTS public.activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  nft_id UUID REFERENCES public.nfts(id) ON DELETE CASCADE,
  collection_id UUID REFERENCES public.collections(id) ON DELETE CASCADE,
  activity_type TEXT NOT NULL CHECK (activity_type IN ('mint', 'list', 'sale', 'transfer', 'like', 'deploy')),
  from_address TEXT,
  to_address TEXT,
  price DECIMAL(20, 8),
  currency TEXT DEFAULT 'G',
  transaction_hash TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Activities are viewable by everyone" 
ON public.activities 
FOR SELECT 
USING (true);

CREATE POLICY "Users can create their own activity records" 
ON public.activities 
FOR INSERT 
WITH CHECK (
  user_id IN (
    SELECT id FROM public.users 
    WHERE wallet_address IS NOT NULL
  )
);

-- Create index for better performance
CREATE INDEX idx_activities_user_id ON public.activities(user_id);
CREATE INDEX idx_activities_created_at ON public.activities(created_at DESC);
CREATE INDEX idx_activities_type ON public.activities(activity_type);
CREATE INDEX idx_activities_addresses ON public.activities(from_address, to_address);