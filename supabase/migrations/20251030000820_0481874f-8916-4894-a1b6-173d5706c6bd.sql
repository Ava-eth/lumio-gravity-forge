-- Fix the collections_deployed counting bug by using user_contracts as source of truth

-- Drop the trigger first with CASCADE
DROP TRIGGER IF EXISTS update_user_stats_on_activity ON activities CASCADE;
DROP TRIGGER IF EXISTS update_user_stats_trigger ON activities CASCADE;

-- Drop the function with CASCADE
DROP FUNCTION IF EXISTS update_user_stats_from_activity() CASCADE;

-- Reset all user stats to 0
UPDATE users SET 
  collections_deployed = 0,
  nfts_sold = 0,
  nfts_bought = 0;

-- Recalculate collections_deployed from user_contracts (the REAL source of truth)
UPDATE users u
SET collections_deployed = (
  SELECT COUNT(DISTINCT uc.contract_address)
  FROM user_contracts uc
  WHERE uc.user_id = u.id
),
updated_at = now();

-- Recalculate nfts_sold from activities
UPDATE users u
SET nfts_sold = (
  SELECT COUNT(*)
  FROM activities a
  WHERE a.activity_type = 'sale' 
  AND LOWER(a.seller_address) = LOWER(u.wallet_address)
),
updated_at = now();

-- Recalculate nfts_bought from activities  
UPDATE users u
SET nfts_bought = (
  SELECT COUNT(*)
  FROM activities a
  WHERE a.activity_type = 'purchase'
  AND LOWER(a.buyer_address) = LOWER(u.wallet_address)
),
updated_at = now();

-- Note: We're NOT creating a new trigger for deploy activities
-- Collections deployed should ONLY come from the user_contracts table
-- Deploy activities in the activities table are unreliable