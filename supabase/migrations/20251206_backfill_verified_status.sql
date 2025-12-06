-- Backfill: Update collections that were verified on-chain but status stuck at 'approved'
-- This fixes collections verified before the admin panel status update fix

-- Update collections that have verified_on_chain_at timestamp but status is still 'approved'
UPDATE collection_verification_requests
SET 
  status = 'verified',
  updated_at = NOW()
WHERE 
  status = 'approved' 
  AND verified_on_chain_at IS NOT NULL;

-- Log the update count
DO $$
DECLARE
  updated_count INTEGER;
BEGIN
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RAISE NOTICE 'Backfilled % collection(s) from approved to verified status', updated_count;
END $$;

-- Verify the results
SELECT 
  COUNT(*) FILTER (WHERE status = 'verified') as verified_count,
  COUNT(*) FILTER (WHERE status = 'approved') as approved_count,
  COUNT(*) FILTER (WHERE status = 'pending') as pending_count,
  COUNT(*) FILTER (WHERE status = 'rejected') as rejected_count
FROM collection_verification_requests;
