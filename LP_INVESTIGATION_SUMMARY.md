# LP System Investigation Summary

## Investigation Completed ✅

**Date**: 2024-01-01  
**Purpose**: Understand how LP is awarded and burned using Railway API for use in another project

---

## Key Findings

### 1. Railway API is the Source of Truth

**Base URL**: `https://lumio-bot-production.up.railway.app`

All LP balances and transactions are managed by the Railway API. The local Supabase database is just a cache.

### 2. Three Main Operations

#### A. **Awarding LP** (Earning)
- **Endpoint**: `POST /api/lp/award`
- **Use Cases**: 
  - Daily rewards
  - Swap/bridge rewards (tiered by USD volume)
  - NFT creation rewards
  - Achievement rewards
- **Key Feature**: Idempotent with `claim_id` (safe to retry)
- **No Auth Required**: Wallet address is the identifier

#### B. **Spending LP** (Two-Phase Commit)
- **Phase 1**: `POST /api/lp-purchase/initiate` (reserve, no deduction)
- **Phase 2a**: `POST /api/lp-purchase/confirm` (deduct after on-chain success)
- **Phase 2b**: `POST /api/lp-purchase/cancel` (release if on-chain fails)
- **Use Cases**: NFT minting, marketplace purchases
- **Key Feature**: Atomic with on-chain transactions

#### C. **Burning LP** (Permanent Destruction)
- **Endpoint**: `POST /api/lp/burn` (admin only)
- **Use Case**: LP migration to project tokens
- **Requires**: `x-admin-key` header with `ADMIN_API_KEY`
- **Key Feature**: Permanent removal from circulation

### 3. LP Migration Flow (Complete Burn Example)

The LP migration system demonstrates the complete burn flow:

1. **Check Eligibility**: User has LP balance on Railway
2. **Get Challenge**: User signs a message to prove wallet ownership
3. **Request Signature**: Edge function reserves LP and calls Railway `/initiate`
4. **Claim On-Chain**: User claims tokens with oracle signature
5. **Confirm Claim**: Edge function:
   - Verifies on-chain receipt
   - Calls Railway `/confirm` to deduct LP
   - Calls Railway `/burn` to permanently destroy LP
   - Updates local audit trail

**Result**: LP is permanently removed from circulation, tokens are minted.

---

## Files Analyzed

### Frontend
- ✅ `src/services/lpPurchaseApi.ts` - Railway API client (complete)
- ✅ `src/hooks/useLPMint.ts` - LP spending flow (complete)
- ✅ `src/hooks/useLPMigration.ts` - LP migration flow (complete)
- ✅ `src/hooks/useRewards.ts` - Rewards system (complete)
- ✅ `src/lib/swapBridgeRewards.ts` - Swap/bridge rewards (complete)

### Backend
- ✅ `supabase/functions/lp-migration-oracle/index.ts` - Migration oracle (complete, 829 lines)

### Database Tables
- `lp_balances` - Balance cache (Railway is source of truth)
- `lp_transactions` - Transaction history
- `lp_migration_claims` - Migration claim records
- `lp_burns` - Burn audit trail
- `reward_claims` - Reward claim history

---

## Railway API Endpoints Summary

### Awarding (Earning)
```
POST /api/lp/award
GET  /api/lp/award-history/:wallet
```

### Spending (Two-Phase)
```
POST /api/lp-purchase/initiate
POST /api/lp-purchase/confirm
POST /api/lp-purchase/cancel
GET  /api/lp-purchase/history/:wallet
GET  /api/lp-purchase/status/:transaction_id
```

### Balance
```
GET /api/lp-purchase/balance/:wallet
```

### Burning (Admin Only)
```
POST /api/lp/burn
```

### Migration (Edge Function)
```
GET  /lp-migration-oracle?action=check&wallet=0x...
GET  /lp-migration-oracle?action=challenge&wallet=0x...
POST /lp-migration-oracle?action=sign
POST /lp-migration-oracle?action=confirm
POST /lp-migration-oracle?action=debug (admin)
```

---

## Authentication

### User Operations (No Auth)
- Award LP
- Spend LP
- Check balance
- View history

**Identifier**: Wallet address (lowercase)

### Admin Operations (Require `x-admin-key`)
- Burn LP
- Refund purchases
- Debug migration claims

---

## Key Design Patterns

### 1. Two-Phase Commit for Spending

Ensures LP is only deducted if on-chain transaction succeeds:

```
Reserve → On-Chain TX → Confirm (deduct) OR Cancel (release)
```

### 2. Idempotency for Awarding

Uses `claim_id` as deduplication key:

```typescript
const claimId = crypto.randomUUID();
await awardLP({ ..., claim_id: claimId });
// Safe to retry - same claimId = no double-award
```

### 3. Railway as Source of Truth

Local database is a cache. Always sync from Railway:

```typescript
const railwayBalance = await getRailwayLPBalance(wallet);
if (railwayBalance !== null) {
  await supabase.from('lp_balances').upsert({
    user_wallet: wallet,
    balance: railwayBalance
  });
}
```

### 4. Signature Verification for Burns

LP migration uses EIP-191 signatures to prevent unauthorized burns:

```typescript
// Oracle signs: keccak256(wallet, lpAmount, nonce, deadline, signedRate, chainId, contract)
// Contract verifies signature matches oracleSigner
```

---

## Documentation Created

### 1. **LP_SYSTEM_DOCUMENTATION.md** (Comprehensive)
- Complete API reference
- Database schema
- Integration examples
- Error handling
- Security considerations
- Troubleshooting guide
- **~500 lines**

### 2. **LP_QUICK_INTEGRATION_GUIDE.md** (Quick Start)
- Copy-paste functions for awarding LP
- Copy-paste functions for spending LP
- Copy-paste functions for burning LP
- React hook example
- Best practices
- **~300 lines**

### 3. **LP_INVESTIGATION_SUMMARY.md** (This File)
- High-level overview
- Key findings
- Files analyzed
- Endpoints summary

---

## Ready for Another Project ✅

All LP awarding and burning mechanisms have been documented with:

✅ **Complete API reference** with request/response examples  
✅ **Copy-paste code** for immediate integration  
✅ **Best practices** and error handling  
✅ **Security considerations** (admin keys, signatures)  
✅ **React hooks** for frontend integration  
✅ **Database schema** for local caching  

**Next Steps**:
1. Copy `LP_QUICK_INTEGRATION_GUIDE.md` to your new project
2. Set up Railway API access
3. Implement the functions (no dependencies on LUMIO codebase)
4. Start awarding and burning LP!

---

## Questions Answered

### How is LP awarded?
- **Rewards System**: `POST /api/lp/award` with idempotent `claim_id`
- **Swaps/Bridges**: Automatic tiered rewards based on USD volume
- **NFT Creation**: Configured per collection in database

### How is LP burned?
- **Migration**: LP → Tokens via oracle signature + on-chain claim
- **Burn API**: `POST /api/lp/burn` (admin only) for permanent destruction
- **Audit Trail**: Recorded in `lp_burns` table

### How does Railway API work?
- **Source of Truth**: All balances stored on Railway
- **Two-Phase Commit**: Reserve → Execute → Confirm/Cancel
- **Idempotency**: Safe to retry with same keys
- **No Auth**: Wallet address is the identifier (except admin ops)

---

**Investigation Complete!** 🎉

All LP awarding and burning mechanisms have been fully documented and are ready for use in another project.
