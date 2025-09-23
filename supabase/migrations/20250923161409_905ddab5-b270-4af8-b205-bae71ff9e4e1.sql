-- Create marketplace_items table for tracking NFTs listed for sale
CREATE TABLE public.marketplace_items (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  nft_id uuid NOT NULL,
  seller_wallet_address text NOT NULL,
  price numeric NOT NULL,
  currency text NOT NULL DEFAULT 'ETH',
  listing_type text NOT NULL DEFAULT 'fixed_price', -- 'fixed_price' or 'auction'
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  expires_at timestamp with time zone,
  
  -- Auction specific fields
  auction_id bigint,
  start_price numeric,
  reserve_price numeric,
  auction_start_time timestamp with time zone,
  auction_end_time timestamp with time zone,
  highest_bid numeric DEFAULT 0,
  highest_bidder_wallet text,
  
  -- Contract interaction fields
  token_id bigint,
  contract_address text,
  transaction_hash text,
  
  CONSTRAINT marketplace_items_nft_id_fkey FOREIGN KEY (nft_id) REFERENCES public.nfts(id) ON DELETE CASCADE
);

-- Create marketplace_bids table for tracking auction bids
CREATE TABLE public.marketplace_bids (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  marketplace_item_id uuid NOT NULL,
  bidder_wallet_address text NOT NULL,
  bid_amount numeric NOT NULL,
  currency text NOT NULL DEFAULT 'ETH',
  transaction_hash text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  is_winning_bid boolean DEFAULT false,
  
  CONSTRAINT marketplace_bids_item_id_fkey FOREIGN KEY (marketplace_item_id) REFERENCES public.marketplace_items(id) ON DELETE CASCADE
);

-- Create indexes for better performance
CREATE INDEX idx_marketplace_items_active ON public.marketplace_items(is_active);
CREATE INDEX idx_marketplace_items_listing_type ON public.marketplace_items(listing_type);
CREATE INDEX idx_marketplace_items_seller ON public.marketplace_items(seller_wallet_address);
CREATE INDEX idx_marketplace_items_price ON public.marketplace_items(price);
CREATE INDEX idx_marketplace_bids_item_id ON public.marketplace_bids(marketplace_item_id);
CREATE INDEX idx_marketplace_bids_bidder ON public.marketplace_bids(bidder_wallet_address);

-- Enable RLS on marketplace tables
ALTER TABLE public.marketplace_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketplace_bids ENABLE ROW LEVEL SECURITY;

-- RLS Policies for marketplace_items
CREATE POLICY "Marketplace items are viewable by everyone" 
ON public.marketplace_items 
FOR SELECT 
USING (true);

CREATE POLICY "Users can create marketplace listings for their NFTs" 
ON public.marketplace_items 
FOR INSERT 
WITH CHECK (
  seller_wallet_address = current_setting('request.jwt.claim.wallet_address', true)
  AND nft_id IN (
    SELECT nfts.id FROM nfts 
    JOIN users ON users.id = nfts.owner_id 
    WHERE users.wallet_address = current_setting('request.jwt.claim.wallet_address', true)
  )
);

CREATE POLICY "Users can update their own marketplace listings" 
ON public.marketplace_items 
FOR UPDATE 
USING (seller_wallet_address = current_setting('request.jwt.claim.wallet_address', true));

-- RLS Policies for marketplace_bids
CREATE POLICY "Marketplace bids are viewable by everyone" 
ON public.marketplace_bids 
FOR SELECT 
USING (true);

CREATE POLICY "Users can place bids" 
ON public.marketplace_bids 
FOR INSERT 
WITH CHECK (bidder_wallet_address = current_setting('request.jwt.claim.wallet_address', true));

-- Create trigger to update updated_at column
CREATE TRIGGER update_marketplace_items_updated_at
    BEFORE UPDATE ON public.marketplace_items
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- Create function to get active marketplace items with NFT details
CREATE OR REPLACE FUNCTION public.get_marketplace_items_with_nft_details()
RETURNS TABLE (
  marketplace_item_id uuid,
  nft_id uuid,
  nft_name text,
  nft_description text,
  nft_image_url text,
  nft_attributes jsonb,
  creator_wallet text,
  owner_wallet text,
  seller_wallet text,
  price numeric,
  currency text,
  listing_type text,
  created_at timestamp with time zone,
  expires_at timestamp with time zone,
  auction_end_time timestamp with time zone,
  highest_bid numeric,
  token_id bigint,
  contract_address text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    mi.id as marketplace_item_id,
    n.id as nft_id,
    n.name as nft_name,
    n.description as nft_description,
    n.image_url as nft_image_url,
    n.attributes as nft_attributes,
    creator.wallet_address as creator_wallet,
    owner.wallet_address as owner_wallet,
    mi.seller_wallet_address as seller_wallet,
    mi.price,
    mi.currency,
    mi.listing_type,
    mi.created_at,
    mi.expires_at,
    mi.auction_end_time,
    mi.highest_bid,
    mi.token_id,
    mi.contract_address
  FROM marketplace_items mi
  JOIN nfts n ON mi.nft_id = n.id
  JOIN users creator ON n.creator_id = creator.id
  JOIN users owner ON n.owner_id = owner.id
  WHERE mi.is_active = true
    AND (mi.expires_at IS NULL OR mi.expires_at > now())
  ORDER BY mi.created_at DESC;
END;
$$;