-- Update get_global_activities to remove collections table reference
-- This table was replaced by user_contracts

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
  user_wallet text,
  from_address text,
  to_address text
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
    u.wallet_address as user_wallet,
    a.from_address,
    a.to_address
  FROM activities a
  LEFT JOIN users u ON a.user_id = u.id
  WHERE 
    -- Only show public activities (users with public profiles)
    (u.privacy_settings->>'show_activity' IS NULL OR u.privacy_settings->>'show_activity' != 'false')
  ORDER BY a.created_at DESC
  LIMIT p_limit;
END;
$$;
