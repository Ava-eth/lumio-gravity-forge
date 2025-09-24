-- Add missing columns to marketplace_items for live trading
ALTER TABLE marketplace_items 
ADD COLUMN IF NOT EXISTS seller_id UUID REFERENCES users(id),
ADD COLUMN IF NOT EXISTS buyer_id UUID REFERENCES users(id),
ADD COLUMN IF NOT EXISTS sold_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS platform_fee NUMERIC DEFAULT 0.025; -- 2.5% platform fee

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_marketplace_items_seller ON marketplace_items(seller_wallet_address);
CREATE INDEX IF NOT EXISTS idx_marketplace_items_active ON marketplace_items(is_active) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_marketplace_items_listing_type ON marketplace_items(listing_type);
CREATE INDEX IF NOT EXISTS idx_marketplace_bids_item ON marketplace_bids(marketplace_item_id);
CREATE INDEX IF NOT EXISTS idx_marketplace_bids_bidder ON marketplace_bids(bidder_wallet_address);

-- Function to get active marketplace items with full details
CREATE OR REPLACE FUNCTION get_active_marketplace_items()
RETURNS TABLE(
  marketplace_item_id UUID,
  nft_id UUID,
  nft_name TEXT,
  nft_description TEXT,
  nft_image_url TEXT,
  nft_attributes JSONB,
  creator_wallet TEXT,
  owner_wallet TEXT,
  seller_wallet TEXT,
  price NUMERIC,
  currency TEXT,
  listing_type TEXT,
  created_at TIMESTAMP WITH TIME ZONE,
  expires_at TIMESTAMP WITH TIME ZONE,
  auction_end_time TIMESTAMP WITH TIME ZONE,
  highest_bid NUMERIC,
  highest_bidder_wallet TEXT,
  token_id BIGINT,
  contract_address TEXT,
  total_bids BIGINT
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
    mi.highest_bidder_wallet,
    mi.token_id,
    mi.contract_address,
    COALESCE(bid_counts.total_bids, 0) as total_bids
  FROM marketplace_items mi
  JOIN nfts n ON mi.nft_id = n.id
  JOIN users creator ON n.creator_id = creator.id
  JOIN users owner ON n.owner_id = owner.id
  LEFT JOIN (
    SELECT 
      marketplace_item_id,
      COUNT(*) as total_bids
    FROM marketplace_bids 
    GROUP BY marketplace_item_id
  ) bid_counts ON mi.id = bid_counts.marketplace_item_id
  WHERE mi.is_active = true
    AND (mi.expires_at IS NULL OR mi.expires_at > now())
    AND (mi.auction_end_time IS NULL OR mi.auction_end_time > now())
  ORDER BY mi.created_at DESC;
END;
$$;

-- Function to get marketplace stats for a user
CREATE OR REPLACE FUNCTION get_user_marketplace_stats(user_wallet TEXT)
RETURNS TABLE(
  items_listed BIGINT,
  items_sold BIGINT,
  total_sales_value NUMERIC,
  active_bids BIGINT,
  won_auctions BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    COALESCE(listed.count, 0) as items_listed,
    COALESCE(sold.count, 0) as items_sold,
    COALESCE(sold.total_value, 0) as total_sales_value,
    COALESCE(bids.count, 0) as active_bids,
    COALESCE(won.count, 0) as won_auctions
  FROM (
    SELECT 1 as dummy
  ) d
  LEFT JOIN (
    SELECT COUNT(*) as count
    FROM marketplace_items 
    WHERE seller_wallet_address = user_wallet
  ) listed ON true
  LEFT JOIN (
    SELECT COUNT(*) as count, SUM(price) as total_value
    FROM marketplace_items 
    WHERE seller_wallet_address = user_wallet AND is_active = false AND buyer_id IS NOT NULL
  ) sold ON true
  LEFT JOIN (
    SELECT COUNT(*) as count
    FROM marketplace_bids mb
    JOIN marketplace_items mi ON mb.marketplace_item_id = mi.id
    WHERE mb.bidder_wallet_address = user_wallet AND mi.is_active = true
  ) bids ON true
  LEFT JOIN (
    SELECT COUNT(*) as count
    FROM marketplace_items 
    WHERE highest_bidder_wallet = user_wallet AND is_active = false AND listing_type = 'auction'
  ) won ON true;
END;
$$;