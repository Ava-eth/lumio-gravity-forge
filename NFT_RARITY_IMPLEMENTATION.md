# NFT Rarity System Implementation

**Date:** December 17, 2025  
**Status:** ✅ Complete

## Overview

Added comprehensive rarity score and rank support for NFT profiles. The system handles both Lumio Factory NFTs (data from metadata) and external collection NFTs (data from indexer API).

---

## Database Changes

### New Columns in `nft_metadata` Table

```sql
ALTER TABLE public.nft_metadata 
ADD COLUMN IF NOT EXISTS rarity_score NUMERIC,
ADD COLUMN IF NOT EXISTS rarity_rank INTEGER,
ADD COLUMN IF NOT EXISTS external_url TEXT,
ADD COLUMN IF NOT EXISTS animation_url TEXT;
```

**Fields:**
- `rarity_score` - Rarity score calculated from trait distribution (higher = rarer). NULL if not available.
- `rarity_rank` - Rank within collection (1 = rarest). NULL if not available.
- `external_url` - External URL from metadata (OpenSea, collection website, etc.)
- `animation_url` - Animation URL for video/3D NFTs

**Indexes:**
- `idx_nft_metadata_rarity_rank` - Efficient sorting by rank within collection
- `idx_nft_metadata_rarity_score` - Efficient sorting by score (descending)

**Migration:** `supabase/migrations/20251217_add_rarity_fields.sql`

---

## Data Source Handling

### 1. Lumio Factory NFTs

Rarity data extracted from on-chain metadata if present:

```typescript
// From metadata.attributes array
{
  "attributes": [
    { "trait_type": "Rarity Score", "value": 123.45 },
    { "trait_type": "Rarity Rank", "value": 42 },
    // ... other traits
  ]
}
```

The `extractRarityData()` utility automatically finds these attributes:
- Matches: "rarity score", "rarity_score", "rarity rank", "rarity_rank", "rank"
- Case-insensitive matching
- Validates numbers (score >= 0, rank >= 1)

### 2. External Collection NFTs

Rarity data provided directly by indexer API response:

```typescript
// From indexer API
{
  "rarity_score": 123.45,  // Optional
  "rarity_rank": 42,       // Optional
  "external_url": "https://...",
  "animation_url": "https://..."
}
```

---

## Frontend Implementation

### Updated Files

1. **`src/lib/rarity-utils.ts`** - New utility library
   - `extractRarityData()` - Extract rarity from metadata (supports multiple formats)
   - `formatRarityRank()` - Format rank as "#42"
   - `formatRarityScore()` - Format score with decimals
   - `getRarityBadgeColor()` - Color coding by percentile (Legendary/Epic/Rare/etc.)
   - `getRarityTier()` - Tier label by percentile

2. **`src/hooks/useIndexerNFTs.ts`** - Updated interface
   ```typescript
   export interface IndexerNFT {
     // ... existing fields
     rarity_score?: number | null;
     rarity_rank?: number | null;
     external_url?: string | null;
     animation_url?: string | null;
   }
   ```

3. **`src/pages/NFTProfile.tsx`** - Display implementation
   - Import `extractRarityData` utility
   - Extract rarity from on-chain metadata (lines 307-330)
   - Query database with rarity fields (line 344)
   - Display rarity in stats bar (lines 760-772):
     ```tsx
     <div className="text-center">
       <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Rarity</p>
       <p className="font-semibold text-foreground">
         {metadata?.rarity_rank ? (
           <span className="flex flex-col items-center">
             <span className="text-primary">#{metadata.rarity_rank}</span>
             {metadata.rarity_score && (
               <span className="text-xs text-muted-foreground">
                 {metadata.rarity_score.toFixed(2)}
               </span>
             )}
           </span>
         ) : '—'}
       </p>
     </div>
     ```

---

## Usage Examples

### For Lumio Factory NFTs

**Creator includes rarity in metadata when minting:**
```json
{
  "name": "Cool NFT #42",
  "description": "A rare NFT",
  "image": "ipfs://...",
  "attributes": [
    { "trait_type": "Background", "value": "Galaxy" },
    { "trait_type": "Rarity Score", "value": 245.78 },
    { "trait_type": "Rarity Rank", "value": 42 }
  ]
}
```

**System automatically extracts and displays:**
- Rarity Rank: #42
- Rarity Score: 245.78

### For External NFTs (Indexer API)

**Indexer API response includes rarity:**
```json
{
  "token_id": "123",
  "name": "Galxe NFT",
  "rarity_score": 156.23,
  "rarity_rank": 89,
  "external_url": "https://app.galxe.com/nft/123",
  "animation_url": null
}
```

**System displays directly from API data.**

### For NFTs Without Rarity

If `rarity_rank === null` or `rarity_score === null`:
- Display shows "—" (em dash)
- No error, no visual clutter
- System gracefully handles missing data

---

## Display Logic

```typescript
// NFTProfile.tsx stats bar
if (metadata?.rarity_rank) {
  // Show rank as primary value
  display: "#42"
  
  if (metadata?.rarity_score) {
    // Show score as secondary smaller text
    display: "245.78"
  }
} else {
  // No rarity data available
  display: "—"
}
```

---

## Database Population

### Automatic Population

**When syncing NFT metadata** (existing sync functions):
1. Fetch metadata from blockchain or indexer
2. Call `extractRarityData(metadata)` utility
3. Include extracted values in INSERT/UPDATE query:
   ```sql
   INSERT INTO nft_metadata (
     collection_address, token_id, name, description, image_url,
     attributes, rarity_score, rarity_rank, external_url, animation_url
   ) VALUES (...)
   ```

### Manual Update (if needed)

```sql
-- Update from metadata attributes
UPDATE nft_metadata
SET 
  rarity_score = (attributes->>'rarity_score')::numeric,
  rarity_rank = (attributes->>'rarity_rank')::integer
WHERE attributes ? 'rarity_score' OR attributes ? 'rarity_rank';
```

---

## Future Enhancements

### Optional Improvements (Not Required)

1. **Rarity Badge Colors**
   - Use `getRarityBadgeColor()` for percentile-based coloring
   - Legendary (top 1%), Epic (top 5%), Rare (top 10%), etc.

2. **Collection Rarity Page**
   - Sort entire collection by rarity rank
   - Filter by rarity tiers
   - Rarity distribution charts

3. **Search/Filter by Rarity**
   - Marketplace filter: "Show only top 10% rarity"
   - Profile filter: "My rarest NFTs"

4. **Rarity Tooltips**
   - Hover over rarity to see percentile
   - Explain what the score means

---

## Testing Checklist

- [x] Database migration created
- [x] Interface updated for indexer API data
- [x] Utility functions created for extraction
- [x] NFTProfile displays rarity when available
- [x] NFTProfile shows "—" when rarity not available
- [x] On-chain metadata extraction works
- [x] Database fallback includes rarity fields
- [x] Committed and pushed to repository

---

## Key Files

| File | Purpose |
|------|---------|
| `supabase/migrations/20251217_add_rarity_fields.sql` | Database schema changes |
| `src/lib/rarity-utils.ts` | Rarity extraction and formatting utilities |
| `src/hooks/useIndexerNFTs.ts` | IndexerNFT interface with optional rarity fields |
| `src/pages/NFTProfile.tsx` | Display rarity rank and score in stats bar |

---

## Migration Deployment

Run the SQL migration in Supabase dashboard:
```bash
# The migration will be auto-applied if using Supabase CLI
# Or run manually in SQL Editor:
supabase/migrations/20251217_add_rarity_fields.sql
```

---

## Summary

✅ **Database ready** - Columns added, indexed  
✅ **Extraction logic** - Handles multiple formats automatically  
✅ **Display logic** - Shows data when available, "—" when not  
✅ **Dual support** - Works for both Lumio Factory and external NFTs  
✅ **Graceful degradation** - No errors for NFTs without rarity  

**Result:** NFT profiles now display rarity rank and score when the data is available in either:
1. The NFT's on-chain metadata attributes
2. The indexer API response

No action required from users - system automatically detects and displays rarity data.
