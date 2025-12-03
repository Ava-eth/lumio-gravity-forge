-- Clean up duplicate deploy activities, keeping only records from actual deployers
-- This deletes duplicate deploy activities where user_id doesn't match the actual deployer

-- First, delete all duplicate deploy records for the recent deployment
-- Keep only the record from the actual deployer (user_id = 'ee61b7df-9656-4e28-bad5-0fe987b66a9e')
DELETE FROM activities
WHERE activity_type = 'deploy'
  AND transaction_hash = '0xb1cba18a5be68fd500a7bbbe9692a8df753284353a22ac5e551ccb8321e5a1d9'
  AND (user_id IS NULL OR user_id != 'ee61b7df-9656-4e28-bad5-0fe987b66a9e');

-- For future-proofing: Remove any other duplicate deploy activities
-- Keep only one record per transaction_hash (the one from the actual deployer based on user_contracts)
WITH ranked_deploys AS (
  SELECT 
    a.id,
    a.transaction_hash,
    a.user_id,
    CASE 
      WHEN uc.user_id IS NOT NULL THEN 1  -- User who deployed
      WHEN a.from_address IS NOT NULL THEN 2  -- Has from_address (secondary preference)
      ELSE 3  -- No user match (delete these)
    END as rank_order,
    ROW_NUMBER() OVER (
      PARTITION BY a.transaction_hash 
      ORDER BY 
        CASE WHEN uc.user_id IS NOT NULL THEN 0 ELSE 1 END,
        a.created_at ASC
    ) as rn
  FROM activities a
  LEFT JOIN user_contracts uc ON uc.deployment_tx_hash = a.transaction_hash AND uc.user_id = a.user_id
  WHERE a.activity_type = 'deploy'
),
duplicates AS (
  SELECT id 
  FROM ranked_deploys 
  WHERE rn > 1
)
DELETE FROM activities WHERE id IN (SELECT id FROM duplicates);