# Marketplace Data Structure Documentation

## Overview
This document explains how marketplace listings are stored and tracked in the database, including the relationship between NFT ownership, escrow, and seller information.

---

## Database Tables

### `marketplace_items`
Primary table for tracking all marketplace listings (both fixed-price and auctions).

#### Schema

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key |
| `nft_id` | UUID (nullable) | Reference to `nfts` table (may be NULL) |
| `seller_id` | UUID | **Actual seller's user ID** from `users` table |
| `seller_wallet_address` | TEXT | **Marketplace contract address (escrow)** |
| `price` | NUMERIC | Listing price in G tokens |
| `currency` | TEXT | Currency type (default: 'G') |
| `listing_type` | TEXT | 'fixed_price' or 'auction' |
| `is_active` | BOOLEAN | Whether listing is currently active |
| `created_at` | TIMESTAMP | When listing was created |
| `updated_at` | TIMESTAMP | Last update timestamp |
| `expires_at` | TIMESTAMP | Expiration time (optional) |
| **Auction Fields** | | |
| `auction_id` | BIGINT | Auction ID from smart contract |
| `start_price` | NUMERIC | Starting price for auction |
| `reserve_price` | NUMERIC | Minimum acceptable price |
| `auction_start_time` | TIMESTAMP | When auction starts |
| `auction_end_time` | TIMESTAMP | When auction ends |
| `highest_bid` | NUMERIC | Current highest bid amount |
| `highest_bidder_wallet` | TEXT | Wallet of highest bidder |
| **NFT Identification** | | |
| `token_id` | BIGINT | NFT token ID |
| `contract_address` | TEXT | NFT collection contract address |
| `transaction_hash` | TEXT | Blockchain transaction hash |
| **Sale Fields** | | |
| `buyer_id` | UUID | Buyer's user ID (when sold) |
| `sold_at` | TIMESTAMP | When NFT was sold |
| `platform_fee` | NUMERIC | Platform fee charged |

---

## Key Concepts

### 1. **Escrow System**

When an NFT is listed on the marketplace:

```
BEFORE LISTING:
- owner_address = User's wallet (e.g., 0xUSER123...)
- is_listed = false

AFTER LISTING (Escrow Transfer):
- owner_address = Marketplace contract (e.g., 0xMARKETPLACE...)
- is_listed = true
- seller_address = 0xUSER123... (stored in nft_metadata)
```

**Important:**
- `seller_wallet_address` in `marketplace_items` = Marketplace contract (escrow)
- `seller_id` in `marketplace_items` = Actual user who listed the NFT

### 2. **Seller Identification**

The system tracks sellers in TWO places:

1. **`marketplace_items.seller_id`** (UUID)
   - User's unique identifier in the `users` table
   - Used for: Commissions, analytics, seller dashboard

2. **`marketplace_items.seller_wallet_address`** (TEXT)
   - Marketplace contract address (escrow holder)
   - Used for: Blockchain verification, contract interactions

3. **`nft_metadata.seller_address`** (TEXT)
   - Original owner's wallet before listing
   - Used for: Tracking history, seller lookups

---

## Data Flow

### Listing an NFT

```mermaid
graph TD
    A[User clicks List NFT] --> B[Smart contract transfers NFT to escrow]
    B --> C[nft_metadata.owner_address = marketplace contract]
    C --> D[nft_metadata.is_listed = true]
    D --> E[Trigger: sync_marketplace_items fires]
    E --> F[Captures OLD.owner_address as seller]
    F --> G[Looks up seller_id from users table]
    G --> H[Inserts to marketplace_items]
    H --> I[seller_id = user UUID]
    H --> J[seller_wallet_address = marketplace contract]
```

### Purchase Flow

```mermaid
graph TD
    A[Buyer purchases NFT] --> B[Smart contract transfers from escrow]
    B --> C[nft_metadata.owner_address = buyer wallet]
    C --> D[nft_metadata.is_listed = false]
    D --> E[Trigger: marks marketplace_items.is_active = false]
    E --> F[Updates buyer_id and sold_at]
    F --> G[Records platform_fee]
```

---

## Automatic Synchronization

### Trigger: `sync_marketplace_items()`

Automatically fires when:
- `nft_metadata.is_listed` changes
- `nft_metadata.price` changes

**On List (is_listed → true):**
1. Captures `OLD.owner_address` as seller
2. Stores in `nft_metadata.seller_address`
3. Looks up `seller_id` from `users` table
4. Inserts/updates `marketplace_items` with:
   - `seller_id` = User UUID
   - `seller_wallet_address` = Marketplace contract
   - `is_active` = true

**On Delist (is_listed → false):**
1. Updates `marketplace_items.is_active` = false
2. Keeps historical data for analytics

---

## Query Examples

### Get Active Listings with Seller Info

