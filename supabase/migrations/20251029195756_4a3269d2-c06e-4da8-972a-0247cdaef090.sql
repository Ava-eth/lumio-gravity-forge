-- Fix search_path for get_user_activities function
DROP FUNCTION IF EXISTS get_user_activities(text);

CREATE OR REPLACE FUNCTION get_user_activities(p_user_wallet text)
RETURNS TABLE (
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
  WHERE 
    LOWER(a.from_address) = LOWER(p_user_wallet)
    OR LOWER(a.to_address) = LOWER(p_user_wallet)
    OR LOWER(a.buyer_address) = LOWER(p_user_wallet)
    OR LOWER(a.seller_address) = LOWER(p_user_wallet)
  ORDER BY a.created_at DESC
  LIMIT 100;
END;
$$;