# Lumio NFT Marketplace Whitelist Management System

## Overview

The Lumio NFT marketplace has a dual-layer whitelist system that works at both the **blockchain (smart contract)** and **database (Supabase)** levels to control who can mint NFTs from collections.

---

## Architecture

### Layer 1: Smart Contract (On-Chain)

**Contract:** `NFTCollectionFactory.sol`

#### State Variables
```solidity
// Line 305
bool public whitelistEnabled;  // Toggle to enable/disable whitelist requirement

// Line 312
mapping(address => bool) public whitelist;  // Maps wallet addresses to whitelist status
```

#### Key Functions

1. **toggleWhitelist(bool enabled)** - Line 477
   - Called by collection owner
   - Enables/disables whitelist requirement for the collection
   - Emits `WhitelistStateUpdated(bool enabled)` event

2. **updateWhitelist(address account, bool allowed)** - Line 485
   - Called by collection owner
   - Adds or removes individual wallet addresses from the whitelist
   - Emits `WhitelistUpdated(address indexed account, bool whitelisted)` event

#### Mint Function Check - Line 372
```solidity
if (whitelistEnabled && !whitelist[msg.sender]) {
    revert NotWhitelisted();
}
```
- When `whitelistEnabled = true`, only addresses in the `whitelist` mapping can mint
- If address is not whitelisted and whitelist is enabled, transaction reverts with `NotWhitelisted()` error

---

### Layer 2: Database (Off-Chain)

**Table:** `contract_whitelist` (Supabase PostgreSQL)

#### Schema
```sql
CREATE TABLE public.contract_whitelist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_address TEXT NOT NULL,
  wallet_address TEXT NOT NULL,
  added_by_wallet TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(contract_address, wallet_address)
);
```

#### Columns
- **id**: Unique identifier for each whitelist entry
- **contract_address**: The NFT collection contract address
- **wallet_address**: The whitelisted wallet address
- **added_by_wallet**: The address of who added this entry (for audit trail)
- **created_at**: Timestamp of when the address was whitelisted

#### Row Level Security (RLS) Policies

1. **Select Policy** - Everyone can view whitelist entries
   ```sql
   USING (true);
   ```

2. **Insert Policy** - Only contract owners can add addresses
   ```sql
   WITH CHECK (
     EXISTS (
       SELECT 1 FROM user_contracts uc
       JOIN users u ON uc.user_id = u.id
       WHERE uc.contract_address = contract_whitelist.contract_address
       AND u.wallet_address = added_by_wallet
     )
   );
   ```

3. **Delete Policy** - Only contract owners can remove addresses
   ```sql
   USING (
     EXISTS (
       SELECT 1 FROM user_contracts uc
       JOIN users u ON uc.user_id = u.id
       WHERE uc.contract_address = contract_whitelist.contract_address
       AND u.wallet_address = current_setting('request.jwt.claim.wallet_address', true)
     )
   );
   ```

#### Helper Function
```sql
CREATE OR REPLACE FUNCTION public.is_wallet_whitelisted(contract_addr text, wallet_addr text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM contract_whitelist
    WHERE contract_address = contract_addr
    AND wallet_address = wallet_addr
  );
END;
$$;
```

---

## Frontend UI Components

### 1. **CollectionAdminPanel.tsx**
**Location:** `src/components/profile/CollectionAdminPanel.tsx`

**Purpose:** Allows collection owners to manage whitelist settings

**Key Features:**
- **Toggle Whitelist Switch** - Line 136
  - Calls `toggleWhitelist({ collectionAddress, enabled })`
  - Triggers blockchain transaction to set `whitelistEnabled`

- **Whitelist Address Input** - Line 26
  - Single address input field for adding/removing addresses
  - Calls `updateWhitelist()` hook function

**Usage:**
```tsx
// Enable/disable whitelist
<Switch 
  checked={whitelistEnabled} 
  onCheckedChange={enabled => toggleWhitelist({
    collectionAddress,
    enabled
  })} 
/>

// Add address to whitelist
updateWhitelist({
  collectionAddress,
  account: whitelistAddress,
  allowed: true
});

// Remove address from whitelist
updateWhitelist({
  collectionAddress,
  account: whitelistAddress,
  allowed: false
});
```

### 2. **ContractWhitelistManager.tsx**
**Location:** `src/components/profile/ContractWhitelistManager.tsx`

**Purpose:** Comprehensive whitelist management interface

**Key Features:**

1. **Add Single Address** - Line 48
   - Validates Ethereum address format (`0x[a-fA-F0-9]{40}`)
   - Inserts into `contract_whitelist` table
   - Only contract owner can add (RLS enforced)

2. **Bulk Add (CSV)** - Line 97
   - Accepts comma or newline separated addresses
   - Validates all addresses before batch insert
   - Creates multiple `contract_whitelist` entries in one operation

3. **View Whitelist** - Line 168
   - Fetches all entries for the collection
   - Shows wallet address and date added
   - Displays total count

4. **Remove Address** - Line 153
   - Deletes entry from `contract_whitelist`
   - Only contract owner can delete (RLS enforced)

**UI Flow:**
```tsx
// Fetch whitelist
fetchWhitelist() // Queries contract_whitelist table

// Add single address
addSingleAddress() // Validates & inserts to Supabase

// Add bulk addresses
addBulkAddresses() // Parses CSV & batch insert

// Remove address
removeAddress(id) // Delete from Supabase
```

---

## React Hooks

### useNFTCollection.ts
**Location:** `src/hooks/useNFTCollection.ts`

#### Reading Whitelist State

```typescript
// Line 147 - Read if whitelist is enabled
const { data: whitelistEnabled } = useReadContract({
  address: contractAddr,
  abi: NFT_COLLECTION_ABI,
  functionName: 'whitelistEnabled',
  query: { enabled }
});

// Line 154 - Check if current user is whitelisted
const { data: isWhitelisted } = useReadContract({
  address: contractAddr,
  abi: NFT_COLLECTION_ABI,
  functionName: 'whitelist',
  args: address ? [address] : undefined,
  query: { enabled: enabled && !!address }
});
```

#### Writing Whitelist State

1. **toggleWhitelist(params)** - Line 308
   ```typescript
   writeContract({
     functionName: 'toggleWhitelist',
     args: [params.enabled]
   });
   ```
   - Calls `toggleWhitelist(bool)` on smart contract
   - Updates `whitelistEnabled` state

2. **updateWhitelist(params)** - Line 325
   ```typescript
   writeContract({
     functionName: 'updateWhitelist',
     args: [params.account, params.allowed]
   });
   ```
   - Calls `updateWhitelist(address, bool)` on smart contract
   - Updates individual address whitelist status

#### Return Values
```typescript
return {
  whitelistEnabled: Boolean(whitelistEnabled),
  isWhitelisted: Boolean(isWhitelisted),
  toggleWhitelist,
  updateWhitelist,
  // ... other properties
}
```

---

## Minting Flow

### When a User Tries to Mint

```
User clicks "Mint"
  ↓
Check: Is whitelist enabled? (from smart contract)
  ├─ NO → User can mint
  └─ YES → Check: Is user whitelisted?
            ├─ YES → User can mint
            └─ NO → Show error "Not Whitelisted"
```

### UI Display in Minting Interfaces

**Files:** 
- `CollectionMintingInterface.tsx` (Creator collections)
- `PublicCollectionMintInterface.tsx` (Public collections)

```typescript
// Show whitelist badge if enabled
{whitelistEnabled && (
  <Badge variant={isWhitelisted ? "default" : "destructive"}>
    Whitelist
  </Badge>
)}

// Disable mint button if whitelist enabled and user not whitelisted
{(whitelistEnabled && !isWhitelisted) ? (
  <div>"You're Not Whitelisted"</div>
) : (
  <MintButton />
)}
```

---

## Data Flow Diagram

```
┌─────────────────────────────────────────────────────────┐
│          COLLECTION OWNER (Admin)                       │
└──────────────────┬──────────────────────────────────────┘
                   │
        ┌──────────┴──────────┐
        ↓                     ↓
   CollectionAdminPanel   ContractWhitelistManager
        │                     │
   ┌────┴─────┐          ┌────┴─────────────────┐
   ↓          ↓          ↓                     ↓
Toggle   Update      Add Single          Bulk Add
Whitelist Whitelist  Address             (CSV)
   │          │          │                    │
   └─────┬────┴──────────┴────────────────────┘
         │
         ↓
    ┌─────────────────────────────────────────┐
    │    Smart Contract (NFTCollectionFactory) │
    │    - toggleWhitelist(bool)              │
    │    - updateWhitelist(address, bool)     │
    └─────────────┬───────────────────────────┘
                  │
                  ├─────────────────────────────────────┐
                  ↓                                     ↓
         ┌─────────────────┐              ┌──────────────────────┐
         │  Blockchain     │              │  Supabase Database   │
         │  - whitelist{}  │              │  - contract_whitelist│
         │  - whitelistEnab│              │    table             │
         └─────────────────┘              └──────────────────────┘
                  │
                  ↓
         ┌──────────────────┐
         │  User Mints NFT  │
         │  - Check enabled │
         │  - Check address │
         │  - Revert or OK  │
         └──────────────────┘
```

---

## Key Differences: On-Chain vs Off-Chain

| Aspect | Smart Contract | Database |
|--------|---------------|----------|
| **Storage** | Blockchain (permanent) | Supabase (mutable) |
| **Purpose** | Enforce mint restrictions | UI & audit trail |
| **Authority** | Immutable code | Admin controlled |
| **Speed** | Slow (transaction) | Fast (instant) |
| **Cost** | Gas fees | Cheap (database) |
| **Real-time** | Delayed (block time) | Instant |
| **Used By** | Mint function | Frontend UI |

