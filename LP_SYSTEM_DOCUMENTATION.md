# LP (Liquidity Provider) System Documentation

## Overview

The LP system is a points-based reward mechanism used across the LUMIO Gravity Forge platform. LP tokens can be:
- **Awarded** to users for various activities (rewards, swaps, bridges, NFT creation)
- **Spent** on NFT minting and marketplace purchases
- **Burned** permanently during LP migration to project tokens

**Railway API** is the **SOURCE OF TRUTH** for all LP balances and transactions.

---

## Architecture

### Components

1. **Railway API** (Production): `https://lumio-bot-production.up.railway.app`
   - Central LP balance management
   - Transaction processing
   - Audit trail

2. **Supabase Edge Functions**
   - `lp-migration-oracle`: Handles LP → Token migration with signature verification
   - Proxies requests to Railway API

3. **Frontend Hooks**
   - `useLPMint`: LP spending flow for NFT minting
   - `useLPMigration`: LP → Token migration flow
   - `useRewards`: LP awarding through rewards system

4. **Local Database (Supabase)**
   - `lp_balances`: Cached balances (Railway is source of truth)
   - `lp_transactions`: Transaction history
   - `lp_migration_claims`: Migration claim records
   - `lp_burns`: Burn audit trail
   - `reward_claims`: Reward claim history

---

## Railway API Endpoints

### Base URLs

```typescript
const LP_PURCHASE_API_BASE = 'https://lumio-bot-production.up.railway.app/api/lp-purchase';
const LP_AWARD_API_BASE = 'https://lumio-bot-production.up.railway.app/api/lp';
const LP_BURN_API = 'https://lumio-bot-production.up.railway.app/api/lp/burn';
const LP_BALANCE_API = 'https://lumio-bot-production.up.railway.app/api/lp-purchase/balance';
```

### Authentication

- **Admin Operations**: Require `x-admin-key` header with `ADMIN_API_KEY`
- **User Operations**: No authentication required (wallet address is the identifier)

---

## LP Awarding (Earning LP)

### 1. Rewards System

**Endpoint**: `POST /api/lp/award`

**Use Case**: Award LP for completing reward cards (daily claims, Discord connections, NFT holdings, etc.)

**Request**:
```typescript
{
  wallet_address: string;      // User's wallet (lowercase)
  amount: number;              // LP to award
  reward_type: string;         // Type of reward (e.g., "daily_claim")
  reward_card_id: string;      // UUID of reward card
  reward_card_title?: string;  // Display name
  claim_id: string;            // Idempotency key (UUID)
}
```

**Response**:
```typescript
{
  success: boolean;
  wallet_address: string;
  discord_id: string;
  display_name: string;
  amount_awarded: number;
  previous_balance: number;
  new_balance: number;
  claim_id: string;
  message: string;
}
```

**Idempotency**: Uses `claim_id` as deduplication key. Safe to retry.

**Status Codes**:
- `200`: LP awarded successfully
- `409`: Already processed (LP was already awarded for this claim_id)
- `400`: Invalid request
- `500`: Server error

**Frontend Implementation**:
```typescript
import { awardLP } from '@/services/lpPurchaseApi';

const result = await awardLP({
  wallet_address: '0x123...',
  amount: 100,
  reward_type: 'daily_claim',
  reward_card_id: 'card-uuid',
  reward_card_title: 'Daily Login Bonus',
  claim_id: crypto.randomUUID(), // Generate unique ID
});

if (result.success) {
  console.log(`Awarded ${result.amount_awarded} LP. New balance: ${result.new_balance}`);
}
```

### 2. Swap & Bridge Rewards

**File**: `src/lib/swapBridgeRewards.ts`

**Use Case**: Automatically award LP for successful swaps and bridges based on USD volume

**Tiers**:
- $1-$10: 1 LP
- $10-$50: 5 LP
- $50-$100: 10 LP
- $100-$500: 25 LP
- $500+: 50 LP

**Implementation**:
```typescript
import { awardSwapBridgeReward } from '@/lib/swapBridgeRewards';

// After successful swap/bridge transaction
const lpAwarded = await awardSwapBridgeReward({
  kind: 'swap', // or 'bridge' or 'oft_bridge'
  walletAddress: '0x123...',
  txHash: '0xabc...',
  usdVolume: 150.50,
});

console.log(`Awarded ${lpAwarded} LP for swap`);
```

### 3. NFT Creation & Minting

**Use Case**: Award LP for creating collections and minting NFTs

**Implementation**: Configured per collection in `user_contracts` table

```sql
-- Enable LP awarding for a collection
UPDATE user_contracts
SET lp_minting_enabled = true,
    lp_cost = 50  -- Award 50 LP per mint
WHERE contract_address = '0x...';
```

### 4. Award History

**Endpoint**: `GET /api/lp/award-history/:wallet?limit=50`

**Response**:
```typescript
{
  success: boolean;
  wallet_address: string;
  awards: Array<{
    id: number;
    claim_id: string;
    wallet_address: string;
    discord_id: string;
    amount: number;
    reward_type: string;
    reward_card_id: string;
    reward_card_title: string;
    created_at: string;
  }>;
  total: number;
}
```

---

## LP Spending (Burning LP)

### Two-Phase Commit Flow

LP spending uses a **two-phase commit** to ensure atomicity with on-chain transactions:

1. **Initiate** (Reserve LP, no deduction)
2. **On-chain transaction** (User mints NFT, buys item, etc.)
3. **Confirm** (Deduct LP) OR **Cancel** (Release reservation)

### Phase 1: Initiate Purchase

**Endpoint**: `POST /api/lp-purchase/initiate`

**Request**:
```typescript
{
  wallet_address: string;
  amount: number;
  purchase_type: 'nft' | 'item' | 'bundle' | 'reward';
  item_id: string;
  item_name?: string;
  item_description?: string;
}
```

**Response**:
```typescript
{
  success: boolean;
  transaction_id: string;           // Use this for confirm/cancel
  discord_id: string;
  current_balance: number;
  amount_to_debit: number;
  new_balance_after_confirm: number;
  message: string;
  note: string;
}
```

**Important**: LP is **NOT deducted** yet. Balance is reserved.

### Phase 2a: Confirm Purchase

**Endpoint**: `POST /api/lp-purchase/confirm`

**Request**:
```typescript
{
  transaction_id: string;  // From initiate response
  onchain_tx_hash: string; // Successful on-chain transaction
}
```

**Response**:
```typescript
{
  success: boolean;
  message: string;
  transaction_id: string;
  amount_deducted: number;
  previous_balance: number;
  new_balance: number;
  onchain_tx_hash: string;
}
```

**Important**: LP is **NOW deducted** from balance.

### Phase 2b: Cancel Purchase

**Endpoint**: `POST /api/lp-purchase/cancel`

**Request**:
```typescript
{
  transaction_id: string;
  reason?: string;
}
```

**Response**:
```typescript
{
  success: boolean;
  message: string;
  transaction_id: string;
}
```

**Important**: Reservation is released, **NO LP deducted**.

### Frontend Implementation (Complete Flow)

**File**: `src/hooks/useLPMint.ts`

```typescript
import { useLPMint } from '@/hooks/useLPMint';

function MintComponent() {
  const { initiatePurchase, confirmPurchase, cancelPurchase, status } = useLPMint();
  
  const handleMint = async () => {
    // Step 1: Initiate (reserve LP)
    const initResponse = await initiatePurchase({
      walletAddress: '0x123...',
      amount: 100,
      collectionAddress: '0xabc...',
      collectionName: 'Cool NFTs',
      tokenId: '1',
    });
    
    if (!initResponse) return;
    
    try {
      // Step 2: Execute on-chain transaction
      const txHash = await mintNFTOnChain();
      
      // Step 3: Confirm (deduct LP)
      await confirmPurchase(txHash);
      
      console.log('Mint successful! LP deducted.');
    } catch (error) {
      // Step 3 (alternative): Cancel (release reservation)
      await cancelPurchase('Transaction failed');
      
      console.log('Mint failed. LP not deducted.');
    }
  };
  
  return <button onClick={handleMint}>Mint with LP</button>;
}
```

### Recovery from Pending Transactions

**LocalStorage Key**: `lp_pending_tx`

```typescript
// Recover on page load
const pending = LPPurchaseFlow.recoverPendingTransaction();
if (pending) {
  console.log('Found pending transaction:', pending.transactionId);
  // Prompt user to complete or cancel
}
```

---

## LP Burning (Permanent Destruction)

### Use Case: LP Migration to Project Tokens

When users migrate LP to project tokens, LP is **permanently burned** (removed from circulation).

**Endpoint**: `POST /api/lp/burn` (Admin only)

**Request**:
```typescript
{
  wallet_address: string;
  amount: number;
  reason: string;  // e.g., "migration:nonce-123"
}
```

**Headers**:
```typescript
{
  'Content-Type': 'application/json',
  'x-admin-key': ADMIN_API_KEY
}
```

**Response**:
```typescript
{
  success: boolean;
  wallet_address: string;
  amount_burned: number;
  previous_balance: number;
  new_balance: number;
  reason: string;
  burned_at: string;
}
```

### LP Migration Flow (Complete)

**File**: `supabase/functions/lp-migration-oracle/index.ts`

**Steps**:

1. **Check Eligibility**
   - `GET /lp-migration-oracle?action=check&wallet=0x...`
   - Returns LP balance, exchange rate, available LP

2. **Get Challenge**
   - `GET /lp-migration-oracle?action=challenge&wallet=0x...`
   - Returns message to sign

3. **Request Signature**
   - User signs challenge message
   - `POST /lp-migration-oracle?action=sign`
   - Reserves LP locally
   - Calls Railway `/initiate` to reserve LP
   - Returns oracle signature for on-chain claim

4. **Claim On-Chain**
   - User calls `claim()` on migration contract
   - Contract verifies signature and mints tokens

5. **Confirm Claim**
   - `POST /lp-migration-oracle?action=confirm`
   - Verifies on-chain receipt
   - Calls Railway `/confirm` to deduct LP
   - Calls Railway `/burn` to permanently destroy LP
   - Updates local database

**Frontend Implementation**:

```typescript
import { requestMigrationSignature, confirmMigrationClaim } from '@/hooks/useLPMigration';
import { useSignMessage } from 'wagmi';

function MigrationComponent() {
  const { signMessageAsync } = useSignMessage();
  
  const handleMigrate = async () => {
    // Step 1: Get signature (reserves LP)
    const signData = await requestMigrationSignature(
      '0x123...',      // wallet
      1000,            // LP amount
      'gravity',       // chain
      signMessageAsync // wagmi hook
    );
    
    // Step 2: Claim on-chain
    const txHash = await claimOnChain(signData);
    
    // Step 3: Confirm (burns LP)
    await confirmMigrationClaim(
      '0x123...',
      signData.nonce,
      txHash
    );
    
    console.log('Migration complete! LP burned, tokens received.');
  };
  
  return <button onClick={handleMigrate}>Migrate LP</button>;
}
```

---

## Balance Queries

### Get LP Balance

**Endpoint**: `GET /api/lp-purchase/balance/:wallet`

**Response**:
```typescript
{
  success: boolean;
  wallet_address: string;
  discord_id: string;
  display_name: string;
  balance: number;
  campaigns_completed: number;
}
```

**Frontend Hook**:
```typescript
import { useLPBalance } from '@/hooks/useLPMint';

function BalanceDisplay() {
  const { data: balance, isLoading } = useLPBalance('0x123...');
  
  if (isLoading) return <div>Loading...</div>;
  
  return <div>LP Balance: {balance?.balance}</div>;
}
```

**Auto-refresh**: Queries refresh every 60 seconds

---

## Purchase History

**Endpoint**: `GET /api/lp-purchase/history/:wallet?limit=50&status=confirmed`

**Response**:
```typescript
{
  success: boolean;
  wallet_address: string;
  discord_id: string;
  purchases: Array<{
    transaction_id: string;
    status: 'pending' | 'confirmed' | 'cancelled';
    amount: number;
    purchase_type: string;
    item_id: string;
    item_name: string | null;
    created_at: string;
    confirmed_at: string | null;
    onchain_tx_hash: string | null;
    refunded: boolean;
  }>;
  total: number;
}
```

---

## Database Schema

### lp_balances (Local Cache)

```sql
CREATE TABLE lp_balances (
  user_wallet TEXT PRIMARY KEY,
  balance INTEGER DEFAULT 0,
  total_earned INTEGER DEFAULT 0,
  total_spent INTEGER DEFAULT 0,
  last_synced_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

**Note**: Railway is source of truth. This table is a cache.

### lp_transactions (Audit Trail)

```sql
CREATE TABLE lp_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_wallet TEXT NOT NULL,
  lp_amount INTEGER NOT NULL,  -- Positive = earned, Negative = spent
  transaction_type TEXT NOT NULL,  -- 'reward', 'migration', 'purchase', 'refund'
  collection_address TEXT,
  status TEXT DEFAULT 'pending',  -- 'pending', 'confirmed', 'failed'
  tx_hash TEXT,
  external_reference_id TEXT,  -- Railway transaction_id
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### lp_migration_claims

```sql
CREATE TABLE lp_migration_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_address TEXT NOT NULL,
  lp_spent INTEGER NOT NULL,
  tokens_received NUMERIC NOT NULL,
  chain TEXT NOT NULL,  -- 'gravity' or 'monad'
  nonce TEXT NOT NULL,
  signature TEXT NOT NULL,
  lp_amount_wei TEXT NOT NULL,
  contract_address TEXT NOT NULL,
  chain_id INTEGER NOT NULL,
  status TEXT DEFAULT 'reserved',  -- 'reserved', 'confirmed', 'expired'
  tx_hash TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  confirmed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(wallet_address, nonce)
);
```

### lp_burns (Burn Audit)

```sql
CREATE TABLE lp_burns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_address TEXT NOT NULL,
  amount INTEGER NOT NULL,
  reason TEXT NOT NULL,
  previous_balance INTEGER,
  new_balance INTEGER,
  burned_at TIMESTAMPTZ DEFAULT NOW()
);
```

### reward_claims (Reward History)

```sql
CREATE TABLE reward_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id UUID NOT NULL REFERENCES reward_cards(id),
  wallet_address TEXT NOT NULL,
  discord_id TEXT,
  lp_awarded INTEGER NOT NULL,
  claimed_at TIMESTAMPTZ DEFAULT NOW(),
  next_claim_at TIMESTAMPTZ,
  engagement_amount INTEGER DEFAULT 0,
  notes TEXT
);
```

---

## Error Handling

### Common Errors

**Insufficient Balance**:
```typescript
{
  success: false,
  error: 'insufficient_balance',
  message: 'Insufficient LP. Available: 50'
}
```

**Already Processed** (Idempotency):
```typescript
{
  success: false,
  error: 'already_processed',
  message: 'This claim has already been awarded LP',
  claim_id: 'uuid',
  awarded_at: '2024-01-01T00:00:00Z'
}
```

**Transaction Not Found**:
```typescript
{
  success: false,
  error: 'not_found',
  message: 'Transaction not found'
}
```

**Railway Unavailable**:
```typescript
{
  eligible: false,
  reason: 'LP balance service unavailable'
}
```

---

## Best Practices

### 1. Always Use Two-Phase Commit for Spending

```typescript
// ✅ CORRECT
const init = await initiateLPPurchase(...);
try {
  const txHash = await onChainTx();
  await confirmLPPurchase({ transaction_id: init.transaction_id, onchain_tx_hash: txHash });
} catch (error) {
  await cancelLPPurchase({ transaction_id: init.transaction_id });
}

// ❌ WRONG - Never deduct LP before on-chain success
const balance = await getLPBalance(wallet);
await deductLP(wallet, amount);  // What if on-chain tx fails?
await onChainTx();
```

### 2. Use Idempotency Keys for Awarding

```typescript
// ✅ CORRECT - Safe to retry
const claimId = crypto.randomUUID();
await awardLP({
  wallet_address: wallet,
  amount: 100,
  claim_id: claimId,  // Same ID on retry = no double-award
  ...
});

// ❌ WRONG - Generates new ID on retry = double-award
await awardLP({
  wallet_address: wallet,
  amount: 100,
  claim_id: crypto.randomUUID(),  // New ID every time!
  ...
});
```

### 3. Trust Railway as Source of Truth

```typescript
// ✅ CORRECT
const railwayBalance = await getRailwayLPBalance(wallet);
if (railwayBalance === null) {
  return { error: 'LP service unavailable' };
}
const balance = railwayBalance;

// ❌ WRONG - Local cache may be stale
const localBalance = await supabase
  .from('lp_balances')
  .select('balance')
  .eq('user_wallet', wallet)
  .single();
const balance = localBalance.data.balance;  // May be outdated!
```

### 4. Handle 409 Conflicts Gracefully

```typescript
const result = await awardLP({ ... });

if (result.error === 'already_processed') {
  // Not a fatal error - LP was already awarded
  console.log('LP already awarded for this claim');
  return { success: true, alreadyProcessed: true };
}
```

### 5. Sync Local Cache After Railway Operations

```typescript
// After confirm or burn
const confirmData = await confirmLPPurchase(...);
if (confirmData.new_balance !== undefined) {
  await supabase.from('lp_balances').upsert({
    user_wallet: wallet,
    balance: confirmData.new_balance,
    updated_at: new Date().toISOString()
  });
}
```

---

## Integration Examples

### Example 1: Daily Reward Claim

```typescript
import { awardLP } from '@/services/lpPurchaseApi';
import { supabase } from '@/integrations/supabase/client';

async function claimDailyReward(wallet: string, cardId: string) {
  // 1. Check eligibility (cooldown, requirements)
  const { data: eligibility } = await supabase
    .rpc('check_reward_eligibility', {
      p_card_id: cardId,
      p_wallet_address: wallet,
      p_discord_id: null
    });
  
  if (!eligibility.eligible) {
    throw new Error(eligibility.reason);
  }
  
  // 2. Generate unique claim ID
  const claimId = crypto.randomUUID();
  
  // 3. Award LP via Railway
  const result = await awardLP({
    wallet_address: wallet,
    amount: eligibility.lp_amount,
    reward_type: 'daily_claim',
    reward_card_id: cardId,
    reward_card_title: 'Daily Login Bonus',
    claim_id: claimId
  });
  
  if (!result.success && result.error !== 'already_processed') {
    throw new Error(result.message);
  }
  
  // 4. Record claim in local DB
  await supabase.from('reward_claims').insert({
    id: claimId,
    card_id: cardId,
    wallet_address: wallet,
    lp_awarded: eligibility.lp_amount,
    claimed_at: new Date().toISOString(),
    next_claim_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
  });
  
  return {
    success: true,
    lp_awarded: eligibility.lp_amount,
    new_balance: result.new_balance
  };
}
```

### Example 2: NFT Mint with LP

```typescript
import { useLPMint } from '@/hooks/useLPMint';
import { useWriteContract, useWaitForTransactionReceipt } from 'wagmi';

function MintWithLP({ collectionAddress, lpCost }: { collectionAddress: string; lpCost: number }) {
  const { initiatePurchase, confirmPurchase, cancelPurchase, status } = useLPMint();
  const { writeContractAsync } = useWriteContract();
  
  const handleMint = async () => {
    // Phase 1: Reserve LP
    const initResponse = await initiatePurchase({
      walletAddress: userWallet,
      amount: lpCost,
      collectionAddress,
      collectionName: 'My NFT Collection',
    });
    
    if (!initResponse) {
      toast.error('Failed to reserve LP');
      return;
    }
    
    try {
      // Phase 2: Mint on-chain
      const txHash = await writeContractAsync({
        address: collectionAddress,
        abi: NFT_ABI,
        functionName: 'mint',
        args: [userWallet, 1]
      });
      
      // Wait for confirmation
      await waitForTransactionReceipt({ hash: txHash });
      
      // Phase 3: Confirm LP deduction
      const confirmResult = await confirmPurchase(txHash);
      
      if (confirmResult) {
        toast.success(`Minted! ${lpCost} LP deducted. New balance: ${confirmResult.new_balance}`);
      }
    } catch (error) {
      // Phase 3 (alternative): Cancel reservation
      await cancelPurchase('Mint transaction failed');
      toast.error('Mint failed. LP not deducted.');
    }
  };
  
  return (
    <button onClick={handleMint} disabled={status.state !== 'idle'}>
      {status.state === 'initiating' && 'Reserving LP...'}
      {status.state === 'awaiting-tx' && 'Minting...'}
      {status.state === 'confirming' && 'Confirming...'}
      {status.state === 'idle' && `Mint for ${lpCost} LP`}
    </button>
  );
}
```

### Example 3: LP Migration to Tokens

```typescript
import { requestMigrationSignature, confirmMigrationClaim } from '@/hooks/useLPMigration';
import { useSignMessage, useWriteContract } from 'wagmi';

function LPMigration({ lpAmount, chain }: { lpAmount: number; chain: 'gravity' | 'monad' }) {
  const { signMessageAsync } = useSignMessage();
  const { writeContractAsync } = useWriteContract();
  const [status, setStatus] = useState<'idle' | 'signing' | 'claiming' | 'confirming' | 'success'>('idle');
  
  const handleMigrate = async () => {
    try {
      // Step 1: Get oracle signature (reserves LP)
      setStatus('signing');
      const signData = await requestMigrationSignature(
        userWallet,
        lpAmount,
        chain,
        signMessageAsync
      );
      
      // Step 2: Claim on-chain
      setStatus('claiming');
      const txHash = await writeContractAsync({
        address: signData.contract_address,
        abi: MIGRATION_ABI,
        functionName: 'claim',
        args: [
          signData.lp_amount_wei,
          signData.nonce,
          signData.deadline,
          signData.signed_rate,
          signData.signature
        ]
      });
      
      // Wait for confirmation
      await waitForTransactionReceipt({ hash: txHash });
      
      // Step 3: Confirm migration (burns LP)
      setStatus('confirming');
      await confirmMigrationClaim(
        userWallet,
        signData.nonce,
        txHash
      );
      
      setStatus('success');
      toast.success(`Migrated ${lpAmount} LP to ${signData.tokens_expected} tokens!`);
      
    } catch (error) {
      console.error('Migration failed:', error);
      toast.error(error.message || 'Migration failed');
      setStatus('idle');
    }
  };
  
  return (
    <button onClick={handleMigrate} disabled={status !== 'idle'}>
      {status === 'idle' && `Migrate ${lpAmount} LP`}
      {status === 'signing' && 'Sign message...'}
      {status === 'claiming' && 'Claiming tokens...'}
      {status === 'confirming' && 'Confirming...'}
      {status === 'success' && 'Success!'}
    </button>
  );
}
```

---

## Monitoring & Debugging

### Check LP Balance Sync

```typescript
// Compare Railway vs Local
const railwayBalance = await fetch(
  `https://lumio-bot-production.up.railway.app/api/lp-purchase/balance/${wallet}`
).then(r => r.json());

const { data: localBalance } = await supabase
  .from('lp_balances')
  .select('balance')
  .eq('user_wallet', wallet)
  .single();

console.log('Railway:', railwayBalance.balance);
console.log('Local:', localBalance?.balance);
console.log('Synced:', railwayBalance.balance === localBalance?.balance);
```

### Debug Migration Claims

```typescript
// Admin endpoint (requires x-admin-key header)
const debug = await fetch(
  `https://project-id.supabase.co/functions/v1/lp-migration-oracle?action=debug`,
  {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-admin-key': ADMIN_API_KEY
    },
    body: JSON.stringify({
      wallet: '0x123...',
      nonce: '123',
      listClaims: true
    })
  }
).then(r => r.json());

console.log('Claims:', debug.claim);
console.log('Transactions:', debug.transactions);
console.log('Balance:', debug.balance);
console.log('Burns:', debug.burns);
```

### View Purchase History

```typescript
const history = await fetch(
  `https://lumio-bot-production.up.railway.app/api/lp-purchase/history/${wallet}?limit=50`
).then(r => r.json());

console.log('Total purchases:', history.total);
history.purchases.forEach(p => {
  console.log(`${p.status} - ${p.amount} LP - ${p.item_name} - ${p.created_at}`);
});
```

### View Award History

```typescript
const awards = await fetch(
  `https://lumio-bot-production.up.railway.app/api/lp/award-history/${wallet}?limit=50`
).then(r => r.json());

console.log('Total awards:', awards.total);
awards.awards.forEach(a => {
  console.log(`${a.amount} LP - ${a.reward_card_title} - ${a.created_at}`);
});
```

---

## Security Considerations

### 1. Admin Endpoints

**Protected endpoints** (require `x-admin-key`):
- `POST /api/lp/burn`
- `POST /api/lp-purchase/refund`
- `POST /lp-migration-oracle?action=debug`

**Never expose** `ADMIN_API_KEY` in frontend code.

### 2. Signature Verification

LP migration uses **EIP-191 signatures** to prevent unauthorized claims:

```typescript
// Oracle signs: keccak256(wallet, lpAmount, nonce, deadline, signedRate, chainId, contractAddress)
const messageHash = ethers.solidityPackedKeccak256(
  ["address", "uint256", "uint256", "uint256", "uint256", "uint256", "address"],
  [wallet, lpAmountWei, nonce, deadline, signedRate, chainId, contractAddress]
);
const signature = await signer.signMessage(ethers.getBytes(messageHash));
```

Contract verifies signature matches `oracleSigner` address.

### 3. Nonce Management

- Each wallet has an **incrementing nonce** on-chain
- Prevents replay attacks
- Nonce only increments after successful claim
- Retries use same nonce (safe to retry)

### 4. Deadline Enforcement

- Signatures expire after **30 minutes** (configurable)
- Contract enforces `maxDeadlineDuration` (default 7 days)
- Prevents stale signatures from being used

### 5. Rate Limiting

- `/sign` endpoint: **5 requests per 60 seconds** per wallet
- Prevents signature farming
- Implemented in edge function

---

## Troubleshooting

### Issue: "LP balance service unavailable"

**Cause**: Railway API is unreachable

**Solution**:
1. Check Railway service status
2. Verify `LP_PURCHASE_API_BASE` environment variable
3. Check network connectivity
4. Retry after a few seconds

### Issue: "Insufficient LP. Available: X"

**Cause**: User doesn't have enough LP or has pending reservations

**Solution**:
1. Check Railway balance: `GET /api/lp-purchase/balance/:wallet`
2. Check pending transactions: `GET /api/lp-purchase/history/:wallet?status=pending`
3. Cancel stale pending transactions
4. Wait for reservations to expire (30 minutes)

### Issue: "Claim would revert on-chain"

**Cause**: Contract configuration mismatch

**Common reasons**:
- Contract is paused
- `exchangeRate` is 0 or mismatched
- `oracleSigner` doesn't match edge function signer
- Contract has insufficient token balance

**Solution**:
1. Check contract state: `paused()`, `exchangeRate()`, `oracleSigner()`
2. Update `lp_migration_config` table to match contract
3. Fund migration contract with tokens
4. Unpause contract if needed

### Issue: "Challenge already used"

**Cause**: Challenge was consumed by a previous request

**Solution**:
1. Request a new challenge: `GET /lp-migration-oracle?action=challenge`
2. Sign the new challenge message
3. Submit with new signature

### Issue: "Transaction not found yet"

**Cause**: On-chain transaction hasn't been mined

**Solution**:
1. Wait a few seconds
2. Retry confirmation
3. Check transaction status on block explorer

---

## Summary

### LP Awarding (Earning)
- **Rewards**: `POST /api/lp/award` (idempotent with `claim_id`)
- **Swaps/Bridges**: Automatic via `swapBridgeRewards.ts`
- **NFT Creation**: Configured per collection

### LP Spending (Two-Phase)
1. **Initiate**: `POST /api/lp-purchase/initiate` (reserve)
2. **On-chain transaction**
3. **Confirm**: `POST /api/lp-purchase/confirm` (deduct) OR **Cancel**: `POST /api/lp-purchase/cancel` (release)

### LP Burning (Permanent)
- **Migration**: LP → Tokens via `lp-migration-oracle`
- **Burn API**: `POST /api/lp/burn` (admin only)
- **Audit**: Recorded in `lp_burns` table

### Key Principles
1. **Railway is source of truth** for balances
2. **Two-phase commit** for spending
3. **Idempotency keys** for awarding
4. **Signature verification** for migrations
5. **Local cache** syncs from Railway

---

## Files Reference

### Frontend
- `src/services/lpPurchaseApi.ts` - Railway API client
- `src/hooks/useLPMint.ts` - LP spending flow
- `src/hooks/useLPMigration.ts` - LP migration flow
- `src/hooks/useRewards.ts` - Rewards system
- `src/lib/swapBridgeRewards.ts` - Swap/bridge rewards

### Backend
- `supabase/functions/lp-migration-oracle/index.ts` - Migration oracle

### Database
- `lp_balances` - Balance cache
- `lp_transactions` - Transaction history
- `lp_migration_claims` - Migration claims
- `lp_burns` - Burn audit
- `reward_claims` - Reward history

---

**Last Updated**: 2024-01-01  
**Version**: 1.0  
**Author**: LUMIO Gravity Forge Team
