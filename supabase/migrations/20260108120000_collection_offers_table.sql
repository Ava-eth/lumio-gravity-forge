-- Collection Offers Table for Open Market V2
-- Tracks collection-wide offers made through TheOpenMarketV2 contract
-- Contract: 0x041e455Ab27EDc47b46592dBCEF4f43415029daD

-- Create collection_offers table
CREATE TABLE IF NOT EXISTS collection_offers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- On-chain data
    offer_id INTEGER NOT NULL,
    collection_address TEXT NOT NULL,
    offeror_address TEXT NOT NULL,
    offer_price NUMERIC NOT NULL, -- Price per NFT in G
    quantity INTEGER NOT NULL DEFAULT 1,
    remaining_quantity INTEGER, -- Tracks how many are left (NULL means same as quantity)
    expires_at TIMESTAMPTZ NOT NULL,
    is_active BOOLEAN DEFAULT true,
    
    -- Marketplace tracking (for V1/V2 support)
    marketplace TEXT NOT NULL DEFAULT 'open_market_v2',
    
    -- Transaction tracking
    transaction_hash TEXT,
    block_number BIGINT,
    
    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Unique constraint per offer ID and marketplace
    UNIQUE(offer_id, marketplace)
);

-- Indexes for fast lookups
CREATE INDEX IF NOT EXISTS idx_collection_offers_collection 
ON collection_offers(collection_address);

CREATE INDEX IF NOT EXISTS idx_collection_offers_offeror 
ON collection_offers(offeror_address);

CREATE INDEX IF NOT EXISTS idx_collection_offers_active 
ON collection_offers(is_active) WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_collection_offers_expires 
ON collection_offers(expires_at);

CREATE INDEX IF NOT EXISTS idx_collection_offers_marketplace 
ON collection_offers(marketplace);

-- Composite index for common queries
CREATE INDEX IF NOT EXISTS idx_collection_offers_collection_active 
ON collection_offers(collection_address, is_active, expires_at DESC) 
WHERE is_active = true;

-- Add comments
COMMENT ON TABLE collection_offers IS 
'Collection-wide offers from TheOpenMarketV2 (external NFT marketplace). Allows buyers to offer a price for any NFT in a collection.';

COMMENT ON COLUMN collection_offers.offer_id IS 
'On-chain offer ID from the smart contract';

COMMENT ON COLUMN collection_offers.collection_address IS 
'NFT collection contract address (lowercase)';

COMMENT ON COLUMN collection_offers.offeror_address IS 
'Wallet address that made the offer (lowercase)';

COMMENT ON COLUMN collection_offers.offer_price IS 
'Price per NFT in G tokens';

COMMENT ON COLUMN collection_offers.quantity IS 
'Number of NFTs the offeror is willing to buy at this price';

COMMENT ON COLUMN collection_offers.remaining_quantity IS 
'How many NFTs can still be sold to this offer (decrements on each accept)';

COMMENT ON COLUMN collection_offers.marketplace IS 
'Marketplace contract identifier: open_market_v2, marketplace_v2, etc.';

-- Enable Row Level Security
ALTER TABLE collection_offers ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Anyone can read collection offers (public marketplace data)
CREATE POLICY "Anyone can view collection offers" 
ON collection_offers FOR SELECT 
USING (true);

-- Only authenticated users can insert (via Supabase client after wallet connect)
CREATE POLICY "Authenticated users can insert offers" 
ON collection_offers FOR INSERT 
TO authenticated 
WITH CHECK (true);

-- Users can only update their own offers (via app after cancel)
CREATE POLICY "Users can update own offers" 
ON collection_offers FOR UPDATE 
TO authenticated 
USING (
    offeror_address = LOWER(auth.jwt() ->> 'wallet_address')
    OR EXISTS (
        SELECT 1 FROM users 
        WHERE wallet_address = offeror_address 
        AND id = auth.uid()
    )
);

-- Create function to decrement quantity (used when accepting offers)
CREATE OR REPLACE FUNCTION decrement_offer_quantity(p_offer_id INTEGER, p_marketplace TEXT DEFAULT 'open_market_v2')
RETURNS INTEGER AS $$
DECLARE
    new_quantity INTEGER;
BEGIN
    UPDATE collection_offers
    SET 
        remaining_quantity = COALESCE(remaining_quantity, quantity) - 1,
        is_active = CASE 
            WHEN COALESCE(remaining_quantity, quantity) - 1 <= 0 THEN false 
            ELSE is_active 
        END,
        updated_at = NOW()
    WHERE offer_id = p_offer_id 
    AND marketplace = p_marketplace
    AND is_active = true
    RETURNING COALESCE(remaining_quantity, quantity) INTO new_quantity;
    
    RETURN COALESCE(new_quantity, 0);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create view for active collection offers with formatted data
CREATE OR REPLACE VIEW active_collection_offers AS
SELECT 
    co.id,
    co.offer_id,
    co.collection_address,
    co.offeror_address,
    co.offer_price,
    co.quantity,
    COALESCE(co.remaining_quantity, co.quantity) AS remaining_quantity,
    co.expires_at,
    co.marketplace,
    co.transaction_hash,
    co.created_at,
    -- Collection info if available
    ecs.collection_name,
    ecs.profile_image AS collection_image,
    -- User info if available
    u.display_name AS offeror_username,
    u.avatar_url AS offeror_avatar
FROM collection_offers co
LEFT JOIN external_collection_settings ecs 
    ON ecs.contract_address = co.collection_address
LEFT JOIN users u 
    ON u.wallet_address = co.offeror_address
WHERE co.is_active = true 
  AND co.expires_at > NOW()
  AND COALESCE(co.remaining_quantity, co.quantity) > 0;

COMMENT ON VIEW active_collection_offers IS 
'Active collection offers with collection and user info joined';

-- Grant access to the view
GRANT SELECT ON active_collection_offers TO authenticated;
GRANT SELECT ON active_collection_offers TO anon;

-- Add trigger to auto-update updated_at
CREATE OR REPLACE FUNCTION update_collection_offers_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER collection_offers_updated_at
    BEFORE UPDATE ON collection_offers
    FOR EACH ROW
    EXECUTE FUNCTION update_collection_offers_updated_at();

-- Add collection_offer activity type if not exists
DO $$ 
BEGIN
    -- Update activities table to support collection_offer type
    -- The activity_type column should already be TEXT, but let's make sure
    -- it can accept 'collection_offer' as a value
    
    -- If there's a check constraint, we might need to alter it
    -- For now, just ensure the marketplace column exists
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'activities' 
        AND column_name = 'marketplace'
    ) THEN
        ALTER TABLE activities 
        ADD COLUMN marketplace TEXT;
        
        COMMENT ON COLUMN activities.marketplace IS 
        'Marketplace where activity occurred: marketplace_v1, marketplace_v2, open_market_v1, open_market_v2';
    END IF;
END $$;

-- Create index on activities marketplace
CREATE INDEX IF NOT EXISTS idx_activities_marketplace 
ON activities(marketplace);
