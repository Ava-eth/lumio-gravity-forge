-- RPC function to manually refresh user stats (callable from frontend)
-- Useful for immediate refresh when user makes changes

CREATE OR REPLACE FUNCTION refresh_user_stats(user_wallet TEXT)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_result JSON;
BEGIN
  -- Call the update function
  PERFORM update_user_stats_cache(user_wallet);
  
  -- Return the updated stats
  SELECT json_build_object(
    'portfolio_value', cached_portfolio_value,
    'followers', cached_followers_count,
    'last_updated', stats_last_updated_at
  ) INTO v_result
  FROM users
  WHERE LOWER(wallet_address) = LOWER(user_wallet);
  
  RETURN v_result;
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION refresh_user_stats(TEXT) TO authenticated, anon;

COMMENT ON FUNCTION refresh_user_stats IS 'Manually refresh cached stats for a user. Can be called from frontend after trades, listing changes, etc.';
