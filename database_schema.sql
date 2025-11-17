Initialising login role...
Dumping schemas from remote database...



SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


CREATE SCHEMA IF NOT EXISTS "public";


ALTER SCHEMA "public" OWNER TO "pg_database_owner";


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE TYPE "public"."support_priority" AS ENUM (
    'low',
    'normal',
    'high',
    'urgent'
);


ALTER TYPE "public"."support_priority" OWNER TO "postgres";


CREATE TYPE "public"."support_ticket_status" AS ENUM (
    'open',
    'in_progress',
    'resolved',
    'closed'
);


ALTER TYPE "public"."support_ticket_status" OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."cache_floor_prices"() RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  -- Insert new floor price entries from nft_metadata
  INSERT INTO collection_floor_price_cache (collection_address, floor_price, timestamp)
  SELECT 
    collection_address,
    MIN(price) as floor_price,
    NOW() as timestamp
  FROM nft_metadata
  WHERE is_listed = true
  AND price > 0
  GROUP BY collection_address;
END;
$$;


ALTER FUNCTION "public"."cache_floor_prices"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."calculate_staking_rewards"("p_staker_wallet" "text", "p_collection_address" "text", "p_token_id" bigint) RETURNS numeric
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_apy_rate NUMERIC;
  v_stake_start TIMESTAMP WITH TIME ZONE;
  v_last_claim TIMESTAMP WITH TIME ZONE;
  v_time_staked NUMERIC;
  v_rewards NUMERIC;
BEGIN
  -- Get staking info
  SELECT apy_rate, stake_start_time, last_reward_claim
  INTO v_apy_rate, v_stake_start, v_last_claim
  FROM nft_staking_rewards
  WHERE staker_wallet = p_staker_wallet
    AND collection_address = p_collection_address
    AND token_id = p_token_id
    AND is_active = true;
  
  IF NOT FOUND THEN
    RETURN 0;
  END IF;
  
  -- Calculate time staked in years since last claim (or start)
  v_time_staked := EXTRACT(EPOCH FROM (NOW() - COALESCE(v_last_claim, v_stake_start))) / (365.25 * 24 * 60 * 60);
  
  -- Calculate rewards: 1 G base * APY rate * time staked
  v_rewards := 1 * (v_apy_rate / 100) * v_time_staked;
  
  RETURN v_rewards;
END;
$$;


ALTER FUNCTION "public"."calculate_staking_rewards"("p_staker_wallet" "text", "p_collection_address" "text", "p_token_id" bigint) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."can_view_user_profile"("viewer_wallet" "text", "target_user_id" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  -- Users can always view their own profile
  IF EXISTS (
    SELECT 1 FROM users 
    WHERE id = target_user_id 
    AND wallet_address = viewer_wallet
  ) THEN
    RETURN true;
  END IF;
  
  -- For now, allow viewing basic public info only
  RETURN false;
END;
$$;


ALTER FUNCTION "public"."can_view_user_profile"("viewer_wallet" "text", "target_user_id" "uuid") OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."users" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "wallet_address" "text" NOT NULL,
    "display_name" "text",
    "bio" "text",
    "avatar_url" "text",
    "website_url" "text",
    "twitter_url" "text",
    "instagram_url" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "is_verified_creator" boolean DEFAULT false,
    "profile_completed" boolean DEFAULT false,
    "galxe_passport_verified" boolean DEFAULT false,
    "galxe_passport_id" "text",
    "verification_date" timestamp with time zone,
    "banner_url" "text",
    "privacy_settings" "jsonb" DEFAULT '{"show_bio": true, "show_activity": true, "show_social_links": true, "profile_visibility": "public", "show_nft_collection": true, "show_wallet_address": true}'::"jsonb",
    "collections_deployed" integer DEFAULT 0,
    "nfts_sold" integer DEFAULT 0,
    "nfts_bought" integer DEFAULT 0,
    "has_g_domain" boolean DEFAULT false,
    "discord_username" "text",
    "discord_id" "text",
    "dismissed_onboarding" boolean DEFAULT false
);


ALTER TABLE "public"."users" OWNER TO "postgres";


COMMENT ON COLUMN "public"."users"."has_g_domain" IS 'Indicates if user owns a .g domain on Gravity chain';



COMMENT ON COLUMN "public"."users"."discord_username" IS 'Discord username with discriminator (e.g., username#1234)';



COMMENT ON COLUMN "public"."users"."discord_id" IS 'Unique Discord user ID';



CREATE OR REPLACE FUNCTION "public"."check_profile_completion"("user_row" "public"."users") RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  RETURN user_row.display_name IS NOT NULL 
    AND user_row.display_name != ''
    AND user_row.bio IS NOT NULL 
    AND user_row.bio != ''
    AND user_row.avatar_url IS NOT NULL 
    AND user_row.avatar_url != '';
END;
$$;


ALTER FUNCTION "public"."check_profile_completion"("user_row" "public"."users") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."check_verification_requirements"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  -- Update profile_completed status
  NEW.profile_completed = (
    NEW.display_name IS NOT NULL AND NEW.display_name != '' AND
    NEW.avatar_url IS NOT NULL AND NEW.avatar_url != '' AND
    NEW.banner_url IS NOT NULL AND NEW.banner_url != ''
  );
  
  -- Only UPGRADE to verified, never downgrade
  -- Once a user is verified, they stay verified unless manually changed
  IF (OLD.is_verified_creator = false OR OLD.is_verified_creator IS NULL) THEN
    -- Check if all 4 verification requirements are met:
    -- 1. Profile complete (display_name, avatar_url, banner_url)
    -- 2. Galxe Passport verified
    -- 3. At least 1 collection deployed
    -- 4. Discord username linked
    IF NEW.profile_completed = true 
       AND NEW.galxe_passport_verified = true 
       AND NEW.collections_deployed >= 1 
       AND NEW.discord_username IS NOT NULL 
       AND NEW.discord_username != '' THEN
      NEW.is_verified_creator = true;
      NEW.verification_date = now();
      
      -- Log verification
      RAISE NOTICE 'User % verified as creator', NEW.wallet_address;
    END IF;
  END IF;
  -- If already verified, keep verified status (no ELSE clause to reset)
  
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."check_verification_requirements"() OWNER TO "postgres";


COMMENT ON FUNCTION "public"."check_verification_requirements"() IS 'Checks if user meets all 4 verification requirements: profile complete, Galxe passport verified, 1+ collection deployed, Discord linked';



