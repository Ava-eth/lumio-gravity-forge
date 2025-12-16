# 1/1 Collection Verification Bypass Fix

## Problem Identified

Users with 1/1 collections (max_supply = 1) were becoming verified creators even though they hadn't met the intended 30% mint requirement. 

### Root Cause

In `supabase/migrations/20251215_update_verification_requirements.sql`:

```sql
-- Function calculates: (total_minted / max_supply) * 100
v_percentage = (v_total_minted / v_max_supply) * 100
```

**For 1/1 collections:**
- max_supply = 1
- total_minted = 1 (after minting the single NFT)  
- Percentage = (1 / 1) × 100 = **100%** ✅

This defeats the purpose of the 30% mint requirement, which is to verify creators who successfully launch and sell **collections**, not just mint a single NFT.

## Solution Implemented

### Database Migration: `20251216_fix_1_1_verification_bypass.sql`

Updated `get_user_first_collection_mint_percentage()` function to:

```sql
-- Returns 0 if max_supply < 10
IF v_max_supply IS NULL OR v_max_supply < 10 THEN
  RETURN 0;
END IF;
```

**Effect:**
- 1/1 collections (max_supply = 1) → returns 0% → fails verification
- Small editions (2-9 supply) → returns 0% → fails verification  
- Real collections (10+ supply) → calculates actual percentage

**Threshold rationale:**
- Minimum 10 ensures it's a true "collection" launch
- Prevents gaming the system with tiny editions
- Still accessible (30% of 10 = only 3 NFTs need to be minted)

### Frontend Updates

**Files updated:**
1. `src/components/profile/VerificationPanel.tsx`
   - Added `isValidForVerification` check
   - Updated mint percentage requirement display
   - Shows clear message when collection is too small

2. `src/components/sections/creator-verification.tsx`
   - Added note about minimum max_supply requirement

**User-facing changes:**
- Requirement now shows: "Mint at least 30% of first collection (max_supply must be ≥ 10)"
- If user has 1/1: Shows "Collection too small (1 supply). Need max_supply ≥ 10"
- Clear communication prevents confusion

## Verification Requirements (Final)

### To Deploy Collections:
1. ✓ Complete profile (name, avatar, banner)
2. ✓ Verify Galxe Passport

### To Get Verified Badge:
1. ✓ Complete profile
2. ✓ Verify Galxe Passport  
3. ✓ Deploy at least 1 collection
4. ✓ Mint at least 30% of **first collection** (must have max_supply ≥ 10)
5. ✓ Connect Discord account

## Testing

To identify affected users:
```bash
node check-1-1-verification.mjs
```

To apply the fix:
```sql
-- Run migration in Supabase SQL editor
-- File: supabase/migrations/20251216_fix_1_1_verification_bypass.sql
```

## Impact

**Who is affected:**
- Users who were verified with only 1/1 collections

**Action needed:**
- None (verification status preserved via "never downgrade" logic)
- Future verifications will require proper collections

**Fair to existing users?**
- Yes - they met the requirements at the time
- New rule prevents future gaming
- Doesn't retroactively punish anyone