```sql
SELECT 
  mi.id,
  mi.token_id,
  mi.contract_address,
  mi.price,
  mi.listing_type,
  u.wallet_address as seller_wallet,
  u.display_name as seller_name,
  nm.name as nft_name,
  nm.image_url
FROM marketplace_items mi
LEFT JOIN users u ON mi.seller_id = u.id
LEFT JOIN nft_metadata nm ON 
  mi.token_id = nm.token_id AND 
  mi.contract_address = nm.collection_address
WHERE mi.is_active = true
ORDER BY mi.created_at DESC;
```

### Get User's Active Listings

```sql
SELECT *
FROM marketplace_items
WHERE seller_id = 'USER_UUID_HERE'
AND is_active = true;
```

### Get Marketplace Escrow Holdings

```sql
SELECT 
  contract_address,
  COUNT(*) as active_listings,
  SUM(price) as total_value
FROM marketplace_items
WHERE is_active = true
GROUP BY contract_address;
```

---

## Historical Data

### Backfilled Listings

Listings that existed **before** this migration:
- ✅ `price`, `token_id`, `contract_address` populated
- ✅ `seller_wallet_address` = marketplace contract
- ⚠️ `seller_id` = NULL (no historical data)

Listings created **after** this migration:
- ✅ All fields properly populated
- ✅ `seller_id` correctly set from trigger

---

## Migration Details

### Migration: `20251103_sync_marketplace_items.sql`

**What it does:**
1. Adds `seller_address` column to `nft_metadata`
2. Makes `nft_id` nullable in `marketplace_items`
3. Creates trigger function `sync_marketplace_items()`
4. Backfills existing listings from `nft_metadata`
5. Sets up automatic sync for future listings

**Safe to run multiple times:**
- Uses `IF NOT EXISTS` and `ON CONFLICT` clauses
- Won't duplicate data

---

## Auction Support

The system supports auctions with these additional fields:

```sql
listing_type = 'auction'
auction_id = <contract_auction_id>
start_price = <minimum_starting_bid>
reserve_price = <minimum_acceptable_price>
auction_start_time = <when_bidding_opens>
auction_end_time = <when_bidding_closes>
highest_bid = <current_top_bid>
highest_bidder_wallet = <current_winner>
```

**To detect auctions in the trigger:**

Modify the trigger function to check auction-specific fields:

```sql
v_listing_type := CASE
  WHEN NEW.auction_end_time IS NOT NULL THEN 'auction'
  ELSE 'fixed_price'
END;
```

---

## Platform Fees

Platform fees are calculated and stored when a sale completes:

```sql
UPDATE marketplace_items
SET 
  buyer_id = <buyer_uuid>,
  sold_at = NOW(),
  platform_fee = price * 0.025, -- 2.5% example
  is_active = false
WHERE id = <listing_id>;
```

---

## Testing Checklist

### After Migration

- [ ] Check `marketplace_items` table populated
- [ ] Verify `SELECT COUNT(*) FROM marketplace_items WHERE is_active = true`
- [ ] Compare with `SELECT COUNT(*) FROM nft_metadata WHERE is_listed = true`
- [ ] List a new NFT → check `seller_id` is populated
- [ ] Delist an NFT → check `is_active` becomes false
- [ ] Purchase an NFT → check `buyer_id` and `sold_at` populated

### Queries to Run

```sql
-- Should match
SELECT COUNT(*) FROM marketplace_items WHERE is_active = true;
SELECT COUNT(*) FROM nft_metadata WHERE is_listed = true;

-- Check seller_id population
SELECT 
  COUNT(*) as total,
  COUNT(seller_id) as with_seller_id,
  COUNT(*) - COUNT(seller_id) as missing_seller_id
FROM marketplace_items
WHERE is_active = true;

-- View recent listings
SELECT * FROM marketplace_items 
WHERE is_active = true 
ORDER BY created_at DESC 
LIMIT 10;
```

---

## Troubleshooting

### Issue: seller_id is NULL

**Cause:** User not registered in `users` table

**Solution:**
```sql
-- Check if user exists
SELECT id FROM users WHERE LOWER(wallet_address) = LOWER('0xWALLET...');

-- If not, user needs to connect wallet and register
```

### Issue: Duplicate listings

**Cause:** Unique constraint not working

**Solution:**
```sql
-- Check for duplicates
SELECT token_id, contract_address, COUNT(*)
FROM marketplace_items
WHERE is_active = true
GROUP BY token_id, contract_address
HAVING COUNT(*) > 1;

-- Fix manually
DELETE FROM marketplace_items
WHERE id NOT IN (
  SELECT MAX(id)
  FROM marketplace_items
  WHERE is_active = true
  GROUP BY token_id, contract_address
);
```

---

## Summary

✅ **seller_wallet_address** = Marketplace contract (escrow holder)  
✅ **seller_id** = Actual user UUID who listed the NFT  
✅ **nft_metadata.seller_address** = Original owner's wallet  
✅ Automatic synchronization via triggers  
✅ Supports both fixed-price and auction listings  
✅ Historical data preserved for analytics  

All new listings after migration will have complete seller tracking! 🚀
