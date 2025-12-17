-- RPC functions for priority-sorted creators and collections

-- Drop existing functions first since we're changing return types
DROP FUNCTION IF EXISTS get_priority_sorted_creators(integer, integer);
DROP FUNCTION IF EXISTS get_priority_sorted_collections(integer, integer);

-- Function to get creators with priority sorting
CREATE OR REPLACE FUNCTION get_priority_sorted_creators(
  limit_count INTEGER DEFAULT 50,
  offset_count INTEGER DEFAULT 0
)
RETURNS TABLE (
  id UUID,
  wallet_address TEXT,
  display_name TEXT,
  bio TEXT,
  avatar_url TEXT,
  banner_url TEXT,
  twitter_url TEXT,
  discord_username TEXT,
  website_url TEXT,
  galxe_passport_verified BOOLEAN,
  collections_deployed INTEGER,
  creator_profile_priority INTEGER,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    u.id,
    u.wallet_address,
    u.display_name,
    u.bio,
    u.avatar_url,
    u.banner_url,
    u.twitter_url,
    u.discord_username,
    u.website_url,
    u.galxe_passport_verified,
    u.collections_deployed,
    COALESCE(u.creator_profile_priority, 0) as creator_profile_priority,
    u.created_at
  FROM users u
  WHERE u.collections_deployed > 0
  ORDER BY 
    COALESCE(u.creator_profile_priority, 0) DESC,  -- Highest priority first
    u.galxe_passport_verified DESC,                 -- Verified creators next
    u.collections_deployed DESC,                    -- Most prolific creators
    u.created_at DESC                               -- Newest creators last
  LIMIT limit_count
  OFFSET offset_count;
END;
$$;

-- Function to get collections with marketplace priority sorting
CREATE OR REPLACE FUNCTION get_priority_sorted_collections(
  limit_count INTEGER DEFAULT 50,
  offset_count INTEGER DEFAULT 0
)
RETURNS TABLE (
  contract_id UUID,
  contract_address TEXT,
  contract_name TEXT,
  creator_wallet TEXT,
  creator_username TEXT,
  is_public BOOLEAN,
  is_featured BOOLEAN,
  collection_page_priority INTEGER,
  deployed_at TIMESTAMPTZ,
  total_supply BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    uc.id as contract_id,
    uc.contract_address,
    uc.contract_name,
    u.wallet_address as creator_wallet,
    u.username as creator_username,
    uc.is_public,
    COALESCE(uc.is_featured, false) as is_featured,
    COALESCE(uc.collection_page_priority, 0) as collection_page_priority,
    uc.deployed_at,
    uc.max_supply as total_supply
  FROM user_contracts uc
  LEFT JOIN users u ON u.id = uc.user_id
  WHERE uc.is_public = true
  ORDER BY 
    COALESCE(uc.collection_page_priority, 0) DESC,  -- Highest priority first
    COALESCE(uc.is_featured, false) DESC,           -- Featured collections next
    uc.deployed_at DESC                              -- Newest collections last
  LIMIT limit_count
  OFFSET offset_count;
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION get_priority_sorted_creators TO authenticated;
GRANT EXECUTE ON FUNCTION get_priority_sorted_creators TO anon;
GRANT EXECUTE ON FUNCTION get_priority_sorted_collections TO authenticated;
GRANT EXECUTE ON FUNCTION get_priority_sorted_collections TO anon;

-- Add comments
COMMENT ON FUNCTION get_priority_sorted_creators IS 'Returns creators sorted by priority (1000+ official, 100-999 featured, 0-99 community), then verification, then collections count';
COMMENT ON FUNCTION get_priority_sorted_collections IS 'Returns collections sorted by marketplace priority (1000+ official, 100-999 featured, 0-99 community), then featured status, then date';
