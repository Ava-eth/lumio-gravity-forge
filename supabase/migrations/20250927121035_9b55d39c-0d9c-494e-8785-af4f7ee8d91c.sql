-- Enable RLS on nft_likes table if it exists
ALTER TABLE public.nft_likes ENABLE ROW LEVEL SECURITY;

-- Create policies for nft_likes table
CREATE POLICY "NFT likes are viewable by everyone" 
ON public.nft_likes 
FOR SELECT 
USING (true);

CREATE POLICY "Users can like NFTs" 
ON public.nft_likes 
FOR INSERT 
WITH CHECK (user_id IN (SELECT users.id FROM users WHERE users.wallet_address IS NOT NULL));

CREATE POLICY "Users can unlike NFTs" 
ON public.nft_likes 
FOR DELETE 
USING (user_id IN (SELECT users.id FROM users WHERE users.wallet_address IS NOT NULL));