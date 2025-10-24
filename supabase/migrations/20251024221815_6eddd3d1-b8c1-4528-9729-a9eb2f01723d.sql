-- Create function to get NFT stats (likes and views count)
CREATE OR REPLACE FUNCTION get_nft_stats(p_collection_address text, p_token_id bigint)
RETURNS TABLE(likes_count bigint, views_count bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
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