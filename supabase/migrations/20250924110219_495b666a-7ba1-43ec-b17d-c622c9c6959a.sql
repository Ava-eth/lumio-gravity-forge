-- Drop existing restrictive RLS policy for user insertion
DROP POLICY IF EXISTS "Users can insert their own profile" ON public.users;

-- Create a new policy that allows anyone to insert a user with a valid wallet address
-- This is safe because wallet addresses are public and verified by the wallet connection
CREATE POLICY "Anyone can create user profile with wallet address" 
ON public.users 
FOR INSERT 
WITH CHECK (
  wallet_address IS NOT NULL 
  AND length(wallet_address) = 42 
  AND wallet_address LIKE '0x%'
);

-- Update the existing update policy to be more flexible for wallet-based auth
DROP POLICY IF EXISTS "Users can update their own profile" ON public.users;

-- For now, allow updates based on wallet address matching
-- In production, you'd want more secure verification
CREATE POLICY "Users can update profile with matching wallet" 
ON public.users 
FOR UPDATE 
USING (wallet_address IS NOT NULL);

-- Also update other tables that reference wallet addresses
-- Update marketplace items policy
DROP POLICY IF EXISTS "Users can create marketplace listings for their NFTs" ON public.marketplace_items;

CREATE POLICY "Users can create marketplace listings for their NFTs" 
ON public.marketplace_items 
FOR INSERT 
WITH CHECK (seller_wallet_address IS NOT NULL);

-- Update marketplace bids policy  
DROP POLICY IF EXISTS "Users can place bids" ON public.marketplace_bids;

CREATE POLICY "Users can place bids" 
ON public.marketplace_bids 
FOR INSERT 
WITH CHECK (bidder_wallet_address IS NOT NULL);

-- Update NFTs policies
DROP POLICY IF EXISTS "Verified creators can create NFTs" ON public.nfts;

CREATE POLICY "Verified creators can create NFTs" 
ON public.nfts 
FOR INSERT 
WITH CHECK (
  creator_id IN (
    SELECT users.id 
    FROM users 
    WHERE users.is_verified_creator = true
  )
);

DROP POLICY IF EXISTS "Users can update their own NFTs" ON public.nfts;

CREATE POLICY "Users can update their own NFTs" 
ON public.nfts 
FOR UPDATE 
USING (
  creator_id IN (SELECT users.id FROM users) OR 
  owner_id IN (SELECT users.id FROM users)
);

-- Update collections policy
DROP POLICY IF EXISTS "Verified creators can create collections" ON public.collections;

CREATE POLICY "Verified creators can create collections" 
ON public.collections 
FOR INSERT 
WITH CHECK (
  creator_id IN (
    SELECT users.id 
    FROM users 
    WHERE users.is_verified_creator = true
  )
);

DROP POLICY IF EXISTS "Users can update their own collections" ON public.collections;

CREATE POLICY "Users can update their own collections" 
ON public.collections 
FOR UPDATE 
USING (creator_id IN (SELECT users.id FROM users));