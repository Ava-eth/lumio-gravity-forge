# LP System - Quick Integration Guide

## For Use in Another Project

This guide shows how to integrate the LUMIO LP system into a new project.

---

## Prerequisites

1. **Railway API Access**: `https://lumio-bot-production.up.railway.app`
2. **Admin API Key**: For burn operations (optional)
3. **Wallet Addresses**: User wallet addresses (lowercase)

---

## 1. Award LP to Users

### Basic Award (Rewards, Achievements, etc.)

```typescript
async function awardLPToUser(
  walletAddress: string,
  amount: number,
  rewardType: string,
  rewardId: string,
  rewardTitle: string
) {
  const claimId = crypto.randomUUID(); // Idempotency key
  
  const response = await fetch('https://lumio-bot-production.up.railway.app/api/lp/award', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      wallet_address: walletAddress.toLowerCase(),
      amount: amount,
      reward_type: rewardType,
      reward_card_id: rewardId,
      reward_card_title: rewardTitle,
      claim_id: claimId
    })
  });
  
  const data = await response.json();
  
  if (response.status === 409) {
    // Already processed - not an error
    console.log('LP already awarded for this claim');
    return { success: true, alreadyProcessed: true };
  }
  
  if (!response.ok || !data.success) {
    throw new Error(data.message || 'Failed to award LP');
  }
  
  return {
    success: true,
    amount_awarded: data.amount_awarded,
    new_balance: data.new_balance
  };
}

// Usage
await awardLPToUser(
  '0x123...',
  100,
  'daily_login',
  'reward-123',
  'Daily Login Bonus'
);
```

### Key Points
- ✅ **Idempotent**: Same `claim_id` = no double-award
- ✅ **Safe to retry**: 409 status means already processed
- ✅ **No auth required**: Wallet address is the identifier

---

## 2. Spend LP (Two-Phase Commit)

### Phase 1: Initiate (Reserve LP)

```typescript
async function reserveLP(
  walletAddress: string,
  amount: number,
  itemId: string,
  itemName: string
) {
  const response = await fetch('https://lumio-bot-production.up.railway.app/api/lp-purchase/initiate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      wallet_address: walletAddress.toLowerCase(),
      amount: amount,
      purchase_type: 'nft',
      item_id: itemId,
      item_name: itemName
    })
  });
  
  const data = await response.json();
  
  if (!response.ok || !data.success) {
    throw new Error(data.message || 'Failed to reserve LP');
  }
  
  return {
    transaction_id: data.transaction_id,
    current_balance: data.current_balance,
    new_balance_after_confirm: data.new_balance_after_confirm
  };
}
```

### Phase 2a: Confirm (Deduct LP)

```typescript
async function confirmLPSpend(transactionId: string, onchainTxHash: string) {
  const response = await fetch('https://lumio-bot-production.up.railway.app/api/lp-purchase/confirm', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      transaction_id: transactionId,
      onchain_tx_hash: onchainTxHash
    })
  });
  
  const data = await response.json();
  
  if (!response.ok || !data.success) {
    throw new Error(data.message || 'Failed to confirm LP spend');
  }
  
  return {
    amount_deducted: data.amount_deducted,
    new_balance: data.new_balance
  };
}
```

### Phase 2b: Cancel (Release Reservation)

```typescript
async function cancelLPSpend(transactionId: string, reason: string) {
  const response = await fetch('https://lumio-bot-production.up.railway.app/api/lp-purchase/cancel', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      transaction_id: transactionId,
      reason: reason
    })
  });
  
  const data = await response.json();
  
  if (!response.ok || !data.success) {
    throw new Error(data.message || 'Failed to cancel LP spend');
  }
  
  return { success: true };
}
```

### Complete Flow

```typescript
async function purchaseWithLP(
  walletAddress: string,
  lpCost: number,
  itemId: string,
  itemName: string,
  onchainPurchaseFunction: () => Promise<string>
) {
  // Step 1: Reserve LP
  const reservation = await reserveLP(walletAddress, lpCost, itemId, itemName);
  
  try {
    // Step 2: Execute on-chain transaction
    const txHash = await onchainPurchaseFunction();
    
    // Step 3: Confirm LP deduction
    const result = await confirmLPSpend(reservation.transaction_id, txHash);
    
    return {
      success: true,
      txHash,
      lp_deducted: result.amount_deducted,
      new_balance: result.new_balance
    };
  } catch (error) {
    // Step 3 (alternative): Cancel reservation
    await cancelLPSpend(reservation.transaction_id, error.message);
    
    throw new Error('Purchase failed. LP not deducted.');
  }
}

// Usage
await purchaseWithLP(
  '0x123...',
  100,
  'nft-collection-0xabc/token-1',
  'Cool NFT #1',
  async () => {
    // Your on-chain mint/purchase logic
    const tx = await contract.mint(wallet, 1);
    await tx.wait();
    return tx.hash;
  }
);
```

---

## 3. Check LP Balance

```typescript
async function getLPBalance(walletAddress: string) {
  const response = await fetch(
    `https://lumio-bot-production.up.railway.app/api/lp-purchase/balance/${walletAddress.toLowerCase()}`
  );
  
  const data = await response.json();
  
  if (!response.ok || !data.success) {
    throw new Error(data.message || 'Failed to fetch LP balance');
  }
  
  return {
    balance: data.balance,
    discord_id: data.discord_id,
    display_name: data.display_name,
    campaigns_completed: data.campaigns_completed
  };
}

// Usage
const balance = await getLPBalance('0x123...');
console.log(`LP Balance: ${balance.balance}`);
```

---

## 4. Burn LP (Admin Only)

```typescript
async function burnLP(
  walletAddress: string,
  amount: number,
  reason: string,
  adminApiKey: string
) {
  const response = await fetch('https://lumio-bot-production.up.railway.app/api/lp/burn', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-admin-key': adminApiKey
    },
    body: JSON.stringify({
      wallet_address: walletAddress.toLowerCase(),
      amount: amount,
      reason: reason
    })
  });
  
  const data = await response.json();
  
  if (!response.ok || !data.success) {
    throw new Error(data.message || 'Failed to burn LP');
  }
  
  return {
    amount_burned: data.amount_burned,
    new_balance: data.new_balance
  };
}

// Usage (requires admin key)
await burnLP('0x123...', 1000, 'migration:claim-456', process.env.ADMIN_API_KEY);
```

---

## 5. View Transaction History

### Purchase History

```typescript
async function getPurchaseHistory(walletAddress: string, limit: number = 50) {
  const response = await fetch(
    `https://lumio-bot-production.up.railway.app/api/lp-purchase/history/${walletAddress.toLowerCase()}?limit=${limit}`
  );
  
  const data = await response.json();
  
  if (!response.ok || !data.success) {
    throw new Error(data.message || 'Failed to fetch purchase history');
  }
  
  return {
    purchases: data.purchases,
    total: data.total
  };
}
```

### Award History

```typescript
async function getAwardHistory(walletAddress: string, limit: number = 50) {
  const response = await fetch(
    `https://lumio-bot-production.up.railway.app/api/lp/award-history/${walletAddress.toLowerCase()}?limit=${limit}`
  );
  
  const data = await response.json();
  
  if (!response.ok || !data.success) {
    throw new Error(data.message || 'Failed to fetch award history');
  }
  
  return {
    awards: data.awards,
    total: data.total
  };
}
```

---

## Error Handling

```typescript
async function safeAwardLP(wallet: string, amount: number, claimId: string) {
  try {
    const result = await awardLPToUser(wallet, amount, 'reward', claimId, 'Reward');
    
    if (result.alreadyProcessed) {
      console.log('LP already awarded - skipping');
      return { success: true, skipped: true };
    }
    
    return result;
  } catch (error) {
    if (error.message.includes('insufficient')) {
      console.error('User has insufficient LP');
      return { success: false, reason: 'insufficient_balance' };
    }
    
    if (error.message.includes('unavailable')) {
      console.error('LP service temporarily unavailable');
      return { success: false, reason: 'service_unavailable' };
    }
    
    throw error;
  }
}
```

---

## Best Practices

### ✅ DO

1. **Always use two-phase commit for spending**
   ```typescript
   const reservation = await reserveLP(...);
   try {
     const tx = await onChainAction();
     await confirmLPSpend(reservation.transaction_id, tx);
   } catch {
     await cancelLPSpend(reservation.transaction_id);
   }
   ```

2. **Use idempotency keys for awarding**
   ```typescript
   const claimId = crypto.randomUUID();
   await awardLP({ ..., claim_id: claimId });
   ```

3. **Handle 409 conflicts gracefully**
   ```typescript
   if (response.status === 409) {
     return { success: true, alreadyProcessed: true };
   }
   ```

4. **Lowercase wallet addresses**
   ```typescript
   wallet_address: walletAddress.toLowerCase()
   ```

### ❌ DON'T

1. **Never deduct LP before on-chain success**
   ```typescript
   // ❌ WRONG
   await deductLP(wallet, amount);
   await onChainTx(); // What if this fails?
   ```

2. **Never generate new claim IDs on retry**
   ```typescript
   // ❌ WRONG - Double-award on retry
   await awardLP({ claim_id: crypto.randomUUID() });
   ```

3. **Never expose admin API key in frontend**
   ```typescript
   // ❌ WRONG
   const ADMIN_KEY = 'secret-key'; // In frontend code
   ```

---

## React Hook Example

```typescript
import { useState } from 'react';

export function useLPPurchase() {
  const [status, setStatus] = useState<'idle' | 'reserving' | 'executing' | 'confirming'>('idle');
  const [transactionId, setTransactionId] = useState<string | null>(null);
  
  const purchase = async (
    wallet: string,
    amount: number,
    itemId: string,
    itemName: string,
    onchainAction: () => Promise<string>
  ) => {
    setStatus('reserving');
    
    // Reserve LP
    const reservation = await reserveLP(wallet, amount, itemId, itemName);
    setTransactionId(reservation.transaction_id);
    
    try {
      setStatus('executing');
      const txHash = await onchainAction();
      
      setStatus('confirming');
      const result = await confirmLPSpend(reservation.transaction_id, txHash);
      
      setStatus('idle');
      setTransactionId(null);
      
      return { success: true, ...result };
    } catch (error) {
      await cancelLPSpend(reservation.transaction_id, error.message);
      setStatus('idle');
      setTransactionId(null);
      throw error;
    }
  };
  
  return { purchase, status, transactionId };
}
```

---

## Summary

### Award LP
```typescript
POST /api/lp/award
{ wallet_address, amount, reward_type, reward_card_id, reward_card_title, claim_id }
```

### Spend LP (Two-Phase)
```typescript
// 1. Reserve
POST /api/lp-purchase/initiate
{ wallet_address, amount, purchase_type, item_id, item_name }

// 2a. Confirm (deduct)
POST /api/lp-purchase/confirm
{ transaction_id, onchain_tx_hash }

// 2b. Cancel (release)
POST /api/lp-purchase/cancel
{ transaction_id, reason }
```

### Check Balance
```typescript
GET /api/lp-purchase/balance/:wallet
```

### Burn LP (Admin)
```typescript
POST /api/lp/burn
Headers: { 'x-admin-key': ADMIN_API_KEY }
{ wallet_address, amount, reason }
```

---

**Ready to integrate!** Copy the functions above into your project and start awarding/spending LP.
