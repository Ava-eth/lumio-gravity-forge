-- ============================================================================
-- ACTIVITY PRIVACY AND SECURITY ENHANCEMENTS
-- ============================================================================
-- This migration ensures:
-- 1. All activities are recorded in the database for everyone
-- 2. Users can only see their OWN activities in their profile
-- 3. Proper RLS policies prevent cross-user data leakage
-- 4. Privacy settings are respected
-- ============================================================================

-- ============================================================================
-- UPDATE RLS POLICIES FOR ACTIVITIES TABLE
-- ============================================================================

-- Drop existing policies
DROP POLICY IF EXISTS "Activities are viewable by everyone" ON public.activities;
DROP POLICY IF EXISTS "Users can create their own activity records" ON public.activities;

-- Policy 1: Users can ONLY view their OWN activities
-- This prevents User A from seeing User B's activities in the UI
CREATE POLICY "Users can view own activities"
ON public.activities
FOR SELECT
USING (
  user_id IN (
    SELECT id FROM public.users 
    WHERE LOWER(wallet_address) = LOWER(auth.jwt()->>'wallet_address')
  )
);

-- Policy 2: System can insert activities for any user (via service role)
-- This allows triggers and backend functions to record activities
CREATE POLICY "System can insert activities"
ON public.activities
FOR INSERT
WITH CHECK (true);

-- Policy 3: Service role can view all activities (for analytics, admin panels)
-- This is automatically granted via service_role key, no policy needed

COMMENT ON POLICY "Users can view own activities" ON public.activities IS
'Ensures users can only see their own activity feed, preventing privacy leaks';

COMMENT ON POLICY "System can insert activities" ON public.activities IS
'Allows triggers and service role to record activities for all users';

-- ============================================================================
-- UPDATE get_user_activities FUNCTION FOR PRIVACY
-- ============================================================================

-- This function should respect privacy settings when viewing OTHER users' profiles
DROP FUNCTION IF EXISTS public.get_user_activities(text);

CREATE OR REPLACE FUNCTION public.get_user_activities(p_user_wallet text)
RETURNS TABLE(
  id uuid,
  user_id uuid,
  nft_id uuid,
  collection_id uuid,
  activity_type text,
  from_address text,
  to_address text,
  price numeric,
  currency text,
  transaction_hash text,
  created_at timestamp with time zone,
  nft_name text,
  collection_name text,
  user_display_name text,
  user_wallet text,
  nft_image_url text,
  collection_address text,
  token_id integer,
  buyer_address text,
  seller_address text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id uuid;
  v_requesting_user_id uuid;
  v_privacy_show_activity boolean;
BEGIN
  -- Get the profile user's ID
  SELECT u.id, u.privacy_settings->>'show_activity'
  INTO v_user_id, v_privacy_show_activity
  FROM users u
  WHERE LOWER(u.wallet_address) = LOWER(p_user_wallet);

  IF v_user_id IS NULL THEN
    RETURN; -- User not found, return empty result
  END IF;

  -- Get the requesting user's ID (if authenticated)
  SELECT id INTO v_requesting_user_id
  FROM users
  WHERE LOWER(wallet_address) = LOWER(current_setting('request.jwt.claims', true)::json->>'wallet_address');

  -- If viewing own profile OR activity is public, return activities
  IF v_requesting_user_id = v_user_id OR v_privacy_show_activity IS NOT FALSE THEN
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
      a.nft_name,
      NULL::text as collection_name,
      u.display_name as user_display_name,
      u.wallet_address as user_wallet,
      a.nft_image_url,
      a.collection_address,
      a.token_id,
      a.buyer_address,
      a.seller_address
    FROM activities a
    LEFT JOIN users u ON a.user_id = u.id
    WHERE a.user_id = v_user_id
    ORDER BY a.created_at DESC
    LIMIT 100;
  END IF;
  
  -- If privacy is enabled and not own profile, return empty
  RETURN;
END;
$$;

COMMENT ON FUNCTION public.get_user_activities(text) IS
'Returns user activities with privacy controls. Users can only see their own activities unless profile is public.';

-- ============================================================================
-- CREATE FUNCTION FOR GLOBAL ACTIVITY FEED (Optional - for homepage/explore)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_global_activities(p_limit integer DEFAULT 50)
RETURNS TABLE(
  id uuid,
  user_id uuid,
  activity_type text,
  nft_name text,
  nft_image_url text,
  collection_address text,
  token_id integer,
  price numeric,
  currency text,
  transaction_hash text,
  created_at timestamp with time zone,
  user_display_name text,
  user_wallet text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    a.id,
    a.user_id,
    a.activity_type,
    a.nft_name,
    a.nft_image_url,
    a.collection_address,
    a.token_id,
    a.price,
    a.currency,
    a.transaction_hash,
    a.created_at,
    u.display_name as user_display_name,
    u.wallet_address as user_wallet
  FROM activities a
  LEFT JOIN users u ON a.user_id = u.id
  WHERE 
    -- Only show public activities (users with public profiles)
    (u.privacy_settings->>'show_activity' IS NULL OR u.privacy_settings->>'show_activity' != 'false')
  ORDER BY a.created_at DESC
  LIMIT p_limit;
END;
$$;

COMMENT ON FUNCTION public.get_global_activities(integer) IS
'Returns global activity feed respecting user privacy settings. Only shows activities from users with public profiles.';

-- ============================================================================
-- VERIFICATION QUERIES
-- ============================================================================

-- Check RLS policies:
-- SELECT policyname, cmd, qual FROM pg_policies WHERE tablename = 'activities';

-- Check functions exist:
-- SELECT routine_name FROM information_schema.routines WHERE routine_schema = 'public' AND routine_name LIKE '%activities%';

-- Test user privacy (replace with actual wallet):
-- SELECT * FROM get_user_activities('YOUR_WALLET_ADDRESS');

-- Test global feed:
-- SELECT * FROM get_global_activities(10);
