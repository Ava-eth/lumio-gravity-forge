-- Backfill existing public collections with their deployment date as mint start
-- This ensures they show as "Live" with a proper start date in the history

UPDATE public.user_contracts
SET 
  mint_start_date = deployed_at,  -- Use deployment date as start date
  mint_end_date = NULL,           -- No end date (infinite)
  is_featured = FALSE             -- Not featured by default
WHERE 
  is_public = TRUE 
  AND mint_start_date IS NULL;

-- Log how many were updated
DO $$
DECLARE
  updated_count INTEGER;
BEGIN
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RAISE NOTICE 'Backfilled % existing public collections with mint_start_date', updated_count;
END $$;