CREATE OR REPLACE FUNCTION "public"."complete_reward_claim"("p_claim_id" "uuid", "p_transaction_hash" "text", "p_admin_wallet" "text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_claim_amount NUMERIC;
  v_user_wallet TEXT;
  v_engagement_amount NUMERIC;
  v_staking_amount NUMERIC;
  v_bootcamp_amount NUMERIC;
BEGIN
  -- Get claim details
  SELECT claim_amount, user_wallet, engagement_amount, staking_amount, bootcamp_amount
  INTO v_claim_amount, v_user_wallet, v_engagement_amount, v_staking_amount, v_bootcamp_amount
  FROM reward_claims
  WHERE id = p_claim_id
  AND status = 'approved';
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Claim not found or not approved';
  END IF;
  
  -- Update claim status
  UPDATE reward_claims
  SET 
    status = 'completed',
    transaction_hash = p_transaction_hash,
    completed_at = NOW(),
    reviewed_by = p_admin_wallet,
    updated_at = NOW()
  WHERE id = p_claim_id;
  
  -- Update user commissions - deduct from pending and add to claimed
  INSERT INTO user_commissions (
    user_wallet,
    pending_engagement_rewards,
    pending_staking_rewards,
    claimed_engagement_rewards,
    claimed_staking_rewards,
    lifetime_claimed,
    last_claim_date
  ) VALUES (
    v_user_wallet,
    -v_engagement_amount,
    -v_staking_amount,
    v_engagement_amount,
    v_staking_amount,
    v_claim_amount,
    NOW()
  )
  ON CONFLICT (user_wallet) DO UPDATE SET
    pending_engagement_rewards = GREATEST(0, user_commissions.pending_engagement_rewards - v_engagement_amount),
    pending_staking_rewards = GREATEST(0, user_commissions.pending_staking_rewards - v_staking_amount),
    claimed_engagement_rewards = user_commissions.claimed_engagement_rewards + v_engagement_amount,
    claimed_staking_rewards = user_commissions.claimed_staking_rewards + v_staking_amount,
    lifetime_claimed = user_commissions.lifetime_claimed + v_claim_amount,
    last_claim_date = NOW(),
    updated_at = NOW();
END;
$$;


ALTER FUNCTION "public"."complete_reward_claim"("p_claim_id" "uuid", "p_transaction_hash" "text", "p_admin_wallet" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."contract_has_metadata"("contract_addr" "text") RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM user_contracts
    WHERE contract_address = contract_addr
    AND base_uri IS NOT NULL
    AND base_uri != ''
  );
END;
$$;


ALTER FUNCTION "public"."contract_has_metadata"("contract_addr" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."ensure_lowercase_wallet_address"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  NEW.wallet_address = LOWER(NEW.wallet_address);
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."ensure_lowercase_wallet_address"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_active_marketplace_items"() RETURNS TABLE("marketplace_item_id" "uuid", "nft_id" "uuid", "nft_name" "text", "nft_description" "text", "nft_image_url" "text", "nft_attributes" "jsonb", "creator_wallet" "text", "owner_wallet" "text", "seller_wallet" "text", "price" numeric, "currency" "text", "listing_type" "text", "created_at" timestamp with time zone, "expires_at" timestamp with time zone, "auction_end_time" timestamp with time zone, "highest_bid" numeric, "highest_bidder_wallet" "text", "token_id" bigint, "contract_address" "text", "total_bids" bigint)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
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


ALTER FUNCTION "public"."get_active_marketplace_items"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_bootcamp_signups"("p_limit" integer DEFAULT 100, "p_offset" integer DEFAULT 0, "p_verified_only" boolean DEFAULT NULL::boolean) RETURNS TABLE("id" "uuid", "user_id" "uuid", "wallet_address" "text", "display_name" "text", "avatar_url" "text", "full_name" "text", "discord_link" "text", "project_name" "text", "collection_address" "text", "collection_name" "text", "is_verified" boolean, "verified_at" timestamp with time zone, "created_at" timestamp with time zone)
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  RETURN QUERY
  SELECT 
    bs.id,
    bs.user_id,
    bs.wallet_address,
    u.display_name,
    u.avatar_url,
    bs.full_name,
    bs.discord_link,
    bs.project_name,
    bs.collection_address,
    uc.contract_name as collection_name,
    bs.is_verified,
    bs.verified_at,
    bs.created_at
  FROM bootcamp_signups bs
  JOIN users u ON bs.user_id = u.id
  LEFT JOIN user_contracts uc ON LOWER(uc.contract_address) = LOWER(bs.collection_address)
  WHERE (p_verified_only IS NULL OR bs.is_verified = p_verified_only)
  ORDER BY bs.created_at DESC
  LIMIT p_limit
  OFFSET p_offset;
END;
$$;


ALTER FUNCTION "public"."get_bootcamp_signups"("p_limit" integer, "p_offset" integer, "p_verified_only" boolean) OWNER TO "postgres";


COMMENT ON FUNCTION "public"."get_bootcamp_signups"("p_limit" integer, "p_offset" integer, "p_verified_only" boolean) IS 'Admin function to get all bootcamp signups with user details';



CREATE OR REPLACE FUNCTION "public"."get_collection_price_changes"() RETURNS TABLE("collection_address" "text", "price_change_1h" numeric, "price_change_24h" numeric, "price_change_7d" numeric)
    LANGUAGE "plpgsql" STABLE
    AS $$
BEGIN
  RETURN QUERY
  WITH collection_addresses AS (
    SELECT DISTINCT uc.contract_address
    FROM user_contracts uc
    WHERE uc.contract_address IS NOT NULL
  ),
  current_prices AS (
    SELECT 
      ca.contract_address,
      cfpc_current.floor_price as current_floor_price
    FROM collection_addresses ca
    LEFT JOIN LATERAL (
      SELECT floor_price
      FROM collection_floor_price_cache
      WHERE collection_floor_price_cache.collection_address = ca.contract_address
      ORDER BY created_at DESC
      LIMIT 1
    ) cfpc_current ON true
  ),
  price_1h_ago AS (
    SELECT 
      ca.contract_address,
      cfpc_1h.floor_price as floor_price_1h_ago
    FROM collection_addresses ca
    LEFT JOIN LATERAL (
      SELECT floor_price, created_at
      FROM collection_floor_price_cache
      WHERE collection_floor_price_cache.collection_address = ca.contract_address
        AND created_at <= NOW() - INTERVAL '30 minutes'
        AND created_at >= NOW() - INTERVAL '90 minutes'
      ORDER BY ABS(EXTRACT(EPOCH FROM (created_at - (NOW() - INTERVAL '1 hour'))))
      LIMIT 1
    ) cfpc_1h ON true
  ),
  price_24h_ago AS (
    SELECT 
      ca.contract_address,
      cfpc_24h.floor_price as floor_price_24h_ago
    FROM collection_addresses ca
    LEFT JOIN LATERAL (
      SELECT floor_price, created_at
      FROM collection_floor_price_cache
      WHERE collection_floor_price_cache.collection_address = ca.contract_address
        AND created_at <= NOW() - INTERVAL '20 hours'
        AND created_at >= NOW() - INTERVAL '28 hours'
      ORDER BY ABS(EXTRACT(EPOCH FROM (created_at - (NOW() - INTERVAL '24 hours'))))
      LIMIT 1
    ) cfpc_24h ON true
  ),
  price_7d_ago AS (
    SELECT 
      ca.contract_address,
      cfpc_7d.floor_price as floor_price_7d_ago
    FROM collection_addresses ca
    LEFT JOIN LATERAL (
      SELECT floor_price, created_at
      FROM collection_floor_price_cache
      WHERE collection_floor_price_cache.collection_address = ca.contract_address
        AND created_at <= NOW() - INTERVAL '6 days'
        AND created_at >= NOW() - INTERVAL '8 days'
      ORDER BY ABS(EXTRACT(EPOCH FROM (created_at - (NOW() - INTERVAL '7 days'))))
      LIMIT 1
    ) cfpc_7d ON true
  )
  SELECT 
    cp.contract_address::TEXT,
    COALESCE(
      CASE 
        WHEN p1h.floor_price_1h_ago > 0 AND cp.current_floor_price > 0
        THEN ((cp.current_floor_price - p1h.floor_price_1h_ago) / p1h.floor_price_1h_ago * 100)
        ELSE 0
      END, 
      0
    )::NUMERIC as price_change_1h,
    COALESCE(
      CASE 
        WHEN p24h.floor_price_24h_ago > 0 AND cp.current_floor_price > 0
        THEN ((cp.current_floor_price - p24h.floor_price_24h_ago) / p24h.floor_price_24h_ago * 100)
        ELSE 0
      END, 
      0
    )::NUMERIC as price_change_24h,
    COALESCE(
      CASE 
        WHEN p7d.floor_price_7d_ago > 0 AND cp.current_floor_price > 0
        THEN ((cp.current_floor_price - p7d.floor_price_7d_ago) / p7d.floor_price_7d_ago * 100)
        ELSE 0
      END, 
      0
    )::NUMERIC as price_change_7d
  FROM current_prices cp
  LEFT JOIN price_1h_ago p1h ON cp.contract_address = p1h.contract_address
  LEFT JOIN price_24h_ago p24h ON cp.contract_address = p24h.contract_address
  LEFT JOIN price_7d_ago p7d ON cp.contract_address = p7d.contract_address;
END;
$$;


ALTER FUNCTION "public"."get_collection_price_changes"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_collection_statistics"() RETURNS TABLE("collection_address" "text", "collection_name" "text", "collection_image" "text", "floor_price" numeric, "price_change_1h" numeric, "price_change_24h" numeric, "price_change_7d" numeric, "price_change_30d" numeric, "total_volume" numeric, "total_supply" bigint, "total_holders" bigint, "listed_count" bigint)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  RETURN QUERY
  WITH verified_collections AS (
    -- Only verified collections
    SELECT 
      uc.contract_address,
      uc.contract_name,
      uc.display_image,
      uc.max_supply
    FROM user_contracts uc
    WHERE uc.is_verified = true
  ),
  current_stats AS (
    -- Current floor price and holder stats
    SELECT 
      nm.collection_address,
      MIN(nm.price) FILTER (WHERE nm.is_listed = true AND nm.price > 0) as current_floor,
      COUNT(DISTINCT nm.owner_address) as unique_holders,
      COUNT(*) as total_nfts,
      COUNT(*) FILTER (WHERE nm.is_listed = true) as listed_nfts
    FROM nft_metadata nm
    INNER JOIN verified_collections vc ON LOWER(nm.collection_address) = LOWER(vc.contract_address)
    GROUP BY nm.collection_address
  ),
  historical_floors AS (
    -- Get floor prices at different time intervals
    SELECT 
      cfpc.collection_address,
      -- 1 hour ago
      (SELECT cfpc_1h.floor_price 
       FROM collection_floor_price_cache cfpc_1h
       WHERE LOWER(cfpc_1h.collection_address) = LOWER(cfpc.collection_address)
         AND cfpc_1h.timestamp >= NOW() - INTERVAL '1.5 hours' 
         AND cfpc_1h.timestamp <= NOW() - INTERVAL '0.5 hours'
       ORDER BY ABS(EXTRACT(EPOCH FROM (cfpc_1h.timestamp - (NOW() - INTERVAL '1 hour'))))
       LIMIT 1) as floor_1h_ago,
      -- 24 hours ago
      (SELECT cfpc_24h.floor_price 
       FROM collection_floor_price_cache cfpc_24h
       WHERE LOWER(cfpc_24h.collection_address) = LOWER(cfpc.collection_address)
         AND cfpc_24h.timestamp >= NOW() - INTERVAL '25 hours' 
         AND cfpc_24h.timestamp <= NOW() - INTERVAL '23 hours'
       ORDER BY ABS(EXTRACT(EPOCH FROM (cfpc_24h.timestamp - (NOW() - INTERVAL '24 hours'))))
       LIMIT 1) as floor_24h_ago,
      -- 7 days ago
      (SELECT cfpc_7d.floor_price 
       FROM collection_floor_price_cache cfpc_7d
       WHERE LOWER(cfpc_7d.collection_address) = LOWER(cfpc.collection_address)
         AND cfpc_7d.timestamp >= NOW() - INTERVAL '7.5 days' 
         AND cfpc_7d.timestamp <= NOW() - INTERVAL '6.5 days'
       ORDER BY ABS(EXTRACT(EPOCH FROM (cfpc_7d.timestamp - (NOW() - INTERVAL '7 days'))))
       LIMIT 1) as floor_7d_ago,
      -- 30 days ago
      (SELECT cfpc_30d.floor_price 
       FROM collection_floor_price_cache cfpc_30d
       WHERE LOWER(cfpc_30d.collection_address) = LOWER(cfpc.collection_address)
         AND cfpc_30d.timestamp >= NOW() - INTERVAL '31 days' 
         AND cfpc_30d.timestamp <= NOW() - INTERVAL '29 days'
       ORDER BY ABS(EXTRACT(EPOCH FROM (cfpc_30d.timestamp - (NOW() - INTERVAL '30 days'))))
       LIMIT 1) as floor_30d_ago
    FROM (SELECT DISTINCT collection_address FROM collection_floor_price_cache) cfpc
    WHERE EXISTS (
      SELECT 1 FROM verified_collections vc 
      WHERE LOWER(vc.contract_address) = LOWER(cfpc.collection_address)
    )
  ),
  volume_stats AS (
    -- Total accumulated volume from all sales
    SELECT 
      a.collection_address,
      COALESCE(SUM(a.price) FILTER (WHERE a.activity_type IN ('sale', 'purchase', 'auction_completed')), 0) as total_vol
    FROM activities a
    INNER JOIN verified_collections vc ON LOWER(a.collection_address) = LOWER(vc.contract_address)
    WHERE a.collection_address IS NOT NULL
    GROUP BY a.collection_address
  )
  SELECT 
    cs.collection_address,
    COALESCE(vc.contract_name, 'Unknown Collection') as collection_name,
    vc.display_image as collection_image,
    COALESCE(cs.current_floor, 0) as floor_price,
    -- Calculate price changes
    CASE 
      WHEN hf.floor_1h_ago > 0 AND cs.current_floor > 0 THEN 
        ROUND(((cs.current_floor - hf.floor_1h_ago) / hf.floor_1h_ago * 100)::numeric, 2)
      ELSE 0
    END as price_change_1h,
    CASE 
      WHEN hf.floor_24h_ago > 0 AND cs.current_floor > 0 THEN 
        ROUND(((cs.current_floor - hf.floor_24h_ago) / hf.floor_24h_ago * 100)::numeric, 2)
      ELSE 0
    END as price_change_24h,
    CASE 
      WHEN hf.floor_7d_ago > 0 AND cs.current_floor > 0 THEN 
        ROUND(((cs.current_floor - hf.floor_7d_ago) / hf.floor_7d_ago * 100)::numeric, 2)
      ELSE 0
    END as price_change_7d,
    CASE 
      WHEN hf.floor_30d_ago > 0 AND cs.current_floor > 0 THEN 
        ROUND(((cs.current_floor - hf.floor_30d_ago) / hf.floor_30d_ago * 100)::numeric, 2)
      ELSE 0
    END as price_change_30d,
    COALESCE(vs.total_vol, 0) as total_volume,
    COALESCE(vc.max_supply, cs.total_nfts) as total_supply,
    cs.unique_holders as total_holders,
    cs.listed_nfts as listed_count
  FROM current_stats cs
  INNER JOIN verified_collections vc ON LOWER(cs.collection_address) = LOWER(vc.contract_address)
  LEFT JOIN historical_floors hf ON LOWER(cs.collection_address) = LOWER(hf.collection_address)
  LEFT JOIN volume_stats vs ON LOWER(cs.collection_address) = LOWER(vs.collection_address)
  WHERE cs.current_floor > 0
    AND cs.unique_holders > 0
  ORDER BY COALESCE(vs.total_vol, 0) DESC
  LIMIT 50;
END;
$$;


ALTER FUNCTION "public"."get_collection_statistics"() OWNER TO "postgres";


COMMENT ON FUNCTION "public"."get_collection_statistics"() IS 'Returns comprehensive statistics for verified collections only, including floor prices, price changes over time, volume, and holder counts';



CREATE OR REPLACE FUNCTION "public"."get_collection_stats"("collection_addr" "text") RETURNS TABLE("total_nfts" bigint, "total_owners" bigint, "floor_price" numeric, "listed_count" bigint, "total_volume" numeric)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  RETURN QUERY
  SELECT 
    COUNT(*)::BIGINT as total_nfts,
    COUNT(DISTINCT owner_address)::BIGINT as total_owners,
    MIN(price) FILTER (WHERE is_listed = true) as floor_price,
    COUNT(*) FILTER (WHERE is_listed = true)::BIGINT as listed_count,
    SUM(price) FILTER (WHERE is_listed = true) as total_volume
  FROM nft_metadata
  WHERE collection_address = collection_addr;
END;
$$;


ALTER FUNCTION "public"."get_collection_stats"("collection_addr" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_followed_creators_content"("user_wallet" "text") RETURNS TABLE("nft_id" "uuid", "nft_name" "text", "nft_description" "text", "nft_image_url" "text", "nft_attributes" "jsonb", "creator_wallet" "text", "creator_display_name" "text", "creator_avatar_url" "text", "created_at" timestamp with time zone, "price" numeric, "is_listed" boolean)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  RETURN QUERY
  SELECT 
    n.id as nft_id,
    n.name as nft_name,
    n.description as nft_description,
    n.image_url as nft_image_url,
    n.attributes as nft_attributes,
    creator.wallet_address as creator_wallet,
    creator.display_name as creator_display_name,
    creator.avatar_url as creator_avatar_url,
    n.created_at,
    n.price,
    n.is_listed
  FROM nfts n
  JOIN users creator ON n.creator_id = creator.id
  JOIN user_follows uf ON creator.id = uf.following_id
  JOIN users follower ON uf.follower_id = follower.id
  WHERE follower.wallet_address = user_wallet
  ORDER BY n.created_at DESC;
END;
$$;


ALTER FUNCTION "public"."get_followed_creators_content"("user_wallet" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_global_activities"() RETURNS TABLE("id" "uuid", "user_id" "uuid", "nft_id" "uuid", "collection_id" "uuid", "activity_type" "text", "from_address" "text", "to_address" "text", "price" numeric, "currency" "text", "transaction_hash" "text", "created_at" timestamp with time zone, "nft_name" "text", "collection_name" "text", "user_display_name" "text", "user_wallet" "text")
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  RETURN QUERY
  SELECT 
    a.id,
    a.user_id,
    a.nft_id,
    a.collection_id,
    a.activity_type,
    a.from_address,
    a.to_address,
    a.price,
    a.currency,
    a.transaction_hash,
    a.created_at,
    n.name as nft_name,
    c.name as collection_name,
    u.display_name as user_display_name,
    u.wallet_address as user_wallet
  FROM activities a
  LEFT JOIN nfts n ON a.nft_id = n.id
  LEFT JOIN collections c ON a.collection_id = c.id
  LEFT JOIN users u ON a.user_id = u.id
  ORDER BY a.created_at DESC
  LIMIT 100;
END;
$$;


ALTER FUNCTION "public"."get_global_activities"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_marketplace_items_with_nft_details"() RETURNS TABLE("marketplace_item_id" "uuid", "nft_id" "uuid", "nft_name" "text", "nft_description" "text", "nft_image_url" "text", "nft_attributes" "jsonb", "creator_wallet" "text", "owner_wallet" "text", "seller_wallet" "text", "price" numeric, "currency" "text", "listing_type" "text", "created_at" timestamp with time zone, "expires_at" timestamp with time zone, "auction_end_time" timestamp with time zone, "highest_bid" numeric, "token_id" bigint, "contract_address" "text")
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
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


ALTER FUNCTION "public"."get_marketplace_items_with_nft_details"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_nft_stats"("p_collection_address" "text", "p_token_id" bigint) RETURNS TABLE("likes_count" bigint, "views_count" bigint)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  RETURN QUERY
  SELECT 
    (SELECT COUNT(*) FROM nft_likes 
     WHERE LOWER(collection_address) = LOWER(p_collection_address) 
     AND token_id = p_token_id) as likes_count,
    (SELECT COUNT(*) FROM nft_views 
     WHERE LOWER(collection_address) = LOWER(p_collection_address) 
     AND token_id = p_token_id) as views_count;
END;
$$;


ALTER FUNCTION "public"."get_nft_stats"("p_collection_address" "text", "p_token_id" bigint) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_public_live_contracts"() RETURNS TABLE("contract_id" "uuid", "contract_address" "text", "contract_name" "text", "contract_symbol" "text", "max_supply" bigint, "mint_price" numeric, "total_minted" bigint, "deployed_at" timestamp with time zone, "is_verified" boolean, "base_uri" "text", "display_image" "text", "creator_wallet" "text", "creator_name" "text", "creator_avatar" "text")
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  RETURN QUERY
  SELECT 
    uc.id as contract_id,
    uc.contract_address,
    uc.contract_name,
    uc.contract_symbol,
    uc.max_supply,
    uc.mint_price,
    uc.total_minted,
    uc.deployed_at,
    uc.is_verified,
    uc.base_uri,
    uc.display_image,
    u.wallet_address as creator_wallet,
    u.display_name as creator_name,
    u.avatar_url as creator_avatar
  FROM user_contracts uc
  JOIN users u ON uc.user_id = u.id
  WHERE uc.is_public = true
    AND uc.base_uri IS NOT NULL
    AND uc.base_uri != ''
  ORDER BY uc.deployed_at DESC;
END;
$$;


ALTER FUNCTION "public"."get_public_live_contracts"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_safe_user_profile"("target_user_id" "uuid", "viewer_wallet" "text" DEFAULT NULL::"text") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  user_data json;
  is_own_profile boolean := false;
BEGIN
  -- Check if viewing own profile
  IF viewer_wallet IS NOT NULL THEN
    SELECT EXISTS(
      SELECT 1 FROM users 
      WHERE id = target_user_id 
      AND wallet_address = viewer_wallet
    ) INTO is_own_profile;
  END IF;
  
  -- Return appropriate data based on ownership
  IF is_own_profile THEN
    -- Return full profile data for own profile
    SELECT to_json(u.*) INTO user_data
    FROM users u
    WHERE u.id = target_user_id;
  ELSE
    -- Return only public data for others (including banner_url for profile display)
    SELECT json_build_object(
      'id', u.id,
      'display_name', u.display_name,
      'avatar_url', u.avatar_url,
      'banner_url', u.banner_url,
      'is_verified_creator', u.is_verified_creator,
      'created_at', u.created_at
    ) INTO user_data
    FROM users u
    WHERE u.id = target_user_id;
  END IF;
  
  RETURN user_data;
END;
$$;


ALTER FUNCTION "public"."get_safe_user_profile"("target_user_id" "uuid", "viewer_wallet" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_safe_user_profile_by_wallet"("target_wallet" "text", "viewer_wallet" "text" DEFAULT NULL::"text") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  target_user_id uuid;
  user_data json;
BEGIN
  -- Get user ID from wallet address
  SELECT id INTO target_user_id
  FROM users
  WHERE wallet_address = target_wallet;
  
  IF target_user_id IS NULL THEN
    RETURN NULL;
  END IF;
  
  -- Use the existing function
  SELECT public.get_safe_user_profile(target_user_id, viewer_wallet) INTO user_data;
  
  RETURN user_data;
END;
$$;


ALTER FUNCTION "public"."get_safe_user_profile_by_wallet"("target_wallet" "text", "viewer_wallet" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_ticket_messages"("p_ticket_id" "uuid", "p_requester_wallet" "text") RETURNS TABLE("message_id" "uuid", "message" "text", "sender_display" "text", "is_admin" boolean, "created_at" timestamp with time zone)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_is_admin BOOLEAN;
  v_ticket_owner TEXT;
BEGIN
  -- Check if requester is admin
  SELECT EXISTS (
    SELECT 1 FROM admin_wallets
    WHERE wallet_address = p_requester_wallet
    AND ((privileges ->> 'platform_admin')::boolean = true)
  ) INTO v_is_admin;
  
  -- Get ticket owner
  SELECT user_wallet INTO v_ticket_owner
  FROM support_tickets
  WHERE id = p_ticket_id;
  
  -- Verify access
  IF NOT v_is_admin AND v_ticket_owner != p_requester_wallet THEN
    RAISE EXCEPTION 'Access denied';
  END IF;
  
  RETURN QUERY
  SELECT 
    sm.id as message_id,
    sm.message,
    CASE 
      WHEN sm.is_admin THEN 'Support'
      ELSE COALESCE(
        (SELECT display_name FROM users WHERE wallet_address = sm.sender_wallet),
        sm.sender_wallet
      )
    END as sender_display,
    sm.is_admin,
    sm.created_at
  FROM support_messages sm
  WHERE sm.ticket_id = p_ticket_id
  ORDER BY sm.created_at ASC;
END;
$$;


ALTER FUNCTION "public"."get_ticket_messages"("p_ticket_id" "uuid", "p_requester_wallet" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_top_nfts_by_metric"("metric_type" "text", "limit_count" integer DEFAULT 20) RETURNS TABLE("nft_id" "uuid", "nft_name" "text", "nft_description" "text", "nft_image_url" "text", "nft_attributes" "jsonb", "creator_wallet" "text", "creator_display_name" "text", "creator_avatar_url" "text", "metric_value" bigint, "price" numeric, "is_listed" boolean)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF metric_type = 'most_liked' THEN
    RETURN QUERY
    SELECT 
      n.id as nft_id,
      n.name as nft_name,
      n.description as nft_description,
      n.image_url as nft_image_url,
      n.attributes as nft_attributes,
      u.wallet_address as creator_wallet,
      u.display_name as creator_display_name,
      u.avatar_url as creator_avatar_url,
      COUNT(nl.id) as metric_value,
      n.price,
      n.is_listed
    FROM nfts n
    JOIN users u ON n.creator_id = u.id
    LEFT JOIN nft_likes nl ON n.id = nl.nft_id
    GROUP BY n.id, u.wallet_address, u.display_name, u.avatar_url
    ORDER BY COUNT(nl.id) DESC
    LIMIT limit_count;
    
  ELSIF metric_type = 'most_viewed' THEN
    RETURN QUERY
    SELECT 
      n.id as nft_id,
      n.name as nft_name,
      n.description as nft_description,
      n.image_url as nft_image_url,
      n.attributes as nft_attributes,
      u.wallet_address as creator_wallet,
      u.display_name as creator_display_name,
      u.avatar_url as creator_avatar_url,
      COUNT(nv.id) as metric_value,
      n.price,
      n.is_listed
    FROM nfts n
    JOIN users u ON n.creator_id = u.id
    LEFT JOIN nft_views nv ON n.id = nv.nft_id
    GROUP BY n.id, u.wallet_address, u.display_name, u.avatar_url
    ORDER BY COUNT(nv.id) DESC
    LIMIT limit_count;
    
  ELSIF metric_type = 'most_bought' THEN
    RETURN QUERY
    SELECT 
      n.id as nft_id,
      n.name as nft_name,
      n.description as nft_description,
      n.image_url as nft_image_url,
      n.attributes as nft_attributes,
      u.wallet_address as creator_wallet,
      u.display_name as creator_display_name,
      u.avatar_url as creator_avatar_url,
      COUNT(mi.id) as metric_value,
      n.price,
      n.is_listed
    FROM nfts n
    JOIN users u ON n.creator_id = u.id
    LEFT JOIN marketplace_items mi ON n.id = mi.nft_id AND mi.is_active = false AND mi.buyer_id IS NOT NULL
    GROUP BY n.id, u.wallet_address, u.display_name, u.avatar_url
    ORDER BY COUNT(mi.id) DESC
    LIMIT limit_count;
    
  ELSE
    -- Default to most recent
    RETURN QUERY
    SELECT 
      n.id as nft_id,
      n.name as nft_name,
      n.description as nft_description,
      n.image_url as nft_image_url,
      n.attributes as nft_attributes,
      u.wallet_address as creator_wallet,
      u.display_name as creator_display_name,
      u.avatar_url as creator_avatar_url,
      0::bigint as metric_value,
      n.price,
      n.is_listed
    FROM nfts n
    JOIN users u ON n.creator_id = u.id
    ORDER BY n.created_at DESC
    LIMIT limit_count;
  END IF;
END;
$$;


ALTER FUNCTION "public"."get_top_nfts_by_metric"("metric_type" "text", "limit_count" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_total_platform_fees"("start_date" timestamp with time zone DEFAULT NULL::timestamp with time zone, "end_date" timestamp with time zone DEFAULT NULL::timestamp with time zone) RETURNS TABLE("total_fees" numeric, "total_from_sales" numeric, "total_from_mints" numeric, "total_from_deploys" numeric, "transaction_count" bigint)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  RETURN QUERY
  SELECT 
    COALESCE(SUM(fee_amount), 0) as total_fees,
    COALESCE(SUM(fee_amount) FILTER (WHERE transaction_type IN ('marketplace_sale', 'auction_sale')), 0) as total_from_sales,
    COALESCE(SUM(fee_amount) FILTER (WHERE transaction_type = 'nft_mint'), 0) as total_from_mints,
    COALESCE(SUM(fee_amount) FILTER (WHERE transaction_type = 'collection_deploy'), 0) as total_from_deploys,
    COUNT(*)::BIGINT as transaction_count
  FROM platform_fees
  WHERE (start_date IS NULL OR created_at >= start_date)
    AND (end_date IS NULL OR created_at <= end_date);
END;
$$;


ALTER FUNCTION "public"."get_total_platform_fees"("start_date" timestamp with time zone, "end_date" timestamp with time zone) OWNER TO "postgres";


COMMENT ON FUNCTION "public"."get_total_platform_fees"("start_date" timestamp with time zone, "end_date" timestamp with time zone) IS 'Get aggregated platform fees statistics for a date range';



CREATE OR REPLACE FUNCTION "public"."get_user_active_ticket"("p_user_wallet" "text") RETURNS TABLE("ticket_id" "uuid", "subject" "text", "category" "text", "priority" "text", "status" "text", "created_at" timestamp with time zone, "last_message_at" timestamp with time zone, "unread_admin_messages" bigint)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  RETURN QUERY
  SELECT 
    st.id as ticket_id,
    st.subject,
    st.category,
    st.priority::text,
    st.status::text,
    st.created_at,
    st.last_message_at,
    COUNT(sm.id) FILTER (WHERE sm.is_admin = true AND sm.created_at > st.last_admin_response_at) as unread_admin_messages
  FROM support_tickets st
  LEFT JOIN support_messages sm ON st.id = sm.ticket_id
  WHERE st.user_wallet = p_user_wallet
    AND st.status IN ('open', 'in_progress')
  GROUP BY st.id
  ORDER BY st.last_message_at DESC
  LIMIT 1;
END;
$$;


ALTER FUNCTION "public"."get_user_active_ticket"("p_user_wallet" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_user_activities_with_privacy"("target_wallet" "text", "viewer_wallet" "text" DEFAULT NULL::"text") RETURNS TABLE("id" "uuid", "activity_type" "text", "created_at" timestamp with time zone, "nft_name" "text", "price" numeric, "currency" "text")
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  target_user users%ROWTYPE;
  is_own_profile boolean := false;
BEGIN
  -- Get target user
  SELECT * INTO target_user
  FROM users u
  WHERE u.wallet_address = target_wallet;
  
  IF target_user.id IS NULL THEN
    RETURN;
  END IF;
  
  -- Check if viewing own profile
  IF viewer_wallet IS NOT NULL AND viewer_wallet = target_wallet THEN
    is_own_profile := true;
  END IF;
  
  -- If own profile or activity is public, return activities
  IF is_own_profile OR (target_user.privacy_settings ->> 'show_activity')::boolean = true THEN
    RETURN QUERY
    SELECT 
      a.id,
      a.activity_type,
      a.created_at,
      n.name as nft_name,
      a.price,
      a.currency
    FROM activities a
    LEFT JOIN nfts n ON a.nft_id = n.id
    WHERE a.user_id = target_user.id
    ORDER BY a.created_at DESC
    LIMIT 50;
  END IF;
END;
$$;


ALTER FUNCTION "public"."get_user_activities_with_privacy"("target_wallet" "text", "viewer_wallet" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_user_commission_summary"("p_user_wallet" "text") RETURNS TABLE("staking_rewards" numeric, "engagement_rewards" numeric, "sales_commission" numeric, "total_pending" numeric, "lifetime_total" numeric)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  RETURN QUERY
  SELECT 
    COALESCE(uc.pending_staking_rewards, 0) as staking_rewards,
    COALESCE(uc.pending_engagement_rewards, 0) as engagement_rewards,
    COALESCE(uc.pending_sales_commission, 0) as sales_commission,
    COALESCE(
      uc.pending_staking_rewards + 
      uc.pending_engagement_rewards + 
      uc.pending_sales_commission, 0
    ) as total_pending,
    COALESCE(uc.lifetime_claimed, 0) as lifetime_total
  FROM user_commissions uc
  WHERE uc.user_wallet = p_user_wallet;
END;
$$;


ALTER FUNCTION "public"."get_user_commission_summary"("p_user_wallet" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_user_contracts_with_stats"("user_wallet" "text") RETURNS TABLE("contract_id" "uuid", "contract_address" "text", "contract_name" "text", "contract_symbol" "text", "max_supply" bigint, "mint_price" numeric, "total_minted" bigint, "total_nfts_created" bigint, "deployed_at" timestamp with time zone, "is_verified" boolean, "is_public" boolean, "base_uri" "text", "display_image" "text")
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  RETURN QUERY
  SELECT 
    uc.id as contract_id,
    uc.contract_address,
    uc.contract_name,
    uc.contract_symbol,
    uc.max_supply,
    uc.mint_price,
    uc.total_minted,
    COALESCE(COUNT(DISTINCT nm.id), 0)::bigint as total_nfts_created,
    uc.deployed_at,
    uc.is_verified,
    uc.is_public,
    uc.base_uri,
    uc.display_image
  FROM user_contracts uc
  LEFT JOIN nft_metadata nm ON LOWER(nm.collection_address) = LOWER(uc.contract_address)
  INNER JOIN users u ON uc.user_id = u.id
  WHERE LOWER(u.wallet_address) = LOWER(user_wallet)
  GROUP BY 
    uc.id,
    uc.contract_address,
    uc.contract_name,
    uc.contract_symbol,
    uc.max_supply,
    uc.mint_price,
    uc.total_minted,
    uc.deployed_at,
    uc.is_verified,
    uc.is_public,
    uc.base_uri,
    uc.display_image
  ORDER BY uc.deployed_at DESC;
END;
$$;


ALTER FUNCTION "public"."get_user_contracts_with_stats"("user_wallet" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_user_followers"("user_wallet" "text") RETURNS TABLE("follower_id" "uuid", "display_name" "text", "avatar_url" "text", "is_verified_creator" boolean, "created_at" timestamp with time zone)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  RETURN QUERY
  SELECT 
    uf.follower_id,
    u.display_name,
    u.avatar_url,
    u.is_verified_creator,
    uf.created_at
  FROM user_follows uf
  JOIN users following ON uf.following_id = following.id
  JOIN users u ON uf.follower_id = u.id
  WHERE following.wallet_address = user_wallet;
END;
$$;


ALTER FUNCTION "public"."get_user_followers"("user_wallet" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_user_following"("user_wallet" "text") RETURNS TABLE("following_id" "uuid", "display_name" "text", "avatar_url" "text", "is_verified_creator" boolean, "created_at" timestamp with time zone)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  RETURN QUERY
  SELECT 
    uf.following_id,
    u.display_name,
    u.avatar_url,
    u.is_verified_creator,
    uf.created_at
  FROM user_follows uf
  JOIN users follower ON uf.follower_id = follower.id
  JOIN users u ON uf.following_id = u.id
  WHERE follower.wallet_address = user_wallet;
END;
$$;


ALTER FUNCTION "public"."get_user_following"("user_wallet" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_user_id_from_wallet"("wallet_addr" "text") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  RETURN (SELECT id FROM users WHERE wallet_address = wallet_addr LIMIT 1);
END;
$$;


ALTER FUNCTION "public"."get_user_id_from_wallet"("wallet_addr" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_user_marketplace_stats"("user_wallet" "text") RETURNS TABLE("items_listed" bigint, "items_sold" bigint, "total_sales_value" numeric, "active_bids" bigint, "won_auctions" bigint)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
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


ALTER FUNCTION "public"."get_user_marketplace_stats"("user_wallet" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_user_nfts_with_privacy"("target_wallet" "text", "viewer_wallet" "text" DEFAULT NULL::"text") RETURNS TABLE("id" "uuid", "name" "text", "description" "text", "image_url" "text", "price" numeric, "is_listed" boolean, "created_at" timestamp with time zone)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  target_user users%ROWTYPE;
  is_own_profile boolean := false;
BEGIN
  -- Get target user
  SELECT * INTO target_user
  FROM users u
  WHERE u.wallet_address = target_wallet;
  
  IF target_user.id IS NULL THEN
    RETURN;
  END IF;
  
  -- Check if viewing own profile
  IF viewer_wallet IS NOT NULL AND viewer_wallet = target_wallet THEN
    is_own_profile := true;
  END IF;
  
  -- If own profile or NFT collection is public, return NFTs
  IF is_own_profile OR (target_user.privacy_settings ->> 'show_nft_collection')::boolean = true THEN
    RETURN QUERY
    SELECT 
      n.id,
      n.name,
      n.description,
      n.image_url,
      n.price,
      n.is_listed,
      n.created_at
    FROM nfts n
    WHERE n.owner_id = target_user.id
    ORDER BY n.created_at DESC;
  END IF;
END;
$$;


ALTER FUNCTION "public"."get_user_nfts_with_privacy"("target_wallet" "text", "viewer_wallet" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_user_profile_with_privacy"("target_wallet" "text", "viewer_wallet" "text" DEFAULT NULL::"text") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  target_user users%ROWTYPE;
  is_own_profile boolean := false;
  result JSON;
BEGIN
  -- Get target user
  SELECT * INTO target_user
  FROM users
  WHERE wallet_address = target_wallet;
  
  IF target_user.id IS NULL THEN
    RETURN NULL;
  END IF;
  
  -- Check if viewing own profile
  IF viewer_wallet IS NOT NULL AND viewer_wallet = target_wallet THEN
    is_own_profile := true;
  END IF;
  
  -- If own profile, return full data
  IF is_own_profile THEN
    SELECT to_json(target_user) INTO result;
    RETURN result;
  END IF;
  
  -- Check profile visibility
  IF (target_user.privacy_settings ->> 'profile_visibility') = 'private' THEN
    RETURN json_build_object(
      'id', target_user.id,
      'display_name', target_user.display_name,
      'is_verified_creator', target_user.is_verified_creator,
      'profile_visibility', 'private'
    );
  END IF;
  
  -- Build public profile based on privacy settings
  result := json_build_object(
    'id', target_user.id,
    'display_name', target_user.display_name,
    'avatar_url', target_user.avatar_url,
    'is_verified_creator', target_user.is_verified_creator,
    'created_at', target_user.created_at
  );
  
  -- Add optional fields based on privacy settings
  IF (target_user.privacy_settings ->> 'show_wallet_address')::boolean = true THEN
    result := result || json_build_object('wallet_address', target_user.wallet_address);
  END IF;
  
  IF (target_user.privacy_settings ->> 'show_bio')::boolean = true THEN
    result := result || json_build_object('bio', target_user.bio);
  END IF;
  
  IF (target_user.privacy_settings ->> 'show_social_links')::boolean = true THEN
    result := result || json_build_object(
      'website_url', target_user.website_url,
      'twitter_url', target_user.twitter_url,
      'instagram_url', target_user.instagram_url,
      'banner_url', target_user.banner_url
    );
  END IF;
  
  -- Add privacy settings (for UI to know what's hidden)
  result := result || json_build_object('privacy_settings', target_user.privacy_settings);
  
  RETURN result;
END;
$$;


ALTER FUNCTION "public"."get_user_profile_with_privacy"("target_wallet" "text", "viewer_wallet" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_user_stats"("user_wallet" "text") RETURNS TABLE("total_sales_count" bigint, "total_purchases_count" bigint, "total_sales_volume" numeric, "total_purchase_volume" numeric, "total_volume" numeric, "average_sale_price" numeric, "collections_deployed" bigint, "is_verified_creator" boolean, "galxe_passport_verified" boolean, "profile_completed" boolean)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  RETURN QUERY
  SELECT 
    -- Count sales (where user is the seller)
    COUNT(*) FILTER (WHERE a.activity_type = 'sale' AND LOWER(a.seller_address) = LOWER(user_wallet))::bigint as total_sales_count,
    
    -- Count purchases (where user is the buyer)
    COUNT(*) FILTER (WHERE a.activity_type = 'purchase' AND LOWER(a.buyer_address) = LOWER(user_wallet))::bigint as total_purchases_count,
    
    -- Sum of all sales revenue
    COALESCE(SUM(a.price) FILTER (WHERE a.activity_type = 'sale' AND LOWER(a.seller_address) = LOWER(user_wallet)), 0) as total_sales_volume,
    
    -- Sum of all purchase costs
    COALESCE(SUM(a.price) FILTER (WHERE a.activity_type = 'purchase' AND LOWER(a.buyer_address) = LOWER(user_wallet)), 0) as total_purchase_volume,
    
    -- Total volume (sales + purchases)
    COALESCE(SUM(a.price) FILTER (WHERE 
      (a.activity_type = 'sale' AND LOWER(a.seller_address) = LOWER(user_wallet)) OR
      (a.activity_type = 'purchase' AND LOWER(a.buyer_address) = LOWER(user_wallet))
    ), 0) as total_volume,
    
    -- Average sale price
    COALESCE(AVG(a.price) FILTER (WHERE a.activity_type = 'sale' AND LOWER(a.seller_address) = LOWER(user_wallet)), 0) as average_sale_price,
    
    -- User info from users table
    u.collections_deployed,
    u.is_verified_creator,
    u.galxe_passport_verified,
    u.profile_completed
    
  FROM activities a
  RIGHT JOIN users u ON LOWER(u.wallet_address) = LOWER(user_wallet)
  WHERE a.id IS NULL 
     OR LOWER(a.seller_address) = LOWER(user_wallet) 
     OR LOWER(a.buyer_address) = LOWER(user_wallet)
  GROUP BY u.collections_deployed, u.is_verified_creator, u.galxe_passport_verified, u.profile_completed;
END;
$$;


ALTER FUNCTION "public"."get_user_stats"("user_wallet" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_user_tracking_analytics"("p_limit" integer DEFAULT 100, "p_offset" integer DEFAULT 0, "p_search" "text" DEFAULT NULL::"text", "p_sort_by" "text" DEFAULT 'last_activity_time'::"text", "p_sort_order" "text" DEFAULT 'DESC'::"text") RETURNS TABLE("user_id" "uuid", "wallet_address" "text", "display_name" "text", "user_joined_at" timestamp with time zone, "total_collections_deployed" bigint, "deployed_collection_names" "text"[], "last_deploy_time" timestamp with time zone, "total_mints" bigint, "collections_minted_from" bigint, "last_mint_time" timestamp with time zone, "total_listings" bigint, "collections_listed_from" bigint, "last_list_time" timestamp with time zone, "total_purchases" bigint, "total_spent" numeric, "collections_bought_from" bigint, "last_purchase_time" timestamp with time zone, "total_sales" bigint, "total_earned" numeric, "collections_sold_from" bigint, "last_sale_time" timestamp with time zone, "total_auctions_started" bigint, "collections_auctioned" bigint, "last_auction_start_time" timestamp with time zone, "total_auctions_won" bigint, "total_auction_spent" numeric, "last_auction_won_time" timestamp with time zone, "last_activity_time" timestamp with time zone)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $_$
BEGIN
  RETURN QUERY EXECUTE format(
    'SELECT * FROM user_tracking_analytics
     WHERE ($1 IS NULL OR 
            LOWER(wallet_address) LIKE LOWER($1) OR 
            LOWER(display_name) LIKE LOWER($1))
     ORDER BY %I %s
     LIMIT $2 OFFSET $3',
    p_sort_by, p_sort_order
  )
  USING 
    CASE WHEN p_search IS NOT NULL THEN '%' || p_search || '%' ELSE NULL END,
    p_limit,
    p_offset;
END;
$_$;


ALTER FUNCTION "public"."get_user_tracking_analytics"("p_limit" integer, "p_offset" integer, "p_search" "text", "p_sort_by" "text", "p_sort_order" "text") OWNER TO "postgres";


COMMENT ON FUNCTION "public"."get_user_tracking_analytics"("p_limit" integer, "p_offset" integer, "p_search" "text", "p_sort_by" "text", "p_sort_order" "text") IS 'Admin-only function to get user tracking analytics with search, sorting, and pagination';



CREATE OR REPLACE FUNCTION "public"."get_verified_creators"() RETURNS TABLE("id" "uuid", "wallet_address" "text", "display_name" "text", "avatar_url" "text", "banner_url" "text", "bio" "text", "is_verified_creator" boolean, "created_at" timestamp with time zone)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  RETURN QUERY
  SELECT 
    u.id,
    u.wallet_address,
    u.display_name,
    u.avatar_url,
    u.banner_url,
    u.bio,
    u.is_verified_creator,
    u.created_at
  FROM users u
  WHERE u.is_verified_creator = true
  ORDER BY u.created_at DESC;
END;
$$;


ALTER FUNCTION "public"."get_verified_creators"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."increment_nfts_bought"("wallet_addr" "text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  UPDATE users
  SET nfts_bought = COALESCE(nfts_bought, 0) + 1,
      updated_at = now()
  WHERE LOWER(wallet_address) = LOWER(wallet_addr);
END;
$$;


ALTER FUNCTION "public"."increment_nfts_bought"("wallet_addr" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."increment_nfts_sold"("wallet_addr" "text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  UPDATE users
  SET nfts_sold = COALESCE(nfts_sold, 0) + 1,
      updated_at = now()
  WHERE LOWER(wallet_address) = LOWER(wallet_addr);
END;
$$;


ALTER FUNCTION "public"."increment_nfts_sold"("wallet_addr" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."increment_user_collections"("user_wallet" "text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  UPDATE users 
  SET collections_deployed = collections_deployed + 1
  WHERE wallet_address = user_wallet;
END;
$$;


ALTER FUNCTION "public"."increment_user_collections"("user_wallet" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."increment_user_nft_transactions"("user_wallet" "text", "transaction_type" "text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF transaction_type = 'sold' THEN
    UPDATE users 
    SET nfts_sold = nfts_sold + 1
    WHERE wallet_address = user_wallet;
  ELSIF transaction_type = 'bought' THEN
    UPDATE users 
    SET nfts_bought = nfts_bought + 1
    WHERE wallet_address = user_wallet;
  END IF;
END;
$$;


ALTER FUNCTION "public"."increment_user_nft_transactions"("user_wallet" "text", "transaction_type" "text") OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."collections" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "creator_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "category" "text",
    "banner_image" "text",
    "featured_image" "text",
    "website_url" "text",
    "discord_url" "text",
    "twitter_url" "text",
    "instagram_url" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "is_live_minting" boolean DEFAULT false,
    "mint_start_date" timestamp with time zone,
    "mint_end_date" timestamp with time zone,
    "tags" "text"[] DEFAULT '{}'::"text"[],
    "is_spotlight" boolean DEFAULT false,
    "spotlight_priority" integer DEFAULT 0,
    "spotlight_url" "text",
    "spotlight_action" "text" DEFAULT 'view_creator'::"text"
);


ALTER TABLE "public"."collections" OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_collection_live"("collection_row" "public"."collections") RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  RETURN collection_row.is_live_minting = true 
    AND collection_row.mint_start_date <= now() 
    AND collection_row.mint_end_date >= now();
END;
$$;


ALTER FUNCTION "public"."is_collection_live"("collection_row" "public"."collections") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_platform_admin"("check_wallet" "text") RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM admin_wallets
    WHERE wallet_address = check_wallet
    AND ((privileges ->> 'platform_admin')::boolean = true)
  );
END;
$$;


ALTER FUNCTION "public"."is_platform_admin"("check_wallet" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_wallet_whitelisted"("contract_addr" "text", "wallet_addr" "text") RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM contract_whitelist
    WHERE contract_address = contract_addr
    AND wallet_address = wallet_addr
  );
END;
$$;


ALTER FUNCTION "public"."is_wallet_whitelisted"("contract_addr" "text", "wallet_addr" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."log_marketplace_delist"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  user_id_val UUID;
  nft_data RECORD;
BEGIN
  -- Only log if NFT was listed and now is not
  IF NOT (OLD.is_listed = true AND NEW.is_listed = false) THEN
    RETURN NEW;
  END IF;

  -- Get user ID from wallet address
  SELECT id INTO user_id_val 
  FROM users 
  WHERE LOWER(wallet_address) = LOWER(NEW.owner_address);
  
  -- Get NFT metadata
  SELECT name, image_url INTO nft_data
  FROM nft_metadata
  WHERE LOWER(collection_address) = LOWER(NEW.collection_address)
  AND token_id = NEW.token_id
  LIMIT 1;
  
  -- Log delist activity
  IF user_id_val IS NOT NULL THEN
    INSERT INTO activities (
      user_id,
      activity_type,
      nft_name,
      nft_image_url,
      collection_address,
      token_id,
      seller_address,
      created_at
    ) VALUES (
      user_id_val,
      'delist',
      COALESCE(nft_data.name, 'NFT #' || NEW.token_id),
      nft_data.image_url,
      NEW.collection_address,
      NEW.token_id,
      NEW.owner_address,
      NOW()
    );
  END IF;
  
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."log_marketplace_delist"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."log_marketplace_listing"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  user_id_val UUID;
  nft_data RECORD;
BEGIN
  -- Only log if NFT is being listed (not delisted)
  IF NOT (NEW.is_listed = true AND (OLD.is_listed = false OR OLD.is_listed IS NULL)) THEN
    RETURN NEW;
  END IF;

  -- Get user ID from the ORIGINAL owner (before listing to marketplace contract)
  -- OLD.owner_address = User's wallet before escrow transfer
  -- NEW.owner_address = Marketplace contract after escrow transfer
  SELECT id INTO user_id_val 
  FROM users 
  WHERE LOWER(wallet_address) = LOWER(OLD.owner_address); -- ✅ Use OLD, not NEW
  
  -- Get NFT metadata
  SELECT name, image_url INTO nft_data
  FROM nft_metadata
  WHERE LOWER(collection_address) = LOWER(NEW.collection_address)
  AND token_id = NEW.token_id
  LIMIT 1;
  
  -- Log listing activity
  IF user_id_val IS NOT NULL THEN
    INSERT INTO activities (
      user_id,
      activity_type,
      price,
      currency,
      nft_name,
      nft_image_url,
      collection_address,
      token_id,
      seller_address,
      created_at
    ) VALUES (
      user_id_val,
      'list', -- Correct activity type
      NEW.price, -- Show price on listing
      'G',
      COALESCE(nft_data.name, 'NFT #' || NEW.token_id),
      nft_data.image_url,
      NEW.collection_address,
      NEW.token_id,
      OLD.owner_address, -- Original seller's wallet
      NOW()
    );
  END IF;
  
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."log_marketplace_listing"() OWNER TO "postgres";


COMMENT ON FUNCTION "public"."log_marketplace_listing"() IS 'Logs list activity for the ORIGINAL owner (before escrow transfer). Uses OLD.owner_address to get actual seller, not marketplace contract.';



CREATE OR REPLACE FUNCTION "public"."log_marketplace_sale"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  seller_user_id UUID;
  buyer_user_id UUID;
  nft_data RECORD;
BEGIN
  -- Get seller user ID from wallet address
  SELECT id INTO seller_user_id 
  FROM users 
  WHERE LOWER(wallet_address) = LOWER(OLD.owner_address);
  
  -- Get buyer user ID from wallet address
  SELECT id INTO buyer_user_id 
  FROM users 
  WHERE LOWER(wallet_address) = LOWER(NEW.owner_address);
  
  -- Get NFT metadata
  SELECT name, image_url INTO nft_data
  FROM nft_metadata
  WHERE LOWER(collection_address) = LOWER(NEW.collection_address)
  AND token_id = NEW.token_id
  LIMIT 1;
  
  -- Log sale activity for seller
  IF seller_user_id IS NOT NULL THEN
    INSERT INTO activities (
      user_id,
      activity_type,
      from_address,
      to_address,
      price,
      currency,
      nft_name,
      nft_image_url,
      collection_address,
      token_id,
      buyer_address,
      seller_address
    ) VALUES (
      seller_user_id,
      'sale',
      OLD.owner_address,
      NEW.owner_address,
      NEW.price,
      'G',
      COALESCE(nft_data.name, 'NFT #' || NEW.token_id),
      nft_data.image_url,
      NEW.collection_address,
      NEW.token_id,
      NEW.owner_address,
      OLD.owner_address
    );
  END IF;
  
  -- Log purchase activity for buyer
  IF buyer_user_id IS NOT NULL THEN
    INSERT INTO activities (
      user_id,
      activity_type,
      from_address,
      to_address,
      price,
      currency,
      nft_name,
      nft_image_url,
      collection_address,
      token_id,
      buyer_address,
      seller_address
    ) VALUES (
      buyer_user_id,
      'purchase',
      OLD.owner_address,
      NEW.owner_address,
      NEW.price,
      'G',
      COALESCE(nft_data.name, 'NFT #' || NEW.token_id),
      nft_data.image_url,
      NEW.collection_address,
      NEW.token_id,
      NEW.owner_address,
      OLD.owner_address
    );
  END IF;
  
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."log_marketplace_sale"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."log_user_activity"("p_user_wallet" "text", "p_activity_type" "text", "p_collection_address" "text" DEFAULT NULL::"text", "p_token_id" "text" DEFAULT NULL::"text", "p_price" numeric DEFAULT NULL::numeric, "p_transaction_hash" "text" DEFAULT NULL::"text", "p_from_address" "text" DEFAULT NULL::"text", "p_to_address" "text" DEFAULT NULL::"text", "p_nft_name" "text" DEFAULT NULL::"text", "p_nft_image_url" "text" DEFAULT NULL::"text") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  user_id_val UUID;
  activity_id UUID;
BEGIN
  -- Get user ID
  SELECT id INTO user_id_val
  FROM users
  WHERE LOWER(wallet_address) = LOWER(p_user_wallet);

  IF user_id_val IS NULL THEN
    RAISE EXCEPTION 'User not found for wallet: %', p_user_wallet;
  END IF;

  -- Insert activity (will fail if duplicate due to unique index)
  INSERT INTO activities (
    user_id,
    activity_type,
    collection_address,
    token_id,
    price,
    currency,
    transaction_hash,
    from_address,
    to_address,
    nft_name,
    nft_image_url,
    seller_address,
    buyer_address
  ) VALUES (
    user_id_val,
    p_activity_type,
    p_collection_address,
    p_token_id,
    p_price,
    'G',
    p_transaction_hash,
    p_from_address,
    p_to_address,
    p_nft_name,
    p_nft_image_url,
    CASE WHEN p_activity_type IN ('sale', 'list', 'delist') THEN p_from_address END,
    CASE WHEN p_activity_type = 'purchase' THEN p_to_address END
  )
  RETURNING id INTO activity_id;

  RETURN activity_id;
EXCEPTION
  WHEN unique_violation THEN
    -- Activity already exists, return NULL
    RETURN NULL;
END;
$$;


ALTER FUNCTION "public"."log_user_activity"("p_user_wallet" "text", "p_activity_type" "text", "p_collection_address" "text", "p_token_id" "text", "p_price" numeric, "p_transaction_hash" "text", "p_from_address" "text", "p_to_address" "text", "p_nft_name" "text", "p_nft_image_url" "text") OWNER TO "postgres";


COMMENT ON FUNCTION "public"."log_user_activity"("p_user_wallet" "text", "p_activity_type" "text", "p_collection_address" "text", "p_token_id" "text", "p_price" numeric, "p_transaction_hash" "text", "p_from_address" "text", "p_to_address" "text", "p_nft_name" "text", "p_nft_image_url" "text") IS 'Safely logs user activities with automatic duplicate prevention. Returns activity ID or NULL if duplicate.';



CREATE OR REPLACE FUNCTION "public"."recalculate_all_user_stats"() RETURNS TABLE("wallet_address" "text", "calculated_sales" bigint, "calculated_purchases" bigint, "calculated_deploys" bigint, "updated" boolean)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  RETURN QUERY
  WITH user_sales AS (
    SELECT 
      LOWER(a.seller_address) as wallet,
      COUNT(*) as sales_count
    FROM activities a
    WHERE a.activity_type = 'sale'
      AND a.seller_address IS NOT NULL
    GROUP BY LOWER(a.seller_address)
  ),
  user_purchases AS (
    SELECT 
      LOWER(a.buyer_address) as wallet,
      COUNT(*) as purchases_count
    FROM activities a
    WHERE a.activity_type = 'purchase'
      AND a.buyer_address IS NOT NULL
    GROUP BY LOWER(a.buyer_address)
  ),
  user_deploys AS (
    SELECT 
      LOWER(a.from_address) as wallet,
      COUNT(*) as deploys_count
    FROM activities a
    WHERE a.activity_type = 'deploy'
      AND a.from_address IS NOT NULL
    GROUP BY LOWER(a.from_address)
  )
  UPDATE users u
  SET 
    nfts_sold = COALESCE(us.sales_count, 0),
    nfts_bought = COALESCE(up.purchases_count, 0),
    collections_deployed = COALESCE(ud.deploys_count, 0),
    updated_at = now()
  FROM user_sales us
  FULL OUTER JOIN user_purchases up ON us.wallet = up.wallet
  FULL OUTER JOIN user_deploys ud ON COALESCE(us.wallet, up.wallet) = ud.wallet
  WHERE LOWER(u.wallet_address) = COALESCE(us.wallet, up.wallet, ud.wallet)
  RETURNING 
    u.wallet_address,
    COALESCE(us.sales_count, 0) as calculated_sales,
    COALESCE(up.purchases_count, 0) as calculated_purchases,
    COALESCE(ud.deploys_count, 0) as calculated_deploys,
    TRUE as updated;
END;
$$;


ALTER FUNCTION "public"."recalculate_all_user_stats"() OWNER TO "postgres";


COMMENT ON FUNCTION "public"."recalculate_all_user_stats"() IS 'Recalculates all user statistics from the activities table. Run this to fix any inconsistencies.';



CREATE OR REPLACE FUNCTION "public"."recalculate_user_stats"("user_wallet" "text") RETURNS TABLE("nfts_sold" bigint, "nfts_bought" bigint, "collections_deployed" bigint)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  sales_count BIGINT;
  purchases_count BIGINT;
  deploys_count BIGINT;
BEGIN
  -- Count sales
  SELECT COUNT(*) INTO sales_count
  FROM activities
  WHERE activity_type = 'sale'
    AND LOWER(seller_address) = LOWER(user_wallet);
  
  -- Count purchases
  SELECT COUNT(*) INTO purchases_count
  FROM activities
  WHERE activity_type = 'purchase'
    AND LOWER(buyer_address) = LOWER(user_wallet);
  
  -- Count deploys
  SELECT COUNT(*) INTO deploys_count
  FROM activities
  WHERE activity_type = 'deploy'
    AND LOWER(from_address) = LOWER(user_wallet);
  
  -- Update user record
  UPDATE users
  SET 
    nfts_sold = sales_count,
    nfts_bought = purchases_count,
    collections_deployed = deploys_count,
    updated_at = now()
  WHERE LOWER(wallet_address) = LOWER(user_wallet);
  
  RETURN QUERY SELECT sales_count, purchases_count, deploys_count;
END;
$$;


ALTER FUNCTION "public"."recalculate_user_stats"("user_wallet" "text") OWNER TO "postgres";


COMMENT ON FUNCTION "public"."recalculate_user_stats"("user_wallet" "text") IS 'Recalculates statistics for a single user from the activities table';



CREATE OR REPLACE FUNCTION "public"."refresh_user_tracking_analytics"() RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY user_tracking_analytics;
END;
$$;


ALTER FUNCTION "public"."refresh_user_tracking_analytics"() OWNER TO "postgres";


COMMENT ON FUNCTION "public"."refresh_user_tracking_analytics"() IS 'Refreshes the user tracking analytics materialized view. Call this periodically or after bulk operations.';



CREATE OR REPLACE FUNCTION "public"."reset_nft_commission"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  -- Reset commission when owner changes
  IF OLD.owner_address IS DISTINCT FROM NEW.owner_address THEN
    UPDATE nft_commissions
    SET 
      commission_balance = 0,
      owner_wallet = NEW.owner_address,
      total_likes = 0,
      total_views = 0,
      updated_at = now()
    WHERE LOWER(collection_address) = LOWER(NEW.collection_address)
    AND token_id = NEW.token_id;
    
    -- Delete likes and views for this NFT using collection_address and token_id
    DELETE FROM nft_likes 
    WHERE LOWER(collection_address) = LOWER(NEW.collection_address)
    AND token_id = NEW.token_id;
    
    DELETE FROM nft_views
    WHERE LOWER(collection_address) = LOWER(NEW.collection_address)
    AND token_id = NEW.token_id;
  END IF;
  
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."reset_nft_commission"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."schedule_user_tracking_refresh"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  -- Refresh the view after activities are inserted
  -- Note: In production, you might want to debounce this or use pg_cron
  PERFORM refresh_user_tracking_analytics();
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."schedule_user_tracking_refresh"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."snapshot_floor_prices"() RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  INSERT INTO collection_floor_price_cache (collection_address, floor_price, timestamp)
  SELECT 
    nm.collection_address,
    MIN(nm.price) as floor_price,
    NOW() as timestamp
  FROM nft_metadata nm
  INNER JOIN user_contracts uc ON LOWER(nm.collection_address) = LOWER(uc.contract_address)
  WHERE uc.is_verified = true
    AND nm.is_listed = true
    AND nm.price > 0
  GROUP BY nm.collection_address
  HAVING MIN(nm.price) > 0;
  
  -- Clean up old snapshots (keep only last 31 days for 30d calculations)
  DELETE FROM collection_floor_price_cache
  WHERE timestamp < NOW() - INTERVAL '31 days';
END;
$$;


ALTER FUNCTION "public"."snapshot_floor_prices"() OWNER TO "postgres";


COMMENT ON FUNCTION "public"."snapshot_floor_prices"() IS 'Creates hourly snapshots of floor prices for all verified collections. Should be run via cron job every hour';



CREATE OR REPLACE FUNCTION "public"."sync_marketplace_items"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_nft_id uuid;
  v_seller_wallet text;
  v_seller_id uuid;
  v_listing_type text;
  v_has_auction boolean;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    -- NFT is being LISTED (is_listed changes to true)
    IF NEW.is_listed = true AND (OLD.is_listed = false OR OLD.is_listed IS NULL) THEN
      
      -- Store the ORIGINAL owner's wallet (before transfer to marketplace contract)
      v_seller_wallet := OLD.owner_address;
      
      -- Update nft_metadata to track the original seller
      UPDATE nft_metadata
      SET seller_address = v_seller_wallet
      WHERE collection_address = NEW.collection_address
      AND token_id = NEW.token_id;
      
      -- Get seller's user ID from users table
      SELECT id INTO v_seller_id
      FROM users
      WHERE LOWER(wallet_address) = LOWER(v_seller_wallet);
      
      -- Try to get nft_id from nfts table (if it exists)
      SELECT id INTO v_nft_id
      FROM nfts
      WHERE LOWER(contract_address) = LOWER(NEW.collection_address)
      AND token_id = NEW.token_id
      LIMIT 1;
      
      -- Determine listing type by checking if there's a recent auction_start activity
      -- within the last 10 seconds (to catch auction listings)
      SELECT EXISTS (
        SELECT 1 FROM activities
        WHERE activity_type = 'auction_start'
        AND LOWER(collection_address) = LOWER(NEW.collection_address)
        AND token_id = NEW.token_id
        AND created_at > NOW() - INTERVAL '10 seconds'
      ) INTO v_has_auction;
      
      v_listing_type := CASE 
        WHEN v_has_auction THEN 'auction'
        ELSE 'fixed_price'
      END;
      
      RAISE NOTICE 'Listing NFT % on collection % as %', 
        NEW.token_id, NEW.collection_address, v_listing_type;
      
      -- Insert or update marketplace_items
      INSERT INTO marketplace_items (
        nft_id,
        seller_id,
        seller_wallet_address,
        price,
        currency,
        listing_type,
        is_active,
        token_id,
        contract_address,
        created_at,
        updated_at
      ) VALUES (
        v_nft_id,
        v_seller_id,
        NEW.owner_address, -- Marketplace contract address (escrow)
        COALESCE(NEW.price, 0),
        'G',
        v_listing_type, -- Now properly detected!
        true,
        NEW.token_id,
        NEW.collection_address,
        NOW(),
        NOW()
      )
      ON CONFLICT (token_id, contract_address) 
      WHERE is_active = true
      DO UPDATE SET
        seller_id = EXCLUDED.seller_id,
        seller_wallet_address = EXCLUDED.seller_wallet_address,
        price = EXCLUDED.price,
        listing_type = EXCLUDED.listing_type, -- Update listing type too
        is_active = true,
        updated_at = NOW();
      
    -- NFT is being DELISTED (is_listed changes to false)
    ELSIF NEW.is_listed = false AND OLD.is_listed = true THEN
      
      -- Mark marketplace item as inactive
      UPDATE marketplace_items
      SET 
        is_active = false,
        updated_at = NOW()
      WHERE LOWER(contract_address) = LOWER(NEW.collection_address)
      AND token_id = NEW.token_id
      AND is_active = true;
      
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."sync_marketplace_items"() OWNER TO "postgres";


COMMENT ON FUNCTION "public"."sync_marketplace_items"() IS 'Syncs nft_metadata listings to marketplace_items with proper auction/fixed_price detection';



CREATE OR REPLACE FUNCTION "public"."update_bootcamp_signups_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_bootcamp_signups_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_creator_verification"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  -- Check if profile is complete
  NEW.profile_completed = public.check_profile_completion(NEW);
  
  -- Update verified creator status if both conditions are met
  IF NEW.profile_completed = true AND NEW.galxe_passport_verified = true THEN
    NEW.is_verified_creator = true;
    IF OLD.verification_date IS NULL THEN
      NEW.verification_date = now();
    END IF;
  ELSE
    NEW.is_verified_creator = false;
  END IF;
  
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_creator_verification"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_floor_price_on_listing"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  -- Only proceed if this is a relevant change
  IF TG_OP = 'UPDATE' THEN
    IF (OLD.is_listed = NEW.is_listed AND OLD.price = NEW.price) THEN
      RETURN NEW;
    END IF;
  END IF;

  -- Note: We don't insert into collection_floor_price_cache here anymore
  -- Floor prices are calculated on-demand in get_collection_statistics()
  -- Only the hourly snapshot_floor_prices() function should insert rows
  
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_floor_price_on_listing"() OWNER TO "postgres";


COMMENT ON FUNCTION "public"."update_floor_price_on_listing"() IS 'Lightweight trigger that fires on listing changes but does NOT insert floor price snapshots. Only hourly snapshot_floor_prices() should insert.';



CREATE OR REPLACE FUNCTION "public"."update_nft_commission"("p_collection_address" "text", "p_token_id" bigint, "p_owner_wallet" "text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_total_likes BIGINT;
  v_total_views BIGINT;
  v_commission NUMERIC;
BEGIN
  -- Count likes for this NFT using collection_address and token_id
  SELECT COUNT(*) INTO v_total_likes
  FROM nft_likes
  WHERE LOWER(collection_address) = LOWER(p_collection_address)
  AND token_id = p_token_id;
  
  -- Count views for this NFT using collection_address and token_id
  SELECT COUNT(*) INTO v_total_views
  FROM nft_views
  WHERE LOWER(collection_address) = LOWER(p_collection_address)
  AND token_id = p_token_id;
  
  -- Calculate commission: 100 likes = 1 G, 100 views = 0.5 G
  v_commission := (v_total_likes::NUMERIC / 100) + (v_total_views::NUMERIC / 100 * 0.5);
  
  -- Upsert commission record
  INSERT INTO nft_commissions (
    collection_address,
    token_id,
    owner_wallet,
    total_likes,
    total_views,
    commission_balance,
    last_calculated_at
  ) VALUES (
    p_collection_address,
    p_token_id,
    p_owner_wallet,
    v_total_likes,
    v_total_views,
    v_commission,
    now()
  )
  ON CONFLICT (collection_address, token_id)
  DO UPDATE SET
    owner_wallet = EXCLUDED.owner_wallet,
    total_likes = EXCLUDED.total_likes,
    total_views = EXCLUDED.total_views,
    commission_balance = EXCLUDED.commission_balance,
    last_calculated_at = now(),
    updated_at = now();
END;
$$;


ALTER FUNCTION "public"."update_nft_commission"("p_collection_address" "text", "p_token_id" bigint, "p_owner_wallet" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_public_contracts_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_public_contracts_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_ticket_last_message"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  UPDATE support_tickets
  SET 
    last_message_at = NEW.created_at,
    last_admin_response_at = CASE WHEN NEW.is_admin THEN NEW.created_at ELSE last_admin_response_at END,
    updated_at = NOW()
  WHERE id = NEW.ticket_id;
  
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_ticket_last_message"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_updated_at_column"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_updated_at_column"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_user_xp_totals"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF NEW.completed = true AND (OLD.completed = false OR OLD.completed IS NULL) THEN
    INSERT INTO user_xp_totals (user_address, total_xp, classes_completed, current_level)
    VALUES (
      NEW.user_address,
      NEW.xp_earned,
      1,
      1
    )
    ON CONFLICT (user_address) DO UPDATE SET
      total_xp = user_xp_totals.total_xp + NEW.xp_earned,
      classes_completed = user_xp_totals.classes_completed + 1,
      current_level = GREATEST(1, FLOOR((user_xp_totals.total_xp + NEW.xp_earned) / 100)),
      updated_at = NOW();
  END IF;
  
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_user_xp_totals"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."users_are_connected"("user1_wallet" "text", "user2_wallet" "text") RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  -- Check if user1 follows user2 or vice versa
  RETURN EXISTS (
    SELECT 1 FROM user_follows uf
    JOIN users u1 ON uf.follower_id = u1.id
    JOIN users u2 ON uf.following_id = u2.id
    WHERE (u1.wallet_address = user1_wallet AND u2.wallet_address = user2_wallet)
       OR (u1.wallet_address = user2_wallet AND u2.wallet_address = user1_wallet)
  );
END;
$$;


ALTER FUNCTION "public"."users_are_connected"("user1_wallet" "text", "user2_wallet" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."validate_activity_collection_address"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  -- For marketplace-related activities, collection_address is required
  IF NEW.activity_type IN ('sale', 'purchase', 'list', 'delist', 'mint', 'transfer') THEN
    IF NEW.collection_address IS NULL OR NEW.collection_address = '' THEN
      RAISE EXCEPTION 'collection_address is required for % activities', NEW.activity_type;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."validate_activity_collection_address"() OWNER TO "postgres";


COMMENT ON FUNCTION "public"."validate_activity_collection_address"() IS 'Ensures that marketplace-related activities (sale, purchase, list, delist, mint, transfer) always have a collection_address populated. This is critical for collection statistics to work correctly.';



CREATE OR REPLACE FUNCTION "public"."verify_collection_ownership"("p_wallet_address" "text", "p_collection_address" "text") RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  v_user_id UUID;
  v_owns_collection BOOLEAN;
BEGIN
  -- Get user_id from wallet address
  SELECT id INTO v_user_id
  FROM users
  WHERE LOWER(wallet_address) = LOWER(p_wallet_address);
  
  IF v_user_id IS NULL THEN
    RETURN false;
  END IF;
  
  -- Check if user owns the collection in user_contracts
  SELECT EXISTS (
    SELECT 1
    FROM user_contracts
    WHERE user_id = v_user_id
    AND LOWER(contract_address) = LOWER(p_collection_address)
  ) INTO v_owns_collection;
  
  RETURN v_owns_collection;
END;
$$;


ALTER FUNCTION "public"."verify_collection_ownership"("p_wallet_address" "text", "p_collection_address" "text") OWNER TO "postgres";


COMMENT ON FUNCTION "public"."verify_collection_ownership"("p_wallet_address" "text", "p_collection_address" "text") IS 'Verifies if a wallet address owns a specific collection contract';



CREATE TABLE IF NOT EXISTS "public"."about_us_content" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "section_id" "text" NOT NULL,
    "section_label" "text" NOT NULL,
    "content" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "section_order" integer DEFAULT 0 NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."about_us_content" OWNER TO "postgres";


COMMENT ON TABLE "public"."about_us_content" IS 'Stores editable content for the About Us page';



CREATE TABLE IF NOT EXISTS "public"."activities" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid",
    "nft_id" "uuid",
    "collection_id" "uuid",
    "activity_type" "text" NOT NULL,
    "from_address" "text",
    "to_address" "text",
    "price" numeric(20,8),
    "currency" "text" DEFAULT 'G'::"text",
    "transaction_hash" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "nft_name" "text",
    "nft_image_url" "text",
    "collection_address" "text",
    "token_id" integer,
    "buyer_address" "text",
    "seller_address" "text",
    CONSTRAINT "activities_activity_type_check" CHECK (("activity_type" = ANY (ARRAY['mint'::"text", 'list'::"text", 'delist'::"text", 'sale'::"text", 'purchase'::"text", 'transfer'::"text", 'like'::"text", 'deploy'::"text", 'auction_start'::"text", 'auction_bid'::"text", 'auction_completed'::"text"])))
);


ALTER TABLE "public"."activities" OWNER TO "postgres";


COMMENT ON COLUMN "public"."activities"."activity_type" IS 'Activity type: mint, list, delist, purchase, sale, transfer, deploy, follow, like, stake, unstake';



CREATE TABLE IF NOT EXISTS "public"."admin_wallets" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "wallet_address" "text" NOT NULL,
    "privileges" "jsonb" DEFAULT '{"deploy_free": true, "manage_upcoming": true}'::"jsonb",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."admin_wallets" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."bootcamp_attendance" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_address" "text" NOT NULL,
    "class_id" "uuid" NOT NULL,
    "attended_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "duration_minutes" integer
);


ALTER TABLE "public"."bootcamp_attendance" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."bootcamp_classes" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "title" "text" NOT NULL,
    "description" "text",
    "video_url" "text" NOT NULL,
    "video_duration" integer,
    "scheduled_date" timestamp with time zone NOT NULL,
    "instructor_name" "text",
    "category" "text",
    "difficulty" "text",
    "xp_reward" integer DEFAULT 10 NOT NULL,
    "thumbnail_url" "text",
    "is_published" boolean DEFAULT false NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "bootcamp_classes_difficulty_check" CHECK (("difficulty" = ANY (ARRAY['beginner'::"text", 'intermediate'::"text", 'advanced'::"text"])))
);


ALTER TABLE "public"."bootcamp_classes" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."bootcamp_signups" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid",
    "wallet_address" "text" NOT NULL,
    "full_name" "text" NOT NULL,
    "discord_link" "text",
    "project_name" "text" NOT NULL,
    "collection_address" "text" NOT NULL,
    "is_verified" boolean DEFAULT false,
    "verified_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."bootcamp_signups" OWNER TO "postgres";


COMMENT ON TABLE "public"."bootcamp_signups" IS 'Stores bootcamp participant signups with collection ownership verification';



CREATE TABLE IF NOT EXISTS "public"."chat_messages" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "sender_wallet" "text" NOT NULL,
    "receiver_wallet" "text",
    "message" "text" NOT NULL,
    "read" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

ALTER TABLE ONLY "public"."chat_messages" REPLICA IDENTITY FULL;


ALTER TABLE "public"."chat_messages" OWNER TO "postgres";


COMMENT ON TABLE "public"."chat_messages" IS 'Direct messaging - users can only see conversations they are part of';



CREATE TABLE IF NOT EXISTS "public"."collection_floor_price_cache" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "collection_address" "text" NOT NULL,
    "floor_price" numeric NOT NULL,
    "timestamp" timestamp with time zone DEFAULT "now"() NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."collection_floor_price_cache" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."collection_follows" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_wallet" "text" NOT NULL,
    "collection_address" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."collection_follows" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."collection_verification_requests" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "contract_address" "text" NOT NULL,
    "contract_name" "text" NOT NULL,
    "contract_symbol" "text",
    "owner_wallet" "text" NOT NULL,
    "mint_price" numeric DEFAULT 0 NOT NULL,
    "total_supply" bigint DEFAULT 0 NOT NULL,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "admin_notes" "text",
    "requested_at" timestamp with time zone DEFAULT "now"(),
    "reviewed_at" timestamp with time zone,
    "reviewed_by_wallet" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "collection_verification_requests_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'approved'::"text", 'rejected'::"text"])))
);


ALTER TABLE "public"."collection_verification_requests" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."collection_views" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid",
    "collection_id" "uuid" NOT NULL,
    "ip_address" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."collection_views" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."commission_withdrawals" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_wallet" "text" NOT NULL,
    "amount" numeric NOT NULL,
    "status" "text" DEFAULT 'pending'::"text",
    "nft_details" "jsonb",
    "requested_at" timestamp with time zone DEFAULT "now"(),
    "processed_at" timestamp with time zone,
    "processed_by_wallet" "text",
    "admin_notes" "text",
    "transaction_hash" "text"
);


ALTER TABLE "public"."commission_withdrawals" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."contract_whitelist" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "contract_address" "text" NOT NULL,
    "wallet_address" "text" NOT NULL,
    "added_by_wallet" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."contract_whitelist" OWNER TO "postgres";


COMMENT ON TABLE "public"."contract_whitelist" IS 'Stores whitelisted wallet addresses for contract minting';



CREATE TABLE IF NOT EXISTS "public"."external_contracts" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid",
    "contract_address" "text" NOT NULL,
    "contract_name" "text" NOT NULL,
    "contract_type" "text" NOT NULL,
    "network" "text" DEFAULT 'ethereum'::"text",
    "description" "text",
    "is_verified" boolean DEFAULT false,
    "added_by_admin" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."external_contracts" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."marketplace_bids" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "marketplace_item_id" "uuid" NOT NULL,
    "bidder_wallet_address" "text" NOT NULL,
    "bid_amount" numeric NOT NULL,
    "currency" "text" DEFAULT 'ETH'::"text" NOT NULL,
    "transaction_hash" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "is_winning_bid" boolean DEFAULT false
);


ALTER TABLE "public"."marketplace_bids" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."marketplace_items" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "nft_id" "uuid",
    "seller_wallet_address" "text" NOT NULL,
    "price" numeric NOT NULL,
    "currency" "text" DEFAULT 'ETH'::"text" NOT NULL,
    "listing_type" "text" DEFAULT 'fixed_price'::"text" NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "expires_at" timestamp with time zone,
    "auction_id" bigint,
    "start_price" numeric,
    "reserve_price" numeric,
    "auction_start_time" timestamp with time zone,
    "auction_end_time" timestamp with time zone,
    "highest_bid" numeric DEFAULT 0,
    "highest_bidder_wallet" "text",
    "token_id" bigint,
    "contract_address" "text",
    "transaction_hash" "text",
    "seller_id" "uuid",
    "buyer_id" "uuid",
    "sold_at" timestamp with time zone,
    "platform_fee" numeric DEFAULT 0.025
);


ALTER TABLE "public"."marketplace_items" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."nft_likes" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "nft_id" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "collection_address" "text",
    "token_id" bigint
);


ALTER TABLE "public"."nft_likes" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."nft_metadata" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "collection_address" "text" NOT NULL,
    "token_id" bigint NOT NULL,
    "owner_address" "text" NOT NULL,
    "name" "text",
    "description" "text",
    "image_url" "text",
    "price" numeric DEFAULT 0,
    "metadata_uri" "text",
    "attributes" "jsonb" DEFAULT '[]'::"jsonb",
    "is_listed" boolean DEFAULT false,
    "last_synced_at" timestamp with time zone DEFAULT "now"(),
    "chain_id" integer DEFAULT 1625,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "seller_address" "text"
);


ALTER TABLE "public"."nft_metadata" OWNER TO "postgres";


COMMENT ON COLUMN "public"."nft_metadata"."seller_address" IS 'Original owner wallet address when NFT was listed (before transfer to marketplace escrow contract)';



CREATE TABLE IF NOT EXISTS "public"."nft_staking_rewards" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "collection_address" "text" NOT NULL,
    "token_id" bigint NOT NULL,
    "staker_wallet" "text" NOT NULL,
    "apy_rate" numeric DEFAULT 10 NOT NULL,
    "stake_start_time" timestamp with time zone NOT NULL,
    "last_reward_claim" timestamp with time zone,
    "total_rewards_earned" numeric DEFAULT 0,
    "pending_rewards" numeric DEFAULT 0,
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."nft_staking_rewards" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."nft_sync_status" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "collection_address" "text" NOT NULL,
    "sync_started_at" timestamp with time zone DEFAULT "now"(),
    "sync_completed_at" timestamp with time zone,
    "tokens_synced" integer DEFAULT 0,
    "tokens_failed" integer DEFAULT 0,
    "total_tokens" integer DEFAULT 0,
    "last_error" "text",
    "status" "text" DEFAULT 'pending'::"text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."nft_sync_status" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."nft_views" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid",
    "nft_id" "uuid",
    "ip_address" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "collection_address" "text",
    "token_id" bigint
);


ALTER TABLE "public"."nft_views" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."nfts" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "creator_id" "uuid" NOT NULL,
    "owner_id" "uuid" NOT NULL,
    "collection_id" "uuid",
    "name" "text" NOT NULL,
    "description" "text",
    "image_url" "text" NOT NULL,
    "price" numeric(18,8),
    "currency" "text" DEFAULT 'ETH'::"text",
    "attributes" "jsonb" DEFAULT '[]'::"jsonb",
    "is_listed" boolean DEFAULT false,
    "category" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "token_id" bigint,
    "contract_address" "text",
    "mint_tx_hash" "text",
    "metadata_uri" "text",
    "is_minted" boolean DEFAULT false
);


ALTER TABLE "public"."nfts" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."platform_fees" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "transaction_type" "text" NOT NULL,
    "collection_address" "text",
    "token_id" bigint,
    "transaction_hash" "text",
    "fee_amount" numeric NOT NULL,
    "total_sale_amount" numeric,
    "seller_address" "text",
    "buyer_address" "text",
    "currency" "text" DEFAULT 'G'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "valid_transaction_type" CHECK (("transaction_type" = ANY (ARRAY['marketplace_sale'::"text", 'nft_mint'::"text", 'collection_deploy'::"text", 'auction_sale'::"text"])))
);


ALTER TABLE "public"."platform_fees" OWNER TO "postgres";


COMMENT ON TABLE "public"."platform_fees" IS 'Tracks all platform fees collected from marketplace sales, NFT mints, and collection deployments';



CREATE TABLE IF NOT EXISTS "public"."public_contracts" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "contract_address" "text" NOT NULL,
    "contract_name" "text",
    "contract_symbol" "text",
    "contract_type" "text" NOT NULL,
    "total_supply" bigint DEFAULT 0,
    "owner_count" integer DEFAULT 0,
    "is_verified" boolean DEFAULT false,
    "metadata" "jsonb" DEFAULT '{}'::"jsonb",
    "first_seen_block" bigint,
    "last_synced_at" timestamp with time zone DEFAULT "now"(),
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "public_contracts_contract_type_check" CHECK (("contract_type" = ANY (ARRAY['ERC721'::"text", 'ERC1155'::"text"])))
);


ALTER TABLE "public"."public_contracts" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."reward_claims" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_wallet" "text" NOT NULL,
    "claim_amount" numeric DEFAULT 0 NOT NULL,
    "engagement_amount" numeric DEFAULT 0 NOT NULL,
    "staking_amount" numeric DEFAULT 0 NOT NULL,
    "bootcamp_amount" numeric DEFAULT 0 NOT NULL,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "transaction_hash" "text",
    "notes" "text",
    "requested_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "reviewed_at" timestamp with time zone,
    "reviewed_by" "text",
    "completed_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "reward_claims_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'approved'::"text", 'rejected'::"text", 'completed'::"text"])))
);


ALTER TABLE "public"."reward_claims" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."support_messages" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "ticket_id" "uuid" NOT NULL,
    "sender_wallet" "text" NOT NULL,
    "message" "text" NOT NULL,
    "is_admin" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."support_messages" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."support_tickets" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_wallet" "text" NOT NULL,
    "subject" "text" NOT NULL,
    "category" "text" DEFAULT 'general'::"text",
    "priority" "public"."support_priority" DEFAULT 'normal'::"public"."support_priority",
    "status" "public"."support_ticket_status" DEFAULT 'open'::"public"."support_ticket_status",
    "last_message_at" timestamp with time zone DEFAULT "now"(),
    "last_admin_response_at" timestamp with time zone,
    "assigned_admin_wallet" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "resolved_at" timestamp with time zone
);


ALTER TABLE "public"."support_tickets" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."upcoming_projects" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "title" "text" NOT NULL,
    "description" "text",
    "image_url" "text",
    "mint_date" timestamp with time zone,
    "total_supply" bigint,
    "followers" bigint DEFAULT 0,
    "is_live" boolean DEFAULT false,
    "creator_wallet" "text" NOT NULL,
    "contract_address" "text",
    "mint_price" numeric DEFAULT 0,
    "currency" "text" DEFAULT 'ETH'::"text",
    "social_links" "jsonb" DEFAULT '{}'::"jsonb",
    "category" "text",
    "featured" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."upcoming_projects" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."user_bootcamp_progress" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_address" "text" NOT NULL,
    "class_id" "uuid" NOT NULL,
    "watch_progress" integer DEFAULT 0 NOT NULL,
    "completed" boolean DEFAULT false NOT NULL,
    "xp_earned" integer DEFAULT 0 NOT NULL,
    "started_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "completed_at" timestamp with time zone,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "user_bootcamp_progress_watch_progress_check" CHECK ((("watch_progress" >= 0) AND ("watch_progress" <= 100)))
);


ALTER TABLE "public"."user_bootcamp_progress" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."user_commissions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_wallet" "text" NOT NULL,
    "total_staking_rewards" numeric DEFAULT 0,
    "pending_staking_rewards" numeric DEFAULT 0,
    "claimed_staking_rewards" numeric DEFAULT 0,
    "total_engagement_rewards" numeric DEFAULT 0,
    "pending_engagement_rewards" numeric DEFAULT 0,
    "claimed_engagement_rewards" numeric DEFAULT 0,
    "total_sales_commission" numeric DEFAULT 0,
    "pending_sales_commission" numeric DEFAULT 0,
    "claimed_sales_commission" numeric DEFAULT 0,
    "total_all_rewards" numeric DEFAULT 0,
    "lifetime_claimed" numeric DEFAULT 0,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "last_claim_date" timestamp with time zone
);


ALTER TABLE "public"."user_commissions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."user_contracts" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "contract_address" "text" NOT NULL,
    "contract_name" "text" NOT NULL,
    "contract_symbol" "text" NOT NULL,
    "max_supply" bigint NOT NULL,
    "mint_price" numeric DEFAULT 0 NOT NULL,
    "royalty_fee" integer DEFAULT 500 NOT NULL,
    "deployment_tx_hash" "text",
    "deployed_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "is_verified" boolean DEFAULT false,
    "total_minted" bigint DEFAULT 0,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "is_public" boolean DEFAULT false,
    "base_uri" "text",
    "display_image" "text",
    "is_spotlight" boolean DEFAULT false,
    "spotlight_priority" integer DEFAULT 0,
    "spotlight_url" "text",
    "spotlight_action" "text" DEFAULT 'view_creator'::"text",
    "spotlight_image" "text",
    "spotlight_type" "text" DEFAULT 'collection'::"text",
    "spotlight_title" "text",
    "spotlight_description" "text",
    "spotlight_button_text" "text",
    CONSTRAINT "user_contracts_spotlight_type_check" CHECK (("spotlight_type" = ANY (ARRAY['collection'::"text", 'advertisement'::"text"])))
);


ALTER TABLE "public"."user_contracts" OWNER TO "postgres";


COMMENT ON COLUMN "public"."user_contracts"."is_verified" IS 'Verified collection badge - shows trust/quality indicator across the platform';



COMMENT ON COLUMN "public"."user_contracts"."is_public" IS 'Whether this contract is available for public live minting';



COMMENT ON COLUMN "public"."user_contracts"."base_uri" IS 'IPFS base URI for contract metadata';



COMMENT ON COLUMN "public"."user_contracts"."spotlight_type" IS 'Type of spotlight item: collection (uses contract data) or advertisement (uses custom fields)';



COMMENT ON COLUMN "public"."user_contracts"."spotlight_title" IS 'Custom title for advertisements. If NULL and type=collection, uses contract_name';



COMMENT ON COLUMN "public"."user_contracts"."spotlight_description" IS 'Custom description for advertisements. If NULL and type=collection, uses minted/supply info';



COMMENT ON COLUMN "public"."user_contracts"."spotlight_button_text" IS 'Custom button text. If NULL, uses "View Creator" or "Learn More" based on spotlight_action';



CREATE TABLE IF NOT EXISTS "public"."user_follows" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "follower_id" "uuid" NOT NULL,
    "following_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."user_follows" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."user_public_profiles" AS
 SELECT "id",
    "display_name",
    "avatar_url",
    "banner_url",
    "is_verified_creator",
    "created_at"
   FROM "public"."users";


ALTER VIEW "public"."user_public_profiles" OWNER TO "postgres";


CREATE MATERIALIZED VIEW "public"."user_tracking_analytics" AS
 WITH "user_wallets" AS (
         SELECT DISTINCT "u"."id" AS "user_id",
            "u"."wallet_address",
            "u"."display_name",
            "u"."created_at" AS "user_joined_at"
           FROM "public"."users" "u"
        ), "collections_deployed" AS (
         SELECT "lower"("u"."wallet_address") AS "wallet_address",
            "count"(DISTINCT "uc"."contract_address") AS "total_collections",
            "array_agg"(DISTINCT "uc"."contract_name") AS "collection_names",
            "max"("uc"."deployed_at") AS "last_activity"
           FROM ("public"."user_contracts" "uc"
             JOIN "public"."users" "u" ON (("uc"."user_id" = "u"."id")))
          GROUP BY ("lower"("u"."wallet_address"))
        ), "mints" AS (
         SELECT "lower"("a"."from_address") AS "wallet_address",
            "count"(*) AS "total_mints",
            "count"(DISTINCT "a"."collection_address") AS "collections_minted_from",
            "max"("a"."created_at") AS "last_activity"
           FROM "public"."activities" "a"
          WHERE ("a"."activity_type" = 'mint'::"text")
          GROUP BY ("lower"("a"."from_address"))
        ), "listings" AS (
         SELECT "lower"("a"."seller_address") AS "wallet_address",
            "count"(*) AS "total_listings",
            "count"(DISTINCT "a"."collection_address") AS "collections_listed_from",
            "max"("a"."created_at") AS "last_activity"
           FROM "public"."activities" "a"
          WHERE ("a"."activity_type" = 'list'::"text")
          GROUP BY ("lower"("a"."seller_address"))
        ), "purchases" AS (
         SELECT "lower"("a"."buyer_address") AS "wallet_address",
            "count"(*) AS "total_purchases",
            "sum"("a"."price") AS "total_spent",
            "count"(DISTINCT "a"."collection_address") AS "collections_bought_from",
            "max"("a"."created_at") AS "last_activity"
           FROM "public"."activities" "a"
          WHERE ("a"."activity_type" = 'purchase'::"text")
          GROUP BY ("lower"("a"."buyer_address"))
        ), "sales" AS (
         SELECT "lower"("a"."seller_address") AS "wallet_address",
            "count"(*) AS "total_sales",
            "sum"("a"."price") AS "total_earned",
            "count"(DISTINCT "a"."collection_address") AS "collections_sold_from",
            "max"("a"."created_at") AS "last_activity"
           FROM "public"."activities" "a"
          WHERE ("a"."activity_type" = 'sale'::"text")
          GROUP BY ("lower"("a"."seller_address"))
        ), "auctions_started" AS (
         SELECT "lower"("a"."seller_address") AS "wallet_address",
            "count"(*) AS "total_auctions_started",
            "count"(DISTINCT "a"."collection_address") AS "collections_auctioned",
            "max"("a"."created_at") AS "last_activity"
           FROM "public"."activities" "a"
          WHERE ("a"."activity_type" = 'auction_start'::"text")
          GROUP BY ("lower"("a"."seller_address"))
        ), "auctions_won" AS (
         SELECT "lower"("a"."buyer_address") AS "wallet_address",
            "count"(*) AS "total_auctions_won",
            "sum"("a"."price") AS "total_auction_spent",
            "max"("a"."created_at") AS "last_activity"
           FROM "public"."activities" "a"
          WHERE ("a"."activity_type" = 'auction_completed'::"text")
          GROUP BY ("lower"("a"."buyer_address"))
        )
 SELECT "uw"."user_id",
    "uw"."wallet_address",
    "uw"."display_name",
    "uw"."user_joined_at",
    COALESCE("cd"."total_collections", (0)::bigint) AS "total_collections_deployed",
    "cd"."collection_names" AS "deployed_collection_names",
    "cd"."last_activity" AS "last_deploy_time",
    COALESCE("m"."total_mints", (0)::bigint) AS "total_mints",
    COALESCE("m"."collections_minted_from", (0)::bigint) AS "collections_minted_from",
    "m"."last_activity" AS "last_mint_time",
    COALESCE("l"."total_listings", (0)::bigint) AS "total_listings",
    COALESCE("l"."collections_listed_from", (0)::bigint) AS "collections_listed_from",
    "l"."last_activity" AS "last_list_time",
    COALESCE("p"."total_purchases", (0)::bigint) AS "total_purchases",
    COALESCE("p"."total_spent", (0)::numeric) AS "total_spent",
    COALESCE("p"."collections_bought_from", (0)::bigint) AS "collections_bought_from",
    "p"."last_activity" AS "last_purchase_time",
    COALESCE("s"."total_sales", (0)::bigint) AS "total_sales",
    COALESCE("s"."total_earned", (0)::numeric) AS "total_earned",
    COALESCE("s"."collections_sold_from", (0)::bigint) AS "collections_sold_from",
    "s"."last_activity" AS "last_sale_time",
    COALESCE("aus"."total_auctions_started", (0)::bigint) AS "total_auctions_started",
    COALESCE("aus"."collections_auctioned", (0)::bigint) AS "collections_auctioned",
    "aus"."last_activity" AS "last_auction_start_time",
    COALESCE("auw"."total_auctions_won", (0)::bigint) AS "total_auctions_won",
    COALESCE("auw"."total_auction_spent", (0)::numeric) AS "total_auction_spent",
    "auw"."last_activity" AS "last_auction_won_time",
    GREATEST("cd"."last_activity", "m"."last_activity", "l"."last_activity", "p"."last_activity", "s"."last_activity", "aus"."last_activity", "auw"."last_activity") AS "last_activity_time"
   FROM ((((((("user_wallets" "uw"
     LEFT JOIN "collections_deployed" "cd" ON (("lower"("uw"."wallet_address") = "cd"."wallet_address")))
     LEFT JOIN "mints" "m" ON (("lower"("uw"."wallet_address") = "m"."wallet_address")))
     LEFT JOIN "listings" "l" ON (("lower"("uw"."wallet_address") = "l"."wallet_address")))
     LEFT JOIN "purchases" "p" ON (("lower"("uw"."wallet_address") = "p"."wallet_address")))
     LEFT JOIN "sales" "s" ON (("lower"("uw"."wallet_address") = "s"."wallet_address")))
     LEFT JOIN "auctions_started" "aus" ON (("lower"("uw"."wallet_address") = "aus"."wallet_address")))
     LEFT JOIN "auctions_won" "auw" ON (("lower"("uw"."wallet_address") = "auw"."wallet_address")))
  WHERE (("cd"."total_collections" > 0) OR ("m"."total_mints" > 0) OR ("l"."total_listings" > 0) OR ("p"."total_purchases" > 0) OR ("s"."total_sales" > 0) OR ("aus"."total_auctions_started" > 0) OR ("auw"."total_auctions_won" > 0))
  WITH NO DATA;


ALTER MATERIALIZED VIEW "public"."user_tracking_analytics" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."user_xp_totals" (
    "user_address" "text" NOT NULL,
    "total_xp" integer DEFAULT 0 NOT NULL,
    "classes_completed" integer DEFAULT 0 NOT NULL,
    "current_level" integer DEFAULT 1 NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."user_xp_totals" OWNER TO "postgres";


ALTER TABLE ONLY "public"."about_us_content"
    ADD CONSTRAINT "about_us_content_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."about_us_content"
    ADD CONSTRAINT "about_us_content_section_id_key" UNIQUE ("section_id");



ALTER TABLE ONLY "public"."activities"
    ADD CONSTRAINT "activities_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."admin_wallets"
    ADD CONSTRAINT "admin_wallets_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."admin_wallets"
    ADD CONSTRAINT "admin_wallets_wallet_address_key" UNIQUE ("wallet_address");



ALTER TABLE ONLY "public"."bootcamp_attendance"
    ADD CONSTRAINT "bootcamp_attendance_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."bootcamp_attendance"
    ADD CONSTRAINT "bootcamp_attendance_user_address_class_id_key" UNIQUE ("user_address", "class_id");



ALTER TABLE ONLY "public"."bootcamp_classes"
    ADD CONSTRAINT "bootcamp_classes_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."bootcamp_signups"
    ADD CONSTRAINT "bootcamp_signups_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."bootcamp_signups"
    ADD CONSTRAINT "bootcamp_signups_user_id_key" UNIQUE ("user_id");



ALTER TABLE ONLY "public"."bootcamp_signups"
    ADD CONSTRAINT "bootcamp_signups_wallet_address_key" UNIQUE ("wallet_address");



ALTER TABLE ONLY "public"."chat_messages"
    ADD CONSTRAINT "chat_messages_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."collection_floor_price_cache"
    ADD CONSTRAINT "collection_floor_price_cache_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."collection_follows"
    ADD CONSTRAINT "collection_follows_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."collection_follows"
    ADD CONSTRAINT "collection_follows_user_wallet_collection_address_key" UNIQUE ("user_wallet", "collection_address");



ALTER TABLE ONLY "public"."collection_verification_requests"
    ADD CONSTRAINT "collection_verification_requests_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."collection_views"
    ADD CONSTRAINT "collection_views_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."collections"
    ADD CONSTRAINT "collections_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."commission_withdrawals"
    ADD CONSTRAINT "commission_withdrawals_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."contract_whitelist"
    ADD CONSTRAINT "contract_whitelist_contract_address_wallet_address_key" UNIQUE ("contract_address", "wallet_address");



ALTER TABLE ONLY "public"."contract_whitelist"
    ADD CONSTRAINT "contract_whitelist_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."external_contracts"
    ADD CONSTRAINT "external_contracts_contract_address_network_key" UNIQUE ("contract_address", "network");



ALTER TABLE ONLY "public"."external_contracts"
    ADD CONSTRAINT "external_contracts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."marketplace_bids"
    ADD CONSTRAINT "marketplace_bids_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."marketplace_items"
    ADD CONSTRAINT "marketplace_items_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."nft_likes"
    ADD CONSTRAINT "nft_likes_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."nft_likes"
    ADD CONSTRAINT "nft_likes_user_id_nft_id_key" UNIQUE ("user_id", "nft_id");



ALTER TABLE ONLY "public"."nft_metadata"
    ADD CONSTRAINT "nft_metadata_collection_address_token_id_key" UNIQUE ("collection_address", "token_id");



ALTER TABLE ONLY "public"."nft_metadata"
    ADD CONSTRAINT "nft_metadata_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."nft_staking_rewards"
    ADD CONSTRAINT "nft_staking_rewards_collection_address_token_id_staker_wall_key" UNIQUE ("collection_address", "token_id", "staker_wallet");



ALTER TABLE ONLY "public"."nft_staking_rewards"
    ADD CONSTRAINT "nft_staking_rewards_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."nft_sync_status"
    ADD CONSTRAINT "nft_sync_status_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."nft_views"
    ADD CONSTRAINT "nft_views_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."nfts"
    ADD CONSTRAINT "nfts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."platform_fees"
    ADD CONSTRAINT "platform_fees_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."public_contracts"
    ADD CONSTRAINT "public_contracts_contract_address_key" UNIQUE ("contract_address");



ALTER TABLE ONLY "public"."public_contracts"
    ADD CONSTRAINT "public_contracts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."reward_claims"
    ADD CONSTRAINT "reward_claims_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."support_messages"
    ADD CONSTRAINT "support_messages_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."support_tickets"
    ADD CONSTRAINT "support_tickets_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."upcoming_projects"
    ADD CONSTRAINT "upcoming_projects_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."user_bootcamp_progress"
    ADD CONSTRAINT "user_bootcamp_progress_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."user_bootcamp_progress"
    ADD CONSTRAINT "user_bootcamp_progress_user_address_class_id_key" UNIQUE ("user_address", "class_id");



ALTER TABLE ONLY "public"."user_commissions"
    ADD CONSTRAINT "user_commissions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."user_commissions"
    ADD CONSTRAINT "user_commissions_user_wallet_key" UNIQUE ("user_wallet");



ALTER TABLE ONLY "public"."user_contracts"
    ADD CONSTRAINT "user_contracts_contract_address_key" UNIQUE ("contract_address");



ALTER TABLE ONLY "public"."user_contracts"
    ADD CONSTRAINT "user_contracts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."user_follows"
    ADD CONSTRAINT "user_follows_follower_id_following_id_key" UNIQUE ("follower_id", "following_id");



ALTER TABLE ONLY "public"."user_follows"
    ADD CONSTRAINT "user_follows_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."user_xp_totals"
    ADD CONSTRAINT "user_xp_totals_pkey" PRIMARY KEY ("user_address");



ALTER TABLE ONLY "public"."users"
    ADD CONSTRAINT "users_discord_id_key" UNIQUE ("discord_id");



ALTER TABLE ONLY "public"."users"
    ADD CONSTRAINT "users_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."users"
    ADD CONSTRAINT "users_wallet_address_key" UNIQUE ("wallet_address");



CREATE INDEX "idx_activities_addresses" ON "public"."activities" USING "btree" ("from_address", "to_address");



CREATE INDEX "idx_activities_buyer_address" ON "public"."activities" USING "btree" ("buyer_address");



CREATE INDEX "idx_activities_collection_address" ON "public"."activities" USING "btree" ("collection_address");



CREATE INDEX "idx_activities_collection_stats" ON "public"."activities" USING "btree" ("collection_address", "activity_type", "created_at", "price") WHERE (("activity_type" = ANY (ARRAY['sale'::"text", 'purchase'::"text"])) AND ("collection_address" IS NOT NULL));



CREATE INDEX "idx_activities_created_at" ON "public"."activities" USING "btree" ("created_at" DESC);



CREATE INDEX "idx_activities_seller_address" ON "public"."activities" USING "btree" ("seller_address");



CREATE INDEX "idx_activities_type" ON "public"."activities" USING "btree" ("activity_type");



CREATE UNIQUE INDEX "idx_activities_unique_tx" ON "public"."activities" USING "btree" (COALESCE("transaction_hash", ''::"text"), "activity_type", COALESCE("collection_address", ''::"text"), COALESCE("token_id", '-1'::integer), "user_id", "created_at") WHERE (("transaction_hash" IS NOT NULL) OR (("collection_address" IS NOT NULL) AND ("token_id" IS NOT NULL)));



COMMENT ON INDEX "public"."idx_activities_unique_tx" IS 'Prevents duplicate activity records for the same transaction/NFT/user combination';



CREATE INDEX "idx_activities_user_id" ON "public"."activities" USING "btree" ("user_id");



CREATE INDEX "idx_admin_wallets_address" ON "public"."admin_wallets" USING "btree" ("wallet_address");



CREATE INDEX "idx_attendance_class" ON "public"."bootcamp_attendance" USING "btree" ("class_id");



CREATE INDEX "idx_attendance_user" ON "public"."bootcamp_attendance" USING "btree" ("user_address");



CREATE INDEX "idx_bootcamp_classes_published" ON "public"."bootcamp_classes" USING "btree" ("is_published");



CREATE INDEX "idx_bootcamp_classes_scheduled" ON "public"."bootcamp_classes" USING "btree" ("scheduled_date");



CREATE INDEX "idx_bootcamp_signups_collection" ON "public"."bootcamp_signups" USING "btree" ("collection_address");



CREATE INDEX "idx_bootcamp_signups_created" ON "public"."bootcamp_signups" USING "btree" ("created_at" DESC);



CREATE INDEX "idx_bootcamp_signups_user_id" ON "public"."bootcamp_signups" USING "btree" ("user_id");



CREATE INDEX "idx_bootcamp_signups_verified" ON "public"."bootcamp_signups" USING "btree" ("is_verified");



CREATE INDEX "idx_bootcamp_signups_wallet" ON "public"."bootcamp_signups" USING "btree" ("wallet_address");



CREATE INDEX "idx_chat_messages_created_at" ON "public"."chat_messages" USING "btree" ("created_at" DESC);



CREATE INDEX "idx_chat_messages_receiver" ON "public"."chat_messages" USING "btree" ("receiver_wallet");



CREATE INDEX "idx_chat_messages_sender" ON "public"."chat_messages" USING "btree" ("sender_wallet");



CREATE INDEX "idx_collection_views_collection" ON "public"."collection_views" USING "btree" ("collection_id");



CREATE INDEX "idx_collection_views_created" ON "public"."collection_views" USING "btree" ("created_at");



CREATE INDEX "idx_collections_live_minting" ON "public"."collections" USING "btree" ("is_live_minting", "mint_start_date", "mint_end_date");



CREATE INDEX "idx_collections_spotlight" ON "public"."collections" USING "btree" ("is_spotlight", "spotlight_priority") WHERE ("is_spotlight" = true);



CREATE INDEX "idx_collections_tags" ON "public"."collections" USING "gin" ("tags");



CREATE INDEX "idx_commission_withdrawals_status" ON "public"."commission_withdrawals" USING "btree" ("status");



CREATE INDEX "idx_commission_withdrawals_user" ON "public"."commission_withdrawals" USING "btree" ("user_wallet");



CREATE INDEX "idx_contract_whitelist_contract" ON "public"."contract_whitelist" USING "btree" ("contract_address");



CREATE INDEX "idx_contract_whitelist_wallet" ON "public"."contract_whitelist" USING "btree" ("wallet_address");



CREATE INDEX "idx_external_contracts_address" ON "public"."external_contracts" USING "btree" ("contract_address");



CREATE INDEX "idx_external_contracts_user" ON "public"."external_contracts" USING "btree" ("user_id");



CREATE INDEX "idx_marketplace_bids_bidder" ON "public"."marketplace_bids" USING "btree" ("bidder_wallet_address");



CREATE INDEX "idx_marketplace_bids_item" ON "public"."marketplace_bids" USING "btree" ("marketplace_item_id");



CREATE INDEX "idx_marketplace_bids_item_id" ON "public"."marketplace_bids" USING "btree" ("marketplace_item_id");



CREATE INDEX "idx_marketplace_items_active" ON "public"."marketplace_items" USING "btree" ("is_active");



CREATE UNIQUE INDEX "idx_marketplace_items_active_listing" ON "public"."marketplace_items" USING "btree" ("token_id", "contract_address") WHERE ("is_active" = true);



COMMENT ON INDEX "public"."idx_marketplace_items_active_listing" IS 'Ensures only one active listing per NFT (token_id + contract_address combination)';



CREATE INDEX "idx_marketplace_items_listing_type" ON "public"."marketplace_items" USING "btree" ("listing_type");



CREATE INDEX "idx_marketplace_items_listing_type_active" ON "public"."marketplace_items" USING "btree" ("listing_type", "is_active") WHERE ("is_active" = true);



COMMENT ON INDEX "public"."idx_marketplace_items_listing_type_active" IS 'Optimizes queries filtering by listing type and active status';



CREATE INDEX "idx_marketplace_items_price" ON "public"."marketplace_items" USING "btree" ("price");



CREATE INDEX "idx_marketplace_items_seller" ON "public"."marketplace_items" USING "btree" ("seller_wallet_address");



CREATE UNIQUE INDEX "idx_nft_likes_user_nft" ON "public"."nft_likes" USING "btree" ("user_id", "collection_address", "token_id") WHERE (("collection_address" IS NOT NULL) AND ("token_id" IS NOT NULL));



CREATE INDEX "idx_nft_metadata_collection" ON "public"."nft_metadata" USING "btree" ("collection_address");



CREATE INDEX "idx_nft_metadata_last_synced" ON "public"."nft_metadata" USING "btree" ("last_synced_at");



CREATE INDEX "idx_nft_metadata_listed" ON "public"."nft_metadata" USING "btree" ("is_listed") WHERE ("is_listed" = true);



CREATE INDEX "idx_nft_metadata_owner" ON "public"."nft_metadata" USING "btree" ("owner_address");



CREATE INDEX "idx_nft_metadata_seller" ON "public"."nft_metadata" USING "btree" ("seller_address");



CREATE INDEX "idx_nft_metadata_token_id" ON "public"."nft_metadata" USING "btree" ("token_id");



CREATE INDEX "idx_nft_views_created" ON "public"."nft_views" USING "btree" ("created_at");



CREATE INDEX "idx_nft_views_nft" ON "public"."nft_views" USING "btree" ("nft_id");



CREATE INDEX "idx_nfts_contract_token" ON "public"."nfts" USING "btree" ("contract_address", "token_id");



CREATE INDEX "idx_nfts_mint_tx" ON "public"."nfts" USING "btree" ("mint_tx_hash");



CREATE INDEX "idx_platform_fees_collection" ON "public"."platform_fees" USING "btree" ("collection_address");



CREATE INDEX "idx_platform_fees_created_at" ON "public"."platform_fees" USING "btree" ("created_at" DESC);



CREATE INDEX "idx_platform_fees_transaction_hash" ON "public"."platform_fees" USING "btree" ("transaction_hash");



CREATE INDEX "idx_public_contracts_address" ON "public"."public_contracts" USING "btree" ("contract_address");



CREATE INDEX "idx_public_contracts_type" ON "public"."public_contracts" USING "btree" ("contract_type");



CREATE INDEX "idx_public_contracts_verified" ON "public"."public_contracts" USING "btree" ("is_verified");



CREATE INDEX "idx_staking_rewards_active" ON "public"."nft_staking_rewards" USING "btree" ("is_active");



CREATE INDEX "idx_staking_rewards_staker" ON "public"."nft_staking_rewards" USING "btree" ("staker_wallet");



CREATE INDEX "idx_support_messages_created" ON "public"."support_messages" USING "btree" ("created_at");



CREATE INDEX "idx_support_messages_ticket" ON "public"."support_messages" USING "btree" ("ticket_id");



CREATE INDEX "idx_support_tickets_last_message" ON "public"."support_tickets" USING "btree" ("last_message_at" DESC);



CREATE INDEX "idx_support_tickets_status" ON "public"."support_tickets" USING "btree" ("status");



CREATE INDEX "idx_support_tickets_user" ON "public"."support_tickets" USING "btree" ("user_wallet");



CREATE INDEX "idx_sync_status_collection" ON "public"."nft_sync_status" USING "btree" ("collection_address");



CREATE INDEX "idx_sync_status_status" ON "public"."nft_sync_status" USING "btree" ("status");



CREATE INDEX "idx_upcoming_projects_creator" ON "public"."upcoming_projects" USING "btree" ("creator_wallet");



CREATE INDEX "idx_upcoming_projects_featured" ON "public"."upcoming_projects" USING "btree" ("featured");



CREATE INDEX "idx_user_commissions_wallet" ON "public"."user_commissions" USING "btree" ("user_wallet");



CREATE INDEX "idx_user_contracts_address" ON "public"."user_contracts" USING "btree" ("contract_address");



CREATE INDEX "idx_user_contracts_is_verified" ON "public"."user_contracts" USING "btree" ("is_verified") WHERE ("is_verified" = true);



CREATE INDEX "idx_user_contracts_spotlight" ON "public"."user_contracts" USING "btree" ("is_spotlight", "spotlight_priority" DESC) WHERE ("is_spotlight" = true);



CREATE INDEX "idx_user_contracts_user_id" ON "public"."user_contracts" USING "btree" ("user_id");



CREATE INDEX "idx_user_follows_follower" ON "public"."user_follows" USING "btree" ("follower_id");



CREATE INDEX "idx_user_follows_following" ON "public"."user_follows" USING "btree" ("following_id");



CREATE INDEX "idx_user_progress_class" ON "public"."user_bootcamp_progress" USING "btree" ("class_id");



CREATE INDEX "idx_user_progress_user" ON "public"."user_bootcamp_progress" USING "btree" ("user_address");



CREATE INDEX "idx_user_tracking_last_activity" ON "public"."user_tracking_analytics" USING "btree" ("last_activity_time" DESC);



CREATE INDEX "idx_user_tracking_total_collections" ON "public"."user_tracking_analytics" USING "btree" ("total_collections_deployed" DESC);



CREATE INDEX "idx_user_tracking_total_mints" ON "public"."user_tracking_analytics" USING "btree" ("total_mints" DESC);



CREATE INDEX "idx_user_tracking_total_purchases" ON "public"."user_tracking_analytics" USING "btree" ("total_purchases" DESC);



CREATE UNIQUE INDEX "idx_user_tracking_user_id" ON "public"."user_tracking_analytics" USING "btree" ("user_id");



CREATE INDEX "idx_user_tracking_wallet" ON "public"."user_tracking_analytics" USING "btree" ("wallet_address");



CREATE INDEX "idx_users_discord_id" ON "public"."users" USING "btree" ("discord_id");



CREATE INDEX "idx_users_dismissed_onboarding" ON "public"."users" USING "btree" ("dismissed_onboarding");



CREATE INDEX "idx_users_profile_completed" ON "public"."users" USING "btree" ("profile_completed");



CREATE INDEX "idx_users_verification_stats" ON "public"."users" USING "btree" ("collections_deployed", "nfts_sold", "nfts_bought");



CREATE INDEX "idx_users_verified_creator" ON "public"."users" USING "btree" ("is_verified_creator");



CREATE INDEX "idx_verification_requests_owner" ON "public"."collection_verification_requests" USING "btree" ("owner_wallet");



CREATE INDEX "idx_verification_requests_status" ON "public"."collection_verification_requests" USING "btree" ("status");



CREATE UNIQUE INDEX "unique_open_ticket_per_user" ON "public"."support_tickets" USING "btree" ("user_wallet") WHERE ("status" = ANY (ARRAY['open'::"public"."support_ticket_status", 'in_progress'::"public"."support_ticket_status"]));



CREATE OR REPLACE TRIGGER "bootcamp_signups_updated_at" BEFORE UPDATE ON "public"."bootcamp_signups" FOR EACH ROW EXECUTE FUNCTION "public"."update_bootcamp_signups_updated_at"();



CREATE OR REPLACE TRIGGER "check_verification_trigger" BEFORE INSERT OR UPDATE ON "public"."users" FOR EACH ROW EXECUTE FUNCTION "public"."check_verification_requirements"();



CREATE OR REPLACE TRIGGER "ensure_lowercase_admin_wallet" BEFORE INSERT OR UPDATE ON "public"."admin_wallets" FOR EACH ROW EXECUTE FUNCTION "public"."ensure_lowercase_wallet_address"();



CREATE OR REPLACE TRIGGER "reset_commission_on_transfer" AFTER UPDATE ON "public"."nft_metadata" FOR EACH ROW EXECUTE FUNCTION "public"."reset_nft_commission"();



CREATE OR REPLACE TRIGGER "trigger_log_marketplace_delist" AFTER UPDATE OF "is_listed" ON "public"."nft_metadata" FOR EACH ROW EXECUTE FUNCTION "public"."log_marketplace_delist"();



CREATE OR REPLACE TRIGGER "trigger_log_marketplace_listing" AFTER UPDATE OF "is_listed" ON "public"."nft_metadata" FOR EACH ROW EXECUTE FUNCTION "public"."log_marketplace_listing"();



CREATE OR REPLACE TRIGGER "trigger_log_marketplace_sale" AFTER UPDATE OF "owner_address" ON "public"."nft_metadata" FOR EACH ROW WHEN ((("old"."owner_address" IS DISTINCT FROM "new"."owner_address") AND ("new"."price" > (0)::numeric))) EXECUTE FUNCTION "public"."log_marketplace_sale"();



CREATE OR REPLACE TRIGGER "trigger_sync_marketplace_items" AFTER UPDATE OF "is_listed", "price" ON "public"."nft_metadata" FOR EACH ROW EXECUTE FUNCTION "public"."sync_marketplace_items"();



CREATE OR REPLACE TRIGGER "trigger_update_floor_price_on_listing" AFTER INSERT OR UPDATE OF "is_listed", "price" ON "public"."nft_metadata" FOR EACH ROW EXECUTE FUNCTION "public"."update_floor_price_on_listing"();



CREATE OR REPLACE TRIGGER "trigger_update_user_xp" AFTER INSERT OR UPDATE ON "public"."user_bootcamp_progress" FOR EACH ROW EXECUTE FUNCTION "public"."update_user_xp_totals"();



CREATE OR REPLACE TRIGGER "update_about_us_content_updated_at" BEFORE UPDATE ON "public"."about_us_content" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_collections_updated_at" BEFORE UPDATE ON "public"."collections" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_external_contracts_updated_at" BEFORE UPDATE ON "public"."external_contracts" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_marketplace_items_updated_at" BEFORE UPDATE ON "public"."marketplace_items" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_nft_metadata_updated_at" BEFORE UPDATE ON "public"."nft_metadata" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_nfts_updated_at" BEFORE UPDATE ON "public"."nfts" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_public_contracts_updated_at" BEFORE UPDATE ON "public"."public_contracts" FOR EACH ROW EXECUTE FUNCTION "public"."update_public_contracts_updated_at"();



CREATE OR REPLACE TRIGGER "update_staking_rewards_updated_at" BEFORE UPDATE ON "public"."nft_staking_rewards" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_support_tickets_updated_at" BEFORE UPDATE ON "public"."support_tickets" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_ticket_on_new_message" AFTER INSERT ON "public"."support_messages" FOR EACH ROW EXECUTE FUNCTION "public"."update_ticket_last_message"();



CREATE OR REPLACE TRIGGER "update_upcoming_projects_updated_at" BEFORE UPDATE ON "public"."upcoming_projects" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_user_commissions_updated_at" BEFORE UPDATE ON "public"."user_commissions" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_user_contracts_updated_at" BEFORE UPDATE ON "public"."user_contracts" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_users_updated_at" BEFORE UPDATE ON "public"."users" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_verification_requests_updated_at" BEFORE UPDATE ON "public"."collection_verification_requests" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "validate_activity_collection_address_trigger" BEFORE INSERT ON "public"."activities" FOR EACH ROW EXECUTE FUNCTION "public"."validate_activity_collection_address"();



ALTER TABLE ONLY "public"."activities"
    ADD CONSTRAINT "activities_collection_id_fkey" FOREIGN KEY ("collection_id") REFERENCES "public"."collections"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."activities"
    ADD CONSTRAINT "activities_nft_id_fkey" FOREIGN KEY ("nft_id") REFERENCES "public"."nfts"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."activities"
    ADD CONSTRAINT "activities_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."bootcamp_attendance"
    ADD CONSTRAINT "bootcamp_attendance_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "public"."bootcamp_classes"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."bootcamp_signups"
    ADD CONSTRAINT "bootcamp_signups_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."collections"
    ADD CONSTRAINT "collections_creator_id_fkey" FOREIGN KEY ("creator_id") REFERENCES "public"."users"("id");



ALTER TABLE ONLY "public"."external_contracts"
    ADD CONSTRAINT "external_contracts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."marketplace_bids"
    ADD CONSTRAINT "marketplace_bids_item_id_fkey" FOREIGN KEY ("marketplace_item_id") REFERENCES "public"."marketplace_items"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."marketplace_items"
    ADD CONSTRAINT "marketplace_items_buyer_id_fkey" FOREIGN KEY ("buyer_id") REFERENCES "public"."users"("id");



ALTER TABLE ONLY "public"."marketplace_items"
    ADD CONSTRAINT "marketplace_items_nft_id_fkey" FOREIGN KEY ("nft_id") REFERENCES "public"."nfts"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."marketplace_items"
    ADD CONSTRAINT "marketplace_items_seller_id_fkey" FOREIGN KEY ("seller_id") REFERENCES "public"."users"("id");



ALTER TABLE ONLY "public"."nfts"
    ADD CONSTRAINT "nfts_collection_id_fkey" FOREIGN KEY ("collection_id") REFERENCES "public"."collections"("id");



ALTER TABLE ONLY "public"."nfts"
    ADD CONSTRAINT "nfts_creator_id_fkey" FOREIGN KEY ("creator_id") REFERENCES "public"."users"("id");



ALTER TABLE ONLY "public"."nfts"
    ADD CONSTRAINT "nfts_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id");



ALTER TABLE ONLY "public"."support_messages"
    ADD CONSTRAINT "support_messages_ticket_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "public"."support_tickets"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_bootcamp_progress"
    ADD CONSTRAINT "user_bootcamp_progress_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "public"."bootcamp_classes"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_contracts"
    ADD CONSTRAINT "user_contracts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_follows"
    ADD CONSTRAINT "user_follows_follower_id_fkey" FOREIGN KEY ("follower_id") REFERENCES "public"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_follows"
    ADD CONSTRAINT "user_follows_following_id_fkey" FOREIGN KEY ("following_id") REFERENCES "public"."users"("id") ON DELETE CASCADE;



CREATE POLICY "Activities are viewable by everyone" ON "public"."activities" FOR SELECT USING (true);



CREATE POLICY "Admin can create upcoming projects" ON "public"."upcoming_projects" FOR INSERT WITH CHECK (("creator_wallet" = '0xC928E0e89F1267A5bd7bF900536884441D4b8E30'::"text"));



CREATE POLICY "Admin can delete upcoming projects" ON "public"."upcoming_projects" FOR DELETE USING (("creator_wallet" = '0xC928E0e89F1267A5bd7bF900536884441D4b8E30'::"text"));



CREATE POLICY "Admin can update upcoming projects" ON "public"."upcoming_projects" FOR UPDATE USING (("creator_wallet" = '0xC928E0e89F1267A5bd7bF900536884441D4b8E30'::"text"));



CREATE POLICY "Admins can manage all classes" ON "public"."bootcamp_classes" USING ((EXISTS ( SELECT 1
   FROM "public"."admin_wallets"
  WHERE (("admin_wallets"."wallet_address" IS NOT NULL) AND ((("admin_wallets"."privileges" ->> 'platform_admin'::"text"))::boolean = true)))));



CREATE POLICY "Admins can manage all contracts" ON "public"."external_contracts" USING ((EXISTS ( SELECT 1
   FROM ("public"."admin_wallets" "aw"
     JOIN "public"."users" "u" ON (("u"."wallet_address" = "aw"."wallet_address")))
  WHERE (("u"."wallet_address" IS NOT NULL) AND ((("aw"."privileges" ->> 'platform_admin'::"text"))::boolean = true)))));



CREATE POLICY "Admins can manage all withdrawal requests" ON "public"."commission_withdrawals" USING ((EXISTS ( SELECT 1
   FROM "public"."admin_wallets"
  WHERE (("admin_wallets"."wallet_address" IS NOT NULL) AND ((("admin_wallets"."privileges" ->> 'platform_admin'::"text"))::boolean = true)))));



CREATE POLICY "Admins can send messages" ON "public"."support_messages" FOR INSERT WITH CHECK (("sender_wallet" IN ( SELECT "admin_wallets"."wallet_address"
   FROM "public"."admin_wallets"
  WHERE ((("admin_wallets"."privileges" ->> 'platform_admin'::"text"))::boolean = true))));



CREATE POLICY "Admins can update all tickets" ON "public"."support_tickets" FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM "public"."admin_wallets"
  WHERE (("admin_wallets"."wallet_address" = "current_setting"('request.jwt.claim.wallet_address'::"text", true)) AND ((("admin_wallets"."privileges" ->> 'platform_admin'::"text"))::boolean = true)))));



CREATE POLICY "Admins can update bootcamp signups" ON "public"."bootcamp_signups" FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM "public"."admin_wallets"
  WHERE (("admin_wallets"."wallet_address" = "current_setting"('request.jwt.claim.wallet_address'::"text", true)) AND ((("admin_wallets"."privileges" ->> 'platform_admin'::"text"))::boolean = true)))));



CREATE POLICY "Admins can update claims" ON "public"."reward_claims" FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM "public"."admin_wallets"
  WHERE (("admin_wallets"."wallet_address" IS NOT NULL) AND ((("admin_wallets"."privileges" ->> 'platform_admin'::"text"))::boolean = true)))));



