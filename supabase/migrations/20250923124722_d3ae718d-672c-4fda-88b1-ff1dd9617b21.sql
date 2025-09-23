-- Fix the function search path security issue
CREATE OR REPLACE FUNCTION public.is_collection_live(collection_row public.collections)
RETURNS BOOLEAN 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN collection_row.is_live_minting = true 
    AND collection_row.mint_start_date <= now() 
    AND collection_row.mint_end_date >= now();
END;
$$;