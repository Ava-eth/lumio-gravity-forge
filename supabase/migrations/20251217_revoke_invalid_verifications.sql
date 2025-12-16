-- Migration: Revoke Invalid Verifications (December 17, 2025)
-- Purpose: Revoke verified creator status from users who no longer meet requirements
--          (e.g., verified before Dec 16 fix with only 1/1 collections having max_supply < 10)

-- STEP 1: Find users who are verified but their FIRST collection has max_supply < 10
-- (The verification requirement checks the first collection's mint percentage)
WITH first_collections AS (
  SELECT DISTINCT ON (uc.user_id)
    uc.user_id,
    uc.max_supply,
    uc.deployed_at
  FROM user_contracts uc
  ORDER BY uc.user_id, uc.deployed_at ASC
),
invalid_verifications AS (
  SELECT u.id, u.wallet_address, u.display_name, fc.max_supply
  FROM users u
  JOIN first_collections fc ON fc.user_id = u.id
  WHERE u.is_verified_creator = true
    AND fc.max_supply < 10
)
-- Revoke verification for these users
UPDATE users
SET is_verified_creator = false
WHERE id IN (SELECT id FROM invalid_verifications);

-- STEP 2: Log affected users for audit trail
DO $$
DECLARE
  revoked_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO revoked_count
  FROM users u
  JOIN (
    SELECT DISTINCT ON (uc.user_id)
      uc.user_id,
      uc.max_supply
    FROM user_contracts uc
    ORDER BY uc.user_id, uc.deployed_at ASC
  ) fc ON fc.user_id = u.id
  WHERE u.is_verified_creator = false
    AND fc.max_supply < 10;

  RAISE NOTICE 'Revoked verification from % users with first collection max_supply < 10', revoked_count;
END $$;

-- STEP 3: Re-check all existing verified users against current requirements
-- This ensures anyone who somehow bypassed requirements gets their verification revoked
DO $$
DECLARE
  user_record RECORD;
  mint_percentage NUMERIC;
BEGIN
  FOR user_record IN 
    SELECT id, wallet_address
    FROM users
    WHERE is_verified_creator = true
  LOOP
    -- Get mint percentage for first collection using existing function
    SELECT get_user_first_collection_mint_percentage(user_record.id) INTO mint_percentage;

    -- Check if user meets ALL requirements
    -- If any requirement fails, revoke verification
    IF NOT (
      (SELECT profile_completed FROM users WHERE id = user_record.id) = true AND
      (SELECT galxe_passport_verified FROM users WHERE id = user_record.id) = true AND
      (SELECT collections_deployed FROM users WHERE id = user_record.id) >= 1 AND
      (SELECT discord_username FROM users WHERE id = user_record.id) IS NOT NULL AND
      (SELECT discord_id FROM users WHERE id = user_record.id) IS NOT NULL AND
      mint_percentage >= 30
    ) THEN
      UPDATE users
      SET is_verified_creator = false
      WHERE id = user_record.id;

      RAISE NOTICE 'Revoked verification from user % (wallet: %)', user_record.id, user_record.wallet_address;
    END IF;
  END LOOP;
END $$;

-- STEP 4: Add comment for documentation
COMMENT ON TABLE users IS 'User accounts. Verification status is managed by check_verification_requirements trigger (Dec 15, 2025) and Dec 16 fix excludes collections with max_supply < 10. Manual revocation applied Dec 17, 2025.';
