-- Create function to get comprehensive user statistics from activities
CREATE OR REPLACE FUNCTION public.get_user_stats(user_wallet text)
RETURNS TABLE(
  total_sales_count bigint,
  total_purchases_count bigint,
  total_sales_volume numeric,
  total_purchase_volume numeric,
  total_volume numeric,
  average_sale_price numeric,
  collections_deployed bigint,
  is_verified_creator boolean,
  galxe_passport_verified boolean,
  profile_completed boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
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