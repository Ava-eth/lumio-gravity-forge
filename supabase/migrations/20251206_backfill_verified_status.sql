-- Backfill: Update collection verification status for already-verified collections
-- This fixes the issue where collections were verified on-chain but status didn't update

-- Step 1: Update status constraint to include 'verified' status
ALTER TABLE collection_verification_requests 
DROP CONSTRAINT IF EXISTS collection_verification_requests_status_check;

ALTER TABLE collection_verification_requests
ADD CONSTRAINT collection_verification_requests_status_check 
CHECK (status IN ('pending', 'approved', 'verified', 'rejected'));

-- Step 2: Cross-reference with user_contracts table to find verified collections
-- Logic: If user_contracts.is_verified = true AND request status is 'approved' or 'pending',
-- then the collection was likely verified on-chain already

UPDATE collection_verification_requests cvr
SET 
  status = 'verified',
  updated_at = NOW()
FROM user_contracts uc
WHERE 
  cvr.contract_address = uc.contract_address
  AND uc.is_verified = true
  AND cvr.status IN ('pending', 'approved');

-- Step 3: Display backfill results
DO $$
DECLARE
  updated_count INTEGER;
BEGIN
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RAISE NOTICE 'Backfilled % collection(s) to verified status based on user_contracts.is_verified', updated_count;
END $$;

-- Step 4: Show current status distribution
SELECT 
  status,
  COUNT(*) as count
FROM collection_verification_requests
GROUP BY status
ORDER BY 
  CASE status
    WHEN 'pending' THEN 1
    WHEN 'approved' THEN 2
    WHEN 'verified' THEN 3
    WHEN 'rejected' THEN 4
  END;