CREATE POLICY "Admins can update verification requests" ON "public"."collection_verification_requests" FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM "public"."admin_wallets"
  WHERE (("admin_wallets"."wallet_address" = "current_setting"('request.jwt.claim.wallet_address'::"text", true)) AND ((("admin_wallets"."privileges" ->> 'platform_admin'::"text"))::boolean = true)))));



CREATE POLICY "Admins can view all attendance" ON "public"."bootcamp_attendance" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."admin_wallets"
  WHERE (("admin_wallets"."wallet_address" IS NOT NULL) AND ((("admin_wallets"."privileges" ->> 'platform_admin'::"text"))::boolean = true)))));



CREATE POLICY "Admins can view all bootcamp signups" ON "public"."bootcamp_signups" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."admin_wallets"
  WHERE (("admin_wallets"."wallet_address" = "current_setting"('request.jwt.claim.wallet_address'::"text", true)) AND ((("admin_wallets"."privileges" ->> 'platform_admin'::"text"))::boolean = true)))));



CREATE POLICY "Admins can view all claims" ON "public"."reward_claims" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."admin_wallets"
  WHERE (("admin_wallets"."wallet_address" IS NOT NULL) AND ((("admin_wallets"."privileges" ->> 'platform_admin'::"text"))::boolean = true)))));



