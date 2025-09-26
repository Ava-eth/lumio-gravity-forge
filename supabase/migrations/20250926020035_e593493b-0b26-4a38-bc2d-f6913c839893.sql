-- Create function to get user activities
CREATE OR REPLACE FUNCTION public.get_user_activities(user_wallet text)
RETURNS TABLE(
  id uuid,
  user_id uuid,
  nft_id uuid,
  collection_id uuid,
  activity_type text,
  from_address text,
  to_address text,
  price decimal,
  currency text,
  transaction_hash text,
  created_at timestamp with time zone,
  nft_name text,
  collection_name text,
  user_display_name text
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
    n.name as nft_name,
    c.name as collection_name,
    u.display_name as user_display_name
  FROM activities a
  LEFT JOIN nfts n ON a.nft_id = n.id
  LEFT JOIN collections c ON a.collection_id = c.id
  LEFT JOIN users u ON a.user_id = u.id
  WHERE 
    a.from_address = user_wallet 
    OR a.to_address = user_wallet 
    OR u.wallet_address = user_wallet
  ORDER BY a.created_at DESC
  LIMIT 50;
END;
$$;

-- Create function to get global activities
CREATE OR REPLACE FUNCTION public.get_global_activities()
RETURNS TABLE(
  id uuid,
  user_id uuid,
  nft_id uuid,
  collection_id uuid,
  activity_type text,
  from_address text,
  to_address text,
  price decimal,
  currency text,
  transaction_hash text,
  created_at timestamp with time zone,
  nft_name text,
  collection_name text,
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