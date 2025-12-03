
-- Clean up duplicate deploy activities
-- Keep only one record per transaction_hash (the oldest one based on created_at)

-- Step 1: Delete all duplicate deploy activities except the oldest per tx_hash
DELETE FROM activities
WHERE id IN (
  SELECT id FROM (
    SELECT 
      id,
      ROW_NUMBER() OVER (
        PARTITION BY transaction_hash, activity_type 
        ORDER BY created_at ASC, id ASC
      ) as rn
    FROM activities
    WHERE activity_type = 'deploy' 
      AND transaction_hash IS NOT NULL
  ) sub
  WHERE rn > 1
);

-- Step 2: Also clean up any deploy activities where from_address doesn't match
-- the user's actual wallet address (these are definitely bogus)
DELETE FROM activities
WHERE activity_type = 'deploy'
  AND id IN (
    SELECT a.id 
    FROM activities a
    JOIN users u ON a.user_id = u.id
    WHERE a.activity_type = 'deploy'
      AND LOWER(a.from_address) != LOWER(u.wallet_address)
  );