CREATE POLICY "Admins can view all messages" ON "public"."support_messages" FOR SELECT USING (((EXISTS ( SELECT 1
   FROM "public"."admin_wallets"
  WHERE (("admin_wallets"."wallet_address" = "support_messages"."sender_wallet") AND ((("admin_wallets"."privileges" ->> 'platform_admin'::"text"))::boolean = true)))) OR ("ticket_id" IN ( SELECT "support_tickets"."id"
   FROM "public"."support_tickets"
  WHERE ("support_tickets"."user_wallet" = "support_messages"."sender_wallet")))));



CREATE POLICY "Admins can view all tickets" ON "public"."support_tickets" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."admin_wallets"
  WHERE (("admin_wallets"."wallet_address" = "current_setting"('request.jwt.claim.wallet_address'::"text", true)) AND ((("admin_wallets"."privileges" ->> 'platform_admin'::"text"))::boolean = true)))));



CREATE POLICY "Admins can view all verification requests" ON "public"."collection_verification_requests" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."admin_wallets"
  WHERE (("admin_wallets"."wallet_address" = "current_setting"('request.jwt.claim.wallet_address'::"text", true)) AND ((("admin_wallets"."privileges" ->> 'platform_admin'::"text"))::boolean = true)))));



CREATE POLICY "Allow SELECT on admin_wallets" ON "public"."admin_wallets" FOR SELECT USING (true);