---

## Security Considerations

### 1. **RLS Policies**
- Only contract owners can add/remove addresses
- Based on `user_contracts` and `users` table relationships
- Frontend should trust backend RLS enforcement

### 2. **Address Validation**
- Frontend validates Ethereum address format: `0x[a-fA-F0-9]{40}`
- Database accepts any text (no server-side validation)
- Smart contract only reads blockchain state

### 3. **Blockchain Enforcement**
- Ultimate authority is the smart contract
- Cannot be bypassed through database manipulation
- User pays gas to update smart contract state

### 4. **Audit Trail**
- `added_by_wallet` field tracks who added each address
- `created_at` timestamp for when address was whitelisted
- Useful for debugging and audit purposes

---

## Common Workflows

### Workflow 1: Enable Whitelist for Collection
```
1. Owner opens CollectionAdminPanel
2. Toggles "Enable Whitelist" switch
3. System calls toggleWhitelist(true) on smart contract
4. Transaction confirmed on blockchain
5. whitelistEnabled = true
6. Now only whitelisted users can mint
```

### Workflow 2: Add Single Address to Whitelist
```
1. Owner opens ContractWhitelistManager
2. Enters wallet address in "Add Single Address" field
3. Clicks "Add" button
4. Frontend validates address format
5. System inserts to contract_whitelist table in Supabase
6. Smart contract updateWhitelist() is called
7. User can now mint from collection
```

### Workflow 3: Bulk Import Addresses
```
1. Owner opens ContractWhitelistManager
2. Pastes CSV of addresses:
   0x123...
   0x456...
   0x789...
3. Clicks "Add Bulk Addresses"
4. Frontend validates all addresses
5. System inserts all records to Supabase
6. Smart contract is updated for each address
7. All addresses can now mint
```

### Workflow 4: Remove Address from Whitelist
```
1. Owner views whitelist list in ContractWhitelistManager
2. Clicks delete button (trash icon) next to address
3. System deletes from contract_whitelist table
4. Smart contract updateWhitelist(address, false) is called
5. User can no longer mint from collection
```

### Workflow 5: User Attempting to Mint
```
1. User opens mint interface
2. System reads whitelistEnabled from smart contract
3. If true, checks if user address in whitelist mapping
4. Display badge showing whitelist status
5. If user not whitelisted:
   - Disable mint button
   - Show message "You're Not Whitelisted"
6. If user whitelisted:
   - Enable mint button
   - Allow transaction
```

---

## Performance Optimization

### Indexes
```sql
CREATE INDEX idx_contract_whitelist_contract ON contract_whitelist(contract_address);
CREATE INDEX idx_contract_whitelist_wallet ON contract_whitelist(wallet_address);
```
- Fast lookups by contract
- Fast lookups by wallet address

### Query Efficiency
- Whitelist checks are done on-chain (immutable)
- Database is used for UI and admin purposes only
- Reduces RPC calls and gas costs

---

## Troubleshooting

### Issue: User can't mint despite being whitelisted
**Possible Causes:**
1. Whitelist enabled but address not in smart contract
2. Wrong address format in database
3. Whitelist was disabled/re-enabled (clearing state)

**Solution:**
- Check `whitelist` mapping on smart contract
- Verify address format (lowercase 0x prefix)
- Re-add address to whitelist

### Issue: Adding address fails
**Possible Causes:**
1. Not collection owner (RLS policy rejected)
2. Invalid address format
3. Address already whitelisted (UNIQUE constraint)

**Solution:**
- Verify wallet is collection owner
- Use correct format: `0x` + 40 hex characters
- Remove existing entry first

### Issue: Whitelist toggle doesn't work
**Possible Causes:**
1. Not connected to correct chain
2. Not collection owner
3. Insufficient gas

**Solution:**
- Switch to Gravity Mainnet
- Verify ownership
- Increase gas price

---

## Related Files

### Smart Contracts
- `contracts/NFTCollectionFactory.sol` - Main collection contract

### Frontend Components
- `src/components/profile/CollectionAdminPanel.tsx` - Admin controls
- `src/components/profile/ContractWhitelistManager.tsx` - Whitelist UI
- `src/components/nft/CollectionMintingInterface.tsx` - Minting UI
- `src/components/nft/PublicCollectionMintInterface.tsx` - Public minting UI

### Hooks
- `src/hooks/useNFTCollection.ts` - Collection state & functions
- `src/hooks/useCollectionData.ts` - Collection data queries

### Database
- `supabase/migrations/20251007001611_*.sql` - Schema & RLS policies

---

## Future Enhancements

1. **Merkle Tree Whitelisting** - Reduce gas costs with cryptographic proofs
2. **Time-based Whitelist** - Whitelist active for specific duration
3. **Tier-based Whitelist** - Different whitelist tiers with benefits
4. **Snapshot Integration** - Import whitelists from Snapshot votes
5. **IPFS Whitelist** - Store large whitelists on IPFS
