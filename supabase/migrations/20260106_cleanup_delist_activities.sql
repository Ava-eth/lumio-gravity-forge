-- Remove DUPLICATE delist activities (keep only the first one per transaction)
-- We want to keep delist notifications but remove duplicates

-- Delete duplicate delist activities, keeping only the first one per (transaction_hash, user_id)
DELETE FROM public.activities
WHERE activity_type = 'delist'
  AND id NOT IN (
    SELECT MIN(id)
    FROM public.activities
    WHERE activity_type = 'delist'
    GROUP BY transaction_hash, user_id
  );

-- Log how many were deleted (for reference)
-- SELECT COUNT(*) as remaining_delist_count FROM public.activities WHERE activity_type = 'delist';