CREATE POLICY "Allow creating chat messages" ON "public"."chat_messages" FOR INSERT WITH CHECK ((("sender_wallet" IS NOT NULL) AND ("length"("sender_wallet") = 42) AND ("sender_wallet" ~~ '0x%'::"text")));



CREATE POLICY "Allow deletes on admin_wallets" ON "public"."admin_wallets" FOR DELETE USING (true);



CREATE POLICY "Allow modifications on admin_wallets" ON "public"."admin_wallets" FOR INSERT WITH CHECK (true);



CREATE POLICY "Allow reading all chat messages" ON "public"."chat_messages" FOR SELECT USING (true);



CREATE POLICY "Allow updates on admin_wallets" ON "public"."admin_wallets" FOR UPDATE USING (true) WITH CHECK (true);



CREATE POLICY "Anyone can read about us content" ON "public"."about_us_content" FOR SELECT USING (true);



CREATE POLICY "Anyone can record NFT views" ON "public"."nft_views" FOR INSERT WITH CHECK (true);



CREATE POLICY "Anyone can record collection views" ON "public"."collection_views" FOR INSERT WITH CHECK (true);



CREATE POLICY "Anyone can view live collections" ON "public"."collections" FOR SELECT USING ((("is_live_minting" = true) AND ("mint_start_date" <= "now"()) AND ("mint_end_date" >= "now"())));



