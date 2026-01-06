-- Cleanup delist activities from notifications
-- These are no longer shown in the UI and were causing duplicate notifications
-- The activity_type 'delist' is filtered out from useActivity.ts queries

-- Delete all delist activities (they're not useful as notifications)
DELETE FROM public.activities
WHERE activity_type = 'delist';

-- Log how many were deleted (for reference)
-- SELECT COUNT(*) as deleted_count FROM public.activities WHERE activity_type = 'delist';
