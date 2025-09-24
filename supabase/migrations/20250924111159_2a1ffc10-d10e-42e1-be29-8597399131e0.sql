-- Verify the test user as a creator
UPDATE public.users 
SET 
  is_verified_creator = true,
  verification_date = now(),
  profile_completed = true,
  galxe_passport_verified = true
WHERE wallet_address = '0xC928E0e89F1267A5bd7bF900536884441D4b8E30';