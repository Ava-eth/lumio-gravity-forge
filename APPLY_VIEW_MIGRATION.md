# Apply Enhanced View Migration

## Problem
The error `column nft_enriched_view.lumio_is_active does not exist` indicates that the enhanced view migration hasn't been applied to your hosted Supabase database.

## Solution: Manual Migration Steps

### 1. Open Supabase Dashboard
1. Go to https://supabase.com/dashboard
2. Select your project: **lumio-gravity-forge**
3. Navigate to **SQL Editor** (left sidebar)

### 2. Run the Migration Script
1. Click **New Query**
2. Copy the entire contents of `apply-enhanced-view.sql`
3. Paste into the SQL editor
4. Click **Run** (or press Ctrl+Enter / Cmd+Enter)

### 3. Verify the Migration
The script includes a verification query at the end:
```sql
SELECT 
  COUNT(*) as total_nfts,
  COUNT(lumio_marketplace_id) as lumio_listings,
  COUNT(external_marketplace_id) as external_listings
FROM nft_enriched_view;
```

Expected result:
- `total_nfts`: Should match row count in `nft_metadata` table (currently ~52)
- `lumio_listings`: Number of active Lumio Factory listings (currently 7-14)
- `external_listings`: Number of active OpenMarket listings (currently 8)

### 4. Refresh Your Application
After successful migration:
1. Reload your application (Ctrl+R / Cmd+R)
2. Check browser console - error should be gone
3. Homepage should now display Lumio Factory NFTs
4. Profile Listed tab should load instantly

## What This Migration Does

Creates `nft_enriched_view` with fields from BOTH marketplaces:

**Lumio Factory fields:**
- `lumio_marketplace_id`
- `lumio_marketplace_price`
- `lumio_listing_type`
- `lumio_seller_address`
- `lumio_is_active`

**External (OpenMarket) fields:**
- `external_marketplace_id`
- `external_marketplace_price`
- `external_listing_type`
- `external_seller_address`
- `external_is_active`

**Computed fields:**
- `has_active_listing` - TRUE if listed on ANY marketplace
- `active_marketplace` - 'lumio', 'external', or NULL
- `effective_price` - Prioritizes external > lumio > base price

## Troubleshooting

### If migration fails with "relation does not exist"
Check that these tables exist:
- `nft_metadata`
- `marketplace_items`
- `external_marketplace_items`

### If verification shows 0 nfts
The `nft_metadata` table is empty. Run sync operations:
1. Go to Profile page
2. Click the **Sync** button
3. Wait for NFTs to populate

### If Lumio listings still don't appear
Check `marketplace_items` table:
```sql
SELECT COUNT(*) FROM marketplace_items WHERE is_active = true;
```

If 0, you need to list NFTs through the Lumio Factory marketplace.

## Alternative: Supabase CLI Method

If you have Supabase CLI installed:

```bash
# Link to your project (first time only)
npx supabase link --project-ref YOUR_PROJECT_REF

# Apply migration
npx supabase db push

# Or apply specific file
psql $DATABASE_URL < apply-enhanced-view.sql
```

## Files Modified in This Fix
- `src/hooks/useAllMarketplaceListingsFast.ts` - Updated listings query to use view
- `src/hooks/useAllMarketplaceListingsFast.ts` - Updated auctions query to use view
- `src/hooks/useUserMarketplaceListings.ts` - Rewritten to use database instead of blockchain
- `apply-enhanced-view.sql` - Manual migration script (NEW)