CREATE POLICY "Collection views are viewable by everyone" ON "public"."collection_views" FOR SELECT USING (true);



CREATE POLICY "Collections are viewable by everyone" ON "public"."collections" FOR SELECT USING (true);



CREATE POLICY "Contract owners can add to whitelist" ON "public"."contract_whitelist" FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM ("public"."user_contracts" "uc"
     JOIN "public"."users" "u" ON (("uc"."user_id" = "u"."id")))
  WHERE (("uc"."contract_address" = "contract_whitelist"."contract_address") AND ("u"."wallet_address" = "contract_whitelist"."added_by_wallet")))));



CREATE POLICY "Contract owners can delete from whitelist" ON "public"."contract_whitelist" FOR DELETE USING ((EXISTS ( SELECT 1
   FROM ("public"."user_contracts" "uc"
     JOIN "public"."users" "u" ON (("uc"."user_id" = "u"."id")))
  WHERE (("uc"."contract_address" = "contract_whitelist"."contract_address") AND ("u"."wallet_address" = "current_setting"('request.jwt.claim.wallet_address'::"text", true))))));



CREATE POLICY "Everyone can view floor prices" ON "public"."collection_floor_price_cache" FOR SELECT USING (true);



CREATE POLICY "Limited follow access for functions" ON "public"."user_follows" FOR SELECT USING (true);



