# Database Audit & Critical Fixes for Launch

## 🚨 CRITICAL ISSUES FOUND

### **1. Activity Types Missing in Constraint**

**Problem:** `auction_completed` is used in queries but NOT in the activities table CHECK constraint!

**Current Constraint:**
```sql
CHECK (activity_type IN ('mint', 'list', 'sale', 'purchase', 'transfer', 'like', 'deploy', 'delist'));
```

**Used in Code:**
```sql
-- In 20251103_filter_verified_collections_stats.sql line 104:
WHERE a.activity_type IN ('sale', 'purchase', 'auction_completed')
```

**Impact:** ❌ Auction sales won't be counted in volume calculations!

---

### **2. Floor Price Cache - INSERT vs UPSERT Issue**

**Problem:** Trigger inserts NEW row every time floor price changes, causing:
- Massive table bloat
- Duplicate entries within same hour
- Slow queries
- Potential deadlocks

**Current Code (WRONG):**
```sql
-- In update_floor_price_on_listing():
INSERT INTO collection_floor_price_cache (collection_address, floor_price, timestamp)
VALUES (collection_address, new_floor_price, NOW());
```

**What Happens:**
- User lists NFT → INSERT row
- User changes price → INSERT row  
- Another user lists → INSERT row
- Result: 100s of rows per collection per hour!

**Should Be:**
- Hourly snapshot only (scheduled job) → INSERT
- Real-time listing changes → Don't insert, just recalculate on query

---

### **3. Missing Activity Triggers**

**✅ Covered:**
- List NFT (trigger exists)
- Sell NFT / Buy NFT (trigger exists)
- Transfer NFT (needs verification)

**❌ NOT Covered:**
- Delist NFT (no trigger)
- Auction Start (no trigger)
- Auction Bid (no trigger)
- Auction Complete (no trigger)
- Mint NFT (no trigger, likely handled in app)

---

### **4. Duplicate Activity Prevention**

**Problem:** No safeguards against duplicate activity inserts

**Missing:**
- Unique constraint on (transaction_hash, activity_type)
- Idempotency checks
- Race condition prevention

---

## ✅ WHAT'S WORKING

1. ✅ Sale/Purchase activities logged correctly
2. ✅ Listing activities logged
3. ✅ User-specific activity feeds
4. ✅ Collection volume tracking (once auction_completed is added)
5. ✅ Blockchain-based minted counts (recent fix)

---

## 🔧 REQUIRED FIXES

### **Fix 1: Add Missing Activity Types**
```sql
ALTER TABLE activities
DROP CONSTRAINT IF EXISTS activities_activity_type_check;

ALTER TABLE activities
ADD CONSTRAINT activities_activity_type_check 
CHECK (activity_type IN (
  'mint', 
  'list', 
  'delist',
  'sale', 
  'purchase', 
  'transfer', 
  'like', 
  'deploy',
  'auction_start',
  'auction_bid',
  'auction_completed'
));
```

### **Fix 2: Prevent Floor Price Trigger from Inserting**
```sql
-- REMOVE the INSERT from update_floor_price_on_listing()
-- Only hourly snapshot should INSERT
-- Real-time changes should be reflected in queries only
```

### **Fix 3: Add Delist Activity Trigger**
```sql
CREATE OR REPLACE FUNCTION log_marketplace_delist()
RETURNS TRIGGER AS $$
DECLARE
  user_id_val UUID;
  nft_data RECORD;
BEGIN
  SELECT id INTO user_id_val 
  FROM users 
  WHERE LOWER(wallet_address) = LOWER(NEW.owner_address);
  
  SELECT name, image_url INTO nft_data
  FROM nft_metadata
  WHERE LOWER(collection_address) = LOWER(NEW.collection_address)
  AND token_id = NEW.token_id;
  
  IF user_id_val IS NOT NULL AND NEW.is_listed = false AND OLD.is_listed = true THEN
    INSERT INTO activities (...)
    VALUES (..., 'delist', ...);
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_log_marketplace_delist
AFTER UPDATE OF is_listed ON nft_metadata
FOR EACH ROW
EXECUTE FUNCTION log_marketplace_delist();
```

### **Fix 4: Add Unique Constraint for Duplicate Prevention**
```sql
-- Add unique index on transaction hash + type to prevent duplicates
CREATE UNIQUE INDEX idx_activities_unique_tx 
ON activities(transaction_hash, activity_type, token_id, collection_address)
WHERE transaction_hash IS NOT NULL;
```

### **Fix 5: Add Auction Activity Triggers**
Need to check auction smart contract events and add triggers for:
- auction_start
- auction_bid
- auction_completed

---

## 📊 TESTING CHECKLIST

Before launch, test each flow:

### **User Lists NFT**
- [ ] Activity record created with type 'list'
- [ ] Floor price recalculated
- [ ] Appears in user's activity feed
- [ ] Appears in collection activity

### **User Delists NFT**
- [ ] Activity record created with type 'delist'
- [ ] Floor price recalculated
- [ ] Appears in user's activity feed

### **User Sells NFT**
- [ ] Seller gets activity type 'sale'
- [ ] Buyer gets activity type 'purchase'
- [ ] Both appear in respective feeds
- [ ] Collection volume updates
- [ ] Collection floor price updates

### **User Changes Price**
- [ ] Floor price recalculates
- [ ] No duplicate activity records
- [ ] No excessive floor_price_cache inserts

### **Auction Flow**
- [ ] Auction start logged
- [ ] Bids logged
- [ ] Completion logged
- [ ] Volume counted correctly

---

## 🎯 PRIORITY ORDER

1. **CRITICAL** - Add 'auction_completed' to activity types
2. **CRITICAL** - Fix floor price trigger (remove INSERT, keep hourly only)
3. **HIGH** - Add delist trigger
4. **HIGH** - Add duplicate prevention
5. **MEDIUM** - Add auction triggers
6. **LOW** - Add mint trigger (if needed)

---

## 📝 IMPLEMENTATION NOTES

- All fixes should be in ONE migration file
- Test on staging before production
- Consider adding monitoring for duplicate activities
- Set up alerts for failed activity inserts
- Document all activity types in code comments