CREATE POLICY "Marketplace bids are viewable by everyone" ON "public"."marketplace_bids" FOR SELECT USING (true);



CREATE POLICY "Marketplace items are viewable by everyone" ON "public"."marketplace_items" FOR SELECT USING (true);



CREATE POLICY "NFT likes are viewable by everyone" ON "public"."nft_likes" FOR SELECT USING (true);



CREATE POLICY "NFT metadata is viewable by everyone" ON "public"."nft_metadata" FOR SELECT USING (true);



CREATE POLICY "NFT views are viewable by everyone" ON "public"."nft_views" FOR SELECT USING (true);



CREATE POLICY "NFTs are viewable by everyone" ON "public"."nfts" FOR SELECT USING (true);



CREATE POLICY "Only platform admins can modify about us content" ON "public"."about_us_content" USING ("public"."is_platform_admin"(( SELECT "users"."wallet_address"
   FROM "public"."users"
  WHERE ("users"."id" = "auth"."uid"()))));



CREATE POLICY "Platform fees are viewable by everyone" ON "public"."platform_fees" FOR SELECT USING (true);



CREATE POLICY "Public can send chat messages" ON "public"."chat_messages" FOR INSERT WITH CHECK ((("sender_wallet" IS NOT NULL) AND ("length"("sender_wallet") = 42)));



CREATE POLICY "Public can view all chat messages" ON "public"."chat_messages" FOR SELECT USING (true);



CREATE POLICY "Public contracts are viewable by everyone" ON "public"."public_contracts" FOR SELECT USING (true);



CREATE POLICY "Public profiles with privacy controls" ON "public"."users" FOR SELECT USING (((("privacy_settings" ->> 'profile_visibility'::"text") = 'public'::"text") OR ("id" = "auth"."uid"())));



CREATE POLICY "Published classes are viewable by everyone" ON "public"."bootcamp_classes" FOR SELECT USING (("is_published" = true));



CREATE POLICY "Sync status is viewable by everyone" ON "public"."nft_sync_status" FOR SELECT USING (true);



CREATE POLICY "System can insert metadata" ON "public"."nft_metadata" FOR INSERT WITH CHECK (true);



CREATE POLICY "System can insert platform fees" ON "public"."platform_fees" FOR INSERT WITH CHECK (true);



CREATE POLICY "System can manage commissions" ON "public"."user_commissions" USING (true);



CREATE POLICY "System can manage floor prices" ON "public"."collection_floor_price_cache" USING (true);



CREATE POLICY "System can manage public contracts" ON "public"."public_contracts" USING (true);



CREATE POLICY "System can manage staking rewards" ON "public"."nft_staking_rewards" USING (true);



CREATE POLICY "System can manage sync status" ON "public"."nft_sync_status" USING (true);



CREATE POLICY "System can update metadata" ON "public"."nft_metadata" FOR UPDATE USING (true);



CREATE POLICY "Upcoming projects are viewable by everyone" ON "public"."upcoming_projects" FOR SELECT USING (true);



CREATE POLICY "User contracts are viewable by everyone" ON "public"."user_contracts" FOR SELECT USING (true);



CREATE POLICY "Users can add their own contracts" ON "public"."external_contracts" FOR INSERT WITH CHECK (("user_id" IN ( SELECT "users"."id"
   FROM "public"."users"
  WHERE ("users"."wallet_address" IS NOT NULL))));



CREATE POLICY "Users can create bootcamp signup" ON "public"."bootcamp_signups" FOR INSERT WITH CHECK (("wallet_address" IS NOT NULL));



CREATE POLICY "Users can create claims" ON "public"."reward_claims" FOR INSERT WITH CHECK (("user_wallet" IS NOT NULL));



CREATE POLICY "Users can create follows" ON "public"."collection_follows" FOR INSERT WITH CHECK (("user_wallet" IS NOT NULL));



CREATE POLICY "Users can create marketplace listings for their NFTs" ON "public"."marketplace_items" FOR INSERT WITH CHECK (("seller_wallet_address" IS NOT NULL));



CREATE POLICY "Users can create their own activity records" ON "public"."activities" FOR INSERT WITH CHECK (("user_id" IN ( SELECT "users"."id"
   FROM "public"."users"
  WHERE ("users"."wallet_address" IS NOT NULL))));



CREATE POLICY "Users can create their own contracts" ON "public"."user_contracts" FOR INSERT WITH CHECK (("user_id" IN ( SELECT "users"."id"
   FROM "public"."users"
  WHERE ("users"."wallet_address" IS NOT NULL))));



CREATE POLICY "Users can create tickets" ON "public"."support_tickets" FOR INSERT WITH CHECK (("user_wallet" IS NOT NULL));



CREATE POLICY "Users can create verification requests" ON "public"."collection_verification_requests" FOR INSERT WITH CHECK (("owner_wallet" IS NOT NULL));



CREATE POLICY "Users can create withdrawal requests" ON "public"."commission_withdrawals" FOR INSERT WITH CHECK (("user_wallet" IS NOT NULL));



CREATE POLICY "Users can delete their follows" ON "public"."collection_follows" FOR DELETE USING (("user_wallet" IS NOT NULL));



CREATE POLICY "Users can delete their own contracts" ON "public"."external_contracts" FOR DELETE USING (("user_id" IN ( SELECT "users"."id"
   FROM "public"."users"
  WHERE ("users"."wallet_address" IS NOT NULL))));



CREATE POLICY "Users can follow others" ON "public"."user_follows" FOR INSERT WITH CHECK (("follower_id" IN ( SELECT "users"."id"
   FROM "public"."users"
  WHERE ("users"."wallet_address" IS NOT NULL))));



CREATE POLICY "Users can insert own profile" ON "public"."users" FOR INSERT WITH CHECK ((("wallet_address" IS NOT NULL) AND ("length"("wallet_address") = 42) AND ("wallet_address" ~~ '0x%'::"text")));



CREATE POLICY "Users can insert their own profile" ON "public"."users" FOR INSERT WITH CHECK ((("wallet_address" IS NOT NULL) AND ("length"("wallet_address") = 42) AND ("wallet_address" ~~ '0x%'::"text")));



CREATE POLICY "Users can like NFTs" ON "public"."nft_likes" FOR INSERT WITH CHECK (("user_id" IN ( SELECT "users"."id"
   FROM "public"."users"
  WHERE ("users"."wallet_address" IS NOT NULL))));



CREATE POLICY "Users can modify their XP" ON "public"."user_xp_totals" FOR UPDATE USING (("user_address" IS NOT NULL));



CREATE POLICY "Users can modify their progress" ON "public"."user_bootcamp_progress" FOR UPDATE USING (("user_address" IS NOT NULL));



CREATE POLICY "Users can place bids" ON "public"."marketplace_bids" FOR INSERT WITH CHECK (("bidder_wallet_address" IS NOT NULL));



CREATE POLICY "Users can record attendance" ON "public"."bootcamp_attendance" FOR INSERT WITH CHECK (("user_address" IS NOT NULL));



CREATE POLICY "Users can send messages to their tickets" ON "public"."support_messages" FOR INSERT WITH CHECK ((("sender_wallet" IS NOT NULL) AND ("ticket_id" IN ( SELECT "support_tickets"."id"
   FROM "public"."support_tickets"
  WHERE ("support_tickets"."user_wallet" = "support_messages"."sender_wallet")))));



CREATE POLICY "Users can unfollow others" ON "public"."user_follows" FOR DELETE USING (("follower_id" IN ( SELECT "users"."id"
   FROM "public"."users"
  WHERE ("users"."wallet_address" IS NOT NULL))));



CREATE POLICY "Users can unlike NFTs" ON "public"."nft_likes" FOR DELETE USING (("user_id" IN ( SELECT "users"."id"
   FROM "public"."users"
  WHERE ("users"."wallet_address" IS NOT NULL))));



CREATE POLICY "Users can update own bootcamp signup by wallet" ON "public"."bootcamp_signups" FOR UPDATE USING (("wallet_address" IS NOT NULL));



CREATE POLICY "Users can update own profile" ON "public"."users" FOR UPDATE USING (("wallet_address" IS NOT NULL));



CREATE POLICY "Users can update their own NFTs" ON "public"."nfts" FOR UPDATE USING ((("creator_id" IN ( SELECT "users"."id"
   FROM "public"."users")) OR ("owner_id" IN ( SELECT "users"."id"
   FROM "public"."users"))));



CREATE POLICY "Users can update their own XP" ON "public"."user_xp_totals" FOR INSERT WITH CHECK (("user_address" IS NOT NULL));



CREATE POLICY "Users can update their own collections" ON "public"."collections" FOR UPDATE USING (("creator_id" IN ( SELECT "users"."id"
   FROM "public"."users")));



CREATE POLICY "Users can update their own commissions" ON "public"."user_commissions" FOR UPDATE USING (("user_wallet" IS NOT NULL));



CREATE POLICY "Users can update their own contracts" ON "public"."external_contracts" FOR UPDATE USING (("user_id" IN ( SELECT "users"."id"
   FROM "public"."users"
  WHERE ("users"."wallet_address" IS NOT NULL))));



CREATE POLICY "Users can update their own contracts" ON "public"."user_contracts" FOR UPDATE USING (("user_id" IN ( SELECT "users"."id"
   FROM "public"."users"
  WHERE ("users"."wallet_address" IS NOT NULL))));



CREATE POLICY "Users can update their own marketplace listings" ON "public"."marketplace_items" FOR UPDATE USING (("seller_wallet_address" = "current_setting"('request.jwt.claim.wallet_address'::"text", true)));



CREATE POLICY "Users can update their own profile" ON "public"."users" FOR UPDATE USING (("wallet_address" IS NOT NULL));



CREATE POLICY "Users can update their own progress" ON "public"."user_bootcamp_progress" FOR INSERT WITH CHECK (("user_address" IS NOT NULL));



CREATE POLICY "Users can update their own tickets" ON "public"."support_tickets" FOR UPDATE USING (("user_wallet" IS NOT NULL));



CREATE POLICY "Users can view all external contracts" ON "public"."external_contracts" FOR SELECT USING (true);



CREATE POLICY "Users can view follows" ON "public"."collection_follows" FOR SELECT USING (true);



CREATE POLICY "Users can view messages in their tickets" ON "public"."support_messages" FOR SELECT USING (("ticket_id" IN ( SELECT "support_tickets"."id"
   FROM "public"."support_tickets"
  WHERE ("support_tickets"."user_wallet" = "support_messages"."sender_wallet"))));



CREATE POLICY "Users can view own bootcamp signup by wallet" ON "public"."bootcamp_signups" FOR SELECT USING (("wallet_address" IS NOT NULL));



CREATE POLICY "Users can view their own XP" ON "public"."user_xp_totals" FOR SELECT USING (("user_address" IS NOT NULL));



CREATE POLICY "Users can view their own attendance" ON "public"."bootcamp_attendance" FOR SELECT USING (("user_address" IS NOT NULL));



CREATE POLICY "Users can view their own claims" ON "public"."reward_claims" FOR SELECT USING (("user_wallet" IS NOT NULL));



CREATE POLICY "Users can view their own commissions" ON "public"."user_commissions" FOR SELECT USING (("user_wallet" IS NOT NULL));



CREATE POLICY "Users can view their own progress" ON "public"."user_bootcamp_progress" FOR SELECT USING (("user_address" IS NOT NULL));



CREATE POLICY "Users can view their own staking rewards" ON "public"."nft_staking_rewards" FOR SELECT USING (("staker_wallet" IS NOT NULL));



CREATE POLICY "Users can view their own tickets" ON "public"."support_tickets" FOR SELECT USING (("user_wallet" IS NOT NULL));



CREATE POLICY "Users can view their own verification requests" ON "public"."collection_verification_requests" FOR SELECT USING (("owner_wallet" IS NOT NULL));



CREATE POLICY "Users can view their own withdrawal requests" ON "public"."commission_withdrawals" FOR SELECT USING (("user_wallet" IS NOT NULL));



CREATE POLICY "Verified creators can create NFTs" ON "public"."nfts" FOR INSERT WITH CHECK (("creator_id" IN ( SELECT "users"."id"
   FROM "public"."users"
  WHERE ("users"."is_verified_creator" = true))));



CREATE POLICY "Verified creators can create collections" ON "public"."collections" FOR INSERT WITH CHECK (("creator_id" IN ( SELECT "users"."id"
   FROM "public"."users"
  WHERE ("users"."is_verified_creator" = true))));



CREATE POLICY "Whitelist is viewable by everyone" ON "public"."contract_whitelist" FOR SELECT USING (true);



ALTER TABLE "public"."about_us_content" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."activities" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."admin_wallets" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."bootcamp_attendance" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."bootcamp_classes" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."bootcamp_signups" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."chat_messages" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."collection_floor_price_cache" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."collection_follows" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."collection_verification_requests" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."collection_views" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."collections" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."commission_withdrawals" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."contract_whitelist" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."external_contracts" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."marketplace_bids" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."marketplace_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."nft_likes" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."nft_metadata" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."nft_staking_rewards" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."nft_sync_status" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."nft_views" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."nfts" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."platform_fees" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."public_contracts" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."reward_claims" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."support_messages" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."support_tickets" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."upcoming_projects" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."user_bootcamp_progress" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."user_commissions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."user_contracts" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."user_follows" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."user_xp_totals" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."users" ENABLE ROW LEVEL SECURITY;


GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";



GRANT ALL ON FUNCTION "public"."cache_floor_prices"() TO "anon";
GRANT ALL ON FUNCTION "public"."cache_floor_prices"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."cache_floor_prices"() TO "service_role";



GRANT ALL ON FUNCTION "public"."calculate_staking_rewards"("p_staker_wallet" "text", "p_collection_address" "text", "p_token_id" bigint) TO "anon";
GRANT ALL ON FUNCTION "public"."calculate_staking_rewards"("p_staker_wallet" "text", "p_collection_address" "text", "p_token_id" bigint) TO "authenticated";
GRANT ALL ON FUNCTION "public"."calculate_staking_rewards"("p_staker_wallet" "text", "p_collection_address" "text", "p_token_id" bigint) TO "service_role";



GRANT ALL ON FUNCTION "public"."can_view_user_profile"("viewer_wallet" "text", "target_user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."can_view_user_profile"("viewer_wallet" "text", "target_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."can_view_user_profile"("viewer_wallet" "text", "target_user_id" "uuid") TO "service_role";



GRANT ALL ON TABLE "public"."users" TO "anon";
GRANT ALL ON TABLE "public"."users" TO "authenticated";
GRANT ALL ON TABLE "public"."users" TO "service_role";



GRANT ALL ON FUNCTION "public"."check_profile_completion"("user_row" "public"."users") TO "anon";
GRANT ALL ON FUNCTION "public"."check_profile_completion"("user_row" "public"."users") TO "authenticated";
GRANT ALL ON FUNCTION "public"."check_profile_completion"("user_row" "public"."users") TO "service_role";



GRANT ALL ON FUNCTION "public"."check_verification_requirements"() TO "anon";
GRANT ALL ON FUNCTION "public"."check_verification_requirements"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."check_verification_requirements"() TO "service_role";



GRANT ALL ON FUNCTION "public"."complete_reward_claim"("p_claim_id" "uuid", "p_transaction_hash" "text", "p_admin_wallet" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."complete_reward_claim"("p_claim_id" "uuid", "p_transaction_hash" "text", "p_admin_wallet" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."complete_reward_claim"("p_claim_id" "uuid", "p_transaction_hash" "text", "p_admin_wallet" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."contract_has_metadata"("contract_addr" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."contract_has_metadata"("contract_addr" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."contract_has_metadata"("contract_addr" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."ensure_lowercase_wallet_address"() TO "anon";
GRANT ALL ON FUNCTION "public"."ensure_lowercase_wallet_address"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."ensure_lowercase_wallet_address"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_active_marketplace_items"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_active_marketplace_items"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_active_marketplace_items"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_bootcamp_signups"("p_limit" integer, "p_offset" integer, "p_verified_only" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."get_bootcamp_signups"("p_limit" integer, "p_offset" integer, "p_verified_only" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_bootcamp_signups"("p_limit" integer, "p_offset" integer, "p_verified_only" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."get_collection_price_changes"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_collection_price_changes"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_collection_price_changes"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_collection_statistics"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_collection_statistics"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_collection_statistics"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_collection_stats"("collection_addr" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_collection_stats"("collection_addr" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_collection_stats"("collection_addr" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_followed_creators_content"("user_wallet" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_followed_creators_content"("user_wallet" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_followed_creators_content"("user_wallet" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_global_activities"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_global_activities"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_global_activities"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_marketplace_items_with_nft_details"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_marketplace_items_with_nft_details"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_marketplace_items_with_nft_details"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_nft_stats"("p_collection_address" "text", "p_token_id" bigint) TO "anon";
GRANT ALL ON FUNCTION "public"."get_nft_stats"("p_collection_address" "text", "p_token_id" bigint) TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_nft_stats"("p_collection_address" "text", "p_token_id" bigint) TO "service_role";



GRANT ALL ON FUNCTION "public"."get_public_live_contracts"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_public_live_contracts"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_public_live_contracts"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_safe_user_profile"("target_user_id" "uuid", "viewer_wallet" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_safe_user_profile"("target_user_id" "uuid", "viewer_wallet" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_safe_user_profile"("target_user_id" "uuid", "viewer_wallet" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_safe_user_profile_by_wallet"("target_wallet" "text", "viewer_wallet" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_safe_user_profile_by_wallet"("target_wallet" "text", "viewer_wallet" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_safe_user_profile_by_wallet"("target_wallet" "text", "viewer_wallet" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_ticket_messages"("p_ticket_id" "uuid", "p_requester_wallet" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_ticket_messages"("p_ticket_id" "uuid", "p_requester_wallet" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_ticket_messages"("p_ticket_id" "uuid", "p_requester_wallet" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_top_nfts_by_metric"("metric_type" "text", "limit_count" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."get_top_nfts_by_metric"("metric_type" "text", "limit_count" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_top_nfts_by_metric"("metric_type" "text", "limit_count" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."get_total_platform_fees"("start_date" timestamp with time zone, "end_date" timestamp with time zone) TO "anon";
GRANT ALL ON FUNCTION "public"."get_total_platform_fees"("start_date" timestamp with time zone, "end_date" timestamp with time zone) TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_total_platform_fees"("start_date" timestamp with time zone, "end_date" timestamp with time zone) TO "service_role";



GRANT ALL ON FUNCTION "public"."get_user_active_ticket"("p_user_wallet" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_user_active_ticket"("p_user_wallet" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_user_active_ticket"("p_user_wallet" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_user_activities_with_privacy"("target_wallet" "text", "viewer_wallet" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_user_activities_with_privacy"("target_wallet" "text", "viewer_wallet" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_user_activities_with_privacy"("target_wallet" "text", "viewer_wallet" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_user_commission_summary"("p_user_wallet" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_user_commission_summary"("p_user_wallet" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_user_commission_summary"("p_user_wallet" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_user_contracts_with_stats"("user_wallet" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_user_contracts_with_stats"("user_wallet" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_user_contracts_with_stats"("user_wallet" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_user_followers"("user_wallet" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_user_followers"("user_wallet" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_user_followers"("user_wallet" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_user_following"("user_wallet" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_user_following"("user_wallet" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_user_following"("user_wallet" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_user_id_from_wallet"("wallet_addr" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_user_id_from_wallet"("wallet_addr" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_user_id_from_wallet"("wallet_addr" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_user_marketplace_stats"("user_wallet" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_user_marketplace_stats"("user_wallet" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_user_marketplace_stats"("user_wallet" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_user_nfts_with_privacy"("target_wallet" "text", "viewer_wallet" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_user_nfts_with_privacy"("target_wallet" "text", "viewer_wallet" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_user_nfts_with_privacy"("target_wallet" "text", "viewer_wallet" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_user_profile_with_privacy"("target_wallet" "text", "viewer_wallet" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_user_profile_with_privacy"("target_wallet" "text", "viewer_wallet" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_user_profile_with_privacy"("target_wallet" "text", "viewer_wallet" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_user_stats"("user_wallet" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_user_stats"("user_wallet" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_user_stats"("user_wallet" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_user_tracking_analytics"("p_limit" integer, "p_offset" integer, "p_search" "text", "p_sort_by" "text", "p_sort_order" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_user_tracking_analytics"("p_limit" integer, "p_offset" integer, "p_search" "text", "p_sort_by" "text", "p_sort_order" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_user_tracking_analytics"("p_limit" integer, "p_offset" integer, "p_search" "text", "p_sort_by" "text", "p_sort_order" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_verified_creators"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_verified_creators"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_verified_creators"() TO "service_role";



GRANT ALL ON FUNCTION "public"."increment_nfts_bought"("wallet_addr" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."increment_nfts_bought"("wallet_addr" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."increment_nfts_bought"("wallet_addr" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."increment_nfts_sold"("wallet_addr" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."increment_nfts_sold"("wallet_addr" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."increment_nfts_sold"("wallet_addr" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."increment_user_collections"("user_wallet" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."increment_user_collections"("user_wallet" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."increment_user_collections"("user_wallet" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."increment_user_nft_transactions"("user_wallet" "text", "transaction_type" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."increment_user_nft_transactions"("user_wallet" "text", "transaction_type" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."increment_user_nft_transactions"("user_wallet" "text", "transaction_type" "text") TO "service_role";



GRANT ALL ON TABLE "public"."collections" TO "anon";
GRANT ALL ON TABLE "public"."collections" TO "authenticated";
GRANT ALL ON TABLE "public"."collections" TO "service_role";



GRANT ALL ON FUNCTION "public"."is_collection_live"("collection_row" "public"."collections") TO "anon";
GRANT ALL ON FUNCTION "public"."is_collection_live"("collection_row" "public"."collections") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_collection_live"("collection_row" "public"."collections") TO "service_role";



GRANT ALL ON FUNCTION "public"."is_platform_admin"("check_wallet" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."is_platform_admin"("check_wallet" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_platform_admin"("check_wallet" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."is_wallet_whitelisted"("contract_addr" "text", "wallet_addr" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."is_wallet_whitelisted"("contract_addr" "text", "wallet_addr" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_wallet_whitelisted"("contract_addr" "text", "wallet_addr" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."log_marketplace_delist"() TO "anon";
GRANT ALL ON FUNCTION "public"."log_marketplace_delist"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."log_marketplace_delist"() TO "service_role";



GRANT ALL ON FUNCTION "public"."log_marketplace_listing"() TO "anon";
GRANT ALL ON FUNCTION "public"."log_marketplace_listing"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."log_marketplace_listing"() TO "service_role";



GRANT ALL ON FUNCTION "public"."log_marketplace_sale"() TO "anon";
GRANT ALL ON FUNCTION "public"."log_marketplace_sale"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."log_marketplace_sale"() TO "service_role";



GRANT ALL ON FUNCTION "public"."log_user_activity"("p_user_wallet" "text", "p_activity_type" "text", "p_collection_address" "text", "p_token_id" "text", "p_price" numeric, "p_transaction_hash" "text", "p_from_address" "text", "p_to_address" "text", "p_nft_name" "text", "p_nft_image_url" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."log_user_activity"("p_user_wallet" "text", "p_activity_type" "text", "p_collection_address" "text", "p_token_id" "text", "p_price" numeric, "p_transaction_hash" "text", "p_from_address" "text", "p_to_address" "text", "p_nft_name" "text", "p_nft_image_url" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."log_user_activity"("p_user_wallet" "text", "p_activity_type" "text", "p_collection_address" "text", "p_token_id" "text", "p_price" numeric, "p_transaction_hash" "text", "p_from_address" "text", "p_to_address" "text", "p_nft_name" "text", "p_nft_image_url" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."recalculate_all_user_stats"() TO "anon";
GRANT ALL ON FUNCTION "public"."recalculate_all_user_stats"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."recalculate_all_user_stats"() TO "service_role";



GRANT ALL ON FUNCTION "public"."recalculate_user_stats"("user_wallet" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."recalculate_user_stats"("user_wallet" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."recalculate_user_stats"("user_wallet" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."refresh_user_tracking_analytics"() TO "anon";
GRANT ALL ON FUNCTION "public"."refresh_user_tracking_analytics"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."refresh_user_tracking_analytics"() TO "service_role";



GRANT ALL ON FUNCTION "public"."reset_nft_commission"() TO "anon";
GRANT ALL ON FUNCTION "public"."reset_nft_commission"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."reset_nft_commission"() TO "service_role";



GRANT ALL ON FUNCTION "public"."schedule_user_tracking_refresh"() TO "anon";
GRANT ALL ON FUNCTION "public"."schedule_user_tracking_refresh"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."schedule_user_tracking_refresh"() TO "service_role";



GRANT ALL ON FUNCTION "public"."snapshot_floor_prices"() TO "anon";
GRANT ALL ON FUNCTION "public"."snapshot_floor_prices"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."snapshot_floor_prices"() TO "service_role";



GRANT ALL ON FUNCTION "public"."sync_marketplace_items"() TO "anon";
GRANT ALL ON FUNCTION "public"."sync_marketplace_items"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."sync_marketplace_items"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_bootcamp_signups_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_bootcamp_signups_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_bootcamp_signups_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_creator_verification"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_creator_verification"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_creator_verification"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_floor_price_on_listing"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_floor_price_on_listing"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_floor_price_on_listing"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_nft_commission"("p_collection_address" "text", "p_token_id" bigint, "p_owner_wallet" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."update_nft_commission"("p_collection_address" "text", "p_token_id" bigint, "p_owner_wallet" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_nft_commission"("p_collection_address" "text", "p_token_id" bigint, "p_owner_wallet" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."update_public_contracts_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_public_contracts_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_public_contracts_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_ticket_last_message"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_ticket_last_message"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_ticket_last_message"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_user_xp_totals"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_user_xp_totals"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_user_xp_totals"() TO "service_role";



GRANT ALL ON FUNCTION "public"."users_are_connected"("user1_wallet" "text", "user2_wallet" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."users_are_connected"("user1_wallet" "text", "user2_wallet" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."users_are_connected"("user1_wallet" "text", "user2_wallet" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."validate_activity_collection_address"() TO "anon";
GRANT ALL ON FUNCTION "public"."validate_activity_collection_address"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."validate_activity_collection_address"() TO "service_role";



GRANT ALL ON FUNCTION "public"."verify_collection_ownership"("p_wallet_address" "text", "p_collection_address" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."verify_collection_ownership"("p_wallet_address" "text", "p_collection_address" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."verify_collection_ownership"("p_wallet_address" "text", "p_collection_address" "text") TO "service_role";



GRANT ALL ON TABLE "public"."about_us_content" TO "anon";
GRANT ALL ON TABLE "public"."about_us_content" TO "authenticated";
GRANT ALL ON TABLE "public"."about_us_content" TO "service_role";



GRANT ALL ON TABLE "public"."activities" TO "anon";
GRANT ALL ON TABLE "public"."activities" TO "authenticated";
GRANT ALL ON TABLE "public"."activities" TO "service_role";



GRANT ALL ON TABLE "public"."admin_wallets" TO "anon";
GRANT ALL ON TABLE "public"."admin_wallets" TO "authenticated";
GRANT ALL ON TABLE "public"."admin_wallets" TO "service_role";



GRANT ALL ON TABLE "public"."bootcamp_attendance" TO "anon";
GRANT ALL ON TABLE "public"."bootcamp_attendance" TO "authenticated";
GRANT ALL ON TABLE "public"."bootcamp_attendance" TO "service_role";



GRANT ALL ON TABLE "public"."bootcamp_classes" TO "anon";
GRANT ALL ON TABLE "public"."bootcamp_classes" TO "authenticated";
GRANT ALL ON TABLE "public"."bootcamp_classes" TO "service_role";



GRANT ALL ON TABLE "public"."bootcamp_signups" TO "anon";
GRANT ALL ON TABLE "public"."bootcamp_signups" TO "authenticated";
GRANT ALL ON TABLE "public"."bootcamp_signups" TO "service_role";



GRANT ALL ON TABLE "public"."chat_messages" TO "anon";
GRANT ALL ON TABLE "public"."chat_messages" TO "authenticated";
GRANT ALL ON TABLE "public"."chat_messages" TO "service_role";



GRANT ALL ON TABLE "public"."collection_floor_price_cache" TO "anon";
GRANT ALL ON TABLE "public"."collection_floor_price_cache" TO "authenticated";
GRANT ALL ON TABLE "public"."collection_floor_price_cache" TO "service_role";



GRANT ALL ON TABLE "public"."collection_follows" TO "anon";
GRANT ALL ON TABLE "public"."collection_follows" TO "authenticated";
GRANT ALL ON TABLE "public"."collection_follows" TO "service_role";



GRANT ALL ON TABLE "public"."collection_verification_requests" TO "anon";
GRANT ALL ON TABLE "public"."collection_verification_requests" TO "authenticated";
GRANT ALL ON TABLE "public"."collection_verification_requests" TO "service_role";



GRANT ALL ON TABLE "public"."collection_views" TO "anon";
GRANT ALL ON TABLE "public"."collection_views" TO "authenticated";
GRANT ALL ON TABLE "public"."collection_views" TO "service_role";



GRANT ALL ON TABLE "public"."commission_withdrawals" TO "anon";
GRANT ALL ON TABLE "public"."commission_withdrawals" TO "authenticated";
GRANT ALL ON TABLE "public"."commission_withdrawals" TO "service_role";



GRANT ALL ON TABLE "public"."contract_whitelist" TO "anon";
GRANT ALL ON TABLE "public"."contract_whitelist" TO "authenticated";
GRANT ALL ON TABLE "public"."contract_whitelist" TO "service_role";



GRANT ALL ON TABLE "public"."external_contracts" TO "anon";
GRANT ALL ON TABLE "public"."external_contracts" TO "authenticated";
GRANT ALL ON TABLE "public"."external_contracts" TO "service_role";



GRANT ALL ON TABLE "public"."marketplace_bids" TO "anon";
GRANT ALL ON TABLE "public"."marketplace_bids" TO "authenticated";
GRANT ALL ON TABLE "public"."marketplace_bids" TO "service_role";



GRANT ALL ON TABLE "public"."marketplace_items" TO "anon";
GRANT ALL ON TABLE "public"."marketplace_items" TO "authenticated";
GRANT ALL ON TABLE "public"."marketplace_items" TO "service_role";



GRANT ALL ON TABLE "public"."nft_likes" TO "anon";
GRANT ALL ON TABLE "public"."nft_likes" TO "authenticated";
GRANT ALL ON TABLE "public"."nft_likes" TO "service_role";



GRANT ALL ON TABLE "public"."nft_metadata" TO "anon";
GRANT ALL ON TABLE "public"."nft_metadata" TO "authenticated";
GRANT ALL ON TABLE "public"."nft_metadata" TO "service_role";



GRANT ALL ON TABLE "public"."nft_staking_rewards" TO "anon";
GRANT ALL ON TABLE "public"."nft_staking_rewards" TO "authenticated";
GRANT ALL ON TABLE "public"."nft_staking_rewards" TO "service_role";



GRANT ALL ON TABLE "public"."nft_sync_status" TO "anon";
GRANT ALL ON TABLE "public"."nft_sync_status" TO "authenticated";
GRANT ALL ON TABLE "public"."nft_sync_status" TO "service_role";



GRANT ALL ON TABLE "public"."nft_views" TO "anon";
GRANT ALL ON TABLE "public"."nft_views" TO "authenticated";
GRANT ALL ON TABLE "public"."nft_views" TO "service_role";



GRANT ALL ON TABLE "public"."nfts" TO "anon";
GRANT ALL ON TABLE "public"."nfts" TO "authenticated";
GRANT ALL ON TABLE "public"."nfts" TO "service_role";



GRANT ALL ON TABLE "public"."platform_fees" TO "anon";
GRANT ALL ON TABLE "public"."platform_fees" TO "authenticated";
GRANT ALL ON TABLE "public"."platform_fees" TO "service_role";



GRANT ALL ON TABLE "public"."public_contracts" TO "anon";
GRANT ALL ON TABLE "public"."public_contracts" TO "authenticated";
GRANT ALL ON TABLE "public"."public_contracts" TO "service_role";



GRANT ALL ON TABLE "public"."reward_claims" TO "anon";
GRANT ALL ON TABLE "public"."reward_claims" TO "authenticated";
GRANT ALL ON TABLE "public"."reward_claims" TO "service_role";



GRANT ALL ON TABLE "public"."support_messages" TO "anon";
GRANT ALL ON TABLE "public"."support_messages" TO "authenticated";
GRANT ALL ON TABLE "public"."support_messages" TO "service_role";



GRANT ALL ON TABLE "public"."support_tickets" TO "anon";
GRANT ALL ON TABLE "public"."support_tickets" TO "authenticated";
GRANT ALL ON TABLE "public"."support_tickets" TO "service_role";



GRANT ALL ON TABLE "public"."upcoming_projects" TO "anon";
GRANT ALL ON TABLE "public"."upcoming_projects" TO "authenticated";
GRANT ALL ON TABLE "public"."upcoming_projects" TO "service_role";



GRANT ALL ON TABLE "public"."user_bootcamp_progress" TO "anon";
GRANT ALL ON TABLE "public"."user_bootcamp_progress" TO "authenticated";
GRANT ALL ON TABLE "public"."user_bootcamp_progress" TO "service_role";



GRANT ALL ON TABLE "public"."user_commissions" TO "anon";
GRANT ALL ON TABLE "public"."user_commissions" TO "authenticated";
GRANT ALL ON TABLE "public"."user_commissions" TO "service_role";



GRANT ALL ON TABLE "public"."user_contracts" TO "anon";
GRANT ALL ON TABLE "public"."user_contracts" TO "authenticated";
GRANT ALL ON TABLE "public"."user_contracts" TO "service_role";



GRANT ALL ON TABLE "public"."user_follows" TO "anon";
GRANT ALL ON TABLE "public"."user_follows" TO "authenticated";
GRANT ALL ON TABLE "public"."user_follows" TO "service_role";



GRANT ALL ON TABLE "public"."user_public_profiles" TO "anon";
GRANT ALL ON TABLE "public"."user_public_profiles" TO "authenticated";
GRANT ALL ON TABLE "public"."user_public_profiles" TO "service_role";



GRANT ALL ON TABLE "public"."user_tracking_analytics" TO "anon";
GRANT ALL ON TABLE "public"."user_tracking_analytics" TO "authenticated";
GRANT ALL ON TABLE "public"."user_tracking_analytics" TO "service_role";



GRANT ALL ON TABLE "public"."user_xp_totals" TO "anon";
GRANT ALL ON TABLE "public"."user_xp_totals" TO "authenticated";
GRANT ALL ON TABLE "public"."user_xp_totals" TO "service_role";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";







