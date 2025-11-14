# NFT Metadata Table - RLS Policies & Access Control Analysis

## Overview
The `nft_metadata` table stores blockchain-synced NFT data for the Gravity Chain marketplace. This document provides complete details on table definition, RLS policies, and access restrictions.

---

## 1. SQL Migration File: `nft_metadata` Table Definition

**File:** `/supabase/migrations/20251024131251_f8587d50-0129-450b-b2a1-bb6b52b8aa8e.sql`

### Table Structure

```sql
CREATE TABLE IF NOT EXISTS public.nft_metadata (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_address TEXT NOT NULL,
  token_id BIGINT NOT NULL,
  owner_address TEXT NOT NULL,
  name TEXT,
  description TEXT,
  image_url TEXT,
  price NUMERIC DEFAULT 0,
  metadata_uri TEXT,
  attributes JSONB DEFAULT '[]'::jsonb,
  is_listed BOOLEAN DEFAULT false,
  last_synced_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  chain_id INTEGER DEFAULT 1625,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- Unique constraint per NFT
  UNIQUE(collection_address, token_id)
);
```

### Indexes

Optimized for fast querying:

```sql
CREATE INDEX IF NOT EXISTS idx_nft_metadata_collection ON public.nft_metadata(collection_address);
CREATE INDEX IF NOT EXISTS idx_nft_metadata_owner ON public.nft_metadata(owner_address);
CREATE INDEX IF NOT EXISTS idx_nft_metadata_token_id ON public.nft_metadata(token_id);
CREATE INDEX IF NOT EXISTS idx_nft_metadata_listed ON public.nft_metadata(is_listed) WHERE is_listed = true;
CREATE INDEX IF NOT EXISTS idx_nft_metadata_last_synced ON public.nft_metadata(last_synced_at);
```

---

## 2. Row Level Security (RLS) Configuration

### RLS Enabled
```sql
ALTER TABLE public.nft_metadata ENABLE ROW LEVEL SECURITY;
```

### RLS Policies

#### Policy 1: View Access
```sql
CREATE POLICY "NFT metadata is viewable by everyone" 
ON public.nft_metadata 
FOR SELECT 
USING (true);
```
- **Type:** SELECT
- **Condition:** `true` (unrestricted)
- **Access:** All users (authenticated and unauthenticated) can view all NFT metadata

#### Policy 2: Insert Access
```sql
CREATE POLICY "System can insert metadata" 
ON public.nft_metadata 
FOR INSERT 
WITH CHECK (true);
```
- **Type:** INSERT
- **Condition:** `true` (unrestricted)
- **Access:** Anyone can insert NFT metadata (system-managed via edge functions)

#### Policy 3: Update Access
```sql
CREATE POLICY "System can update metadata" 
ON public.nft_metadata 
FOR UPDATE 
USING (true);
```
- **Type:** UPDATE
- **Condition:** `true` (unrestricted)
- **Access:** Anyone can update NFT metadata (system-managed via edge functions)

#### Policy 4: Delete Access
```sql
-- No DELETE policy defined
```
- **Type:** DELETE
- **Status:** Not explicitly allowed (implicit deny)
- **Access:** No direct delete access via RLS

---

## 3. Related Table: `nft_sync_status`

The migration also creates a sync tracking table:

```sql
CREATE TABLE IF NOT EXISTS public.nft_sync_status (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_address TEXT NOT NULL,
  sync_started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  sync_completed_at TIMESTAMP WITH TIME ZONE,
  tokens_synced INTEGER DEFAULT 0,
  tokens_failed INTEGER DEFAULT 0,
  total_tokens INTEGER DEFAULT 0,
  last_error TEXT,
  status TEXT DEFAULT 'pending',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

### RLS Policies for `nft_sync_status`

```sql
CREATE POLICY "Sync status is viewable by everyone" 
ON public.nft_sync_status FOR SELECT USING (true);

CREATE POLICY "System can manage sync status" 
ON public.nft_sync_status FOR ALL USING (true);
```

---

## 4. Authentication & Profile Integration

### Users Table (Authentication)
**File:** `/supabase/migrations/20250923055034_0b44da9a-11df-4664-b146-f9a746de0f5f.sql`

The application uses **wallet-based authentication** via JWT claims:

```sql
CREATE TABLE public.users (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  wallet_address TEXT NOT NULL UNIQUE,
  display_name TEXT,
  bio TEXT,
  avatar_url TEXT,
  website_url TEXT,
  twitter_url TEXT,
  instagram_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
```

### User Profile RLS Policies

```sql
CREATE POLICY "Users are viewable by everyone" 
ON public.users FOR SELECT USING (true);

CREATE POLICY "Users can update their own profile" 
ON public.users FOR UPDATE 
USING (wallet_address = current_setting('request.jwt.claim.wallet_address', true));

CREATE POLICY "Users can insert their own profile" 
ON public.users FOR INSERT 
WITH CHECK (wallet_address = current_setting('request.jwt.claim.wallet_address', true));
```

**Authentication Method:**
- JWT claim: `request.jwt.claim.wallet_address`
- Users authenticated via wallet connection (Web3)
- Profile creation/updates validated against wallet address

---

## 5. Access Control Summary

### Who Can Access What

| User Type | SELECT | INSERT | UPDATE | DELETE | Notes |
|-----------|--------|--------|--------|--------|-------|
| **Unauthenticated** | ✅ Yes | ✅ Yes | ✅ Yes | ❌ No | Public read access; system-managed writes |
| **Authenticated User** | ✅ Yes | ✅ Yes | ✅ Yes | ❌ No | Same as unauthenticated (no profile restrictions) |
| **NFT Owner** | ✅ Yes | ✅ Yes | ✅ Yes | ❌ No | No special owner-based restrictions in RLS |
| **Admin/Service** | ✅ Yes | ✅ Yes | ✅ Yes | ❌ No | Same permissions; managed at application level |

### Key Characteristics

1. **No Profile State Restrictions:** Unlike user profiles (which check `wallet_address`), `nft_metadata` has NO authentication requirements
2. **Completely Open Policies:** All CRUD operations use `true` conditions (except DELETE which is not allowed)
3. **System-Managed Data:** Inserts/updates are managed by backend edge functions, not user queries
4. **Public Read:** All NFT data is viewable by everyone (including unauthenticated users)
5. **No Owner-Based Access:** The RLS policies do NOT restrict access based on `owner_address` field

### Data Visibility

**All Users See:**
- Collection address
- Token ID
- Owner address (historical ownership data)
- NFT name, description, image
- Price
- Listing status (`is_listed`)
- Metadata attributes
- Last sync timestamp

**No Hidden Fields:** No profile-based or authentication-based field masking

---

## 6. Important Triggers & Functions

### Update Timestamp Trigger
```sql
CREATE TRIGGER update_nft_metadata_updated_at 
BEFORE UPDATE ON public.nft_metadata
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
```
- Automatically updates `updated_at` on any modification

### Collection Stats Function
```sql
CREATE OR REPLACE FUNCTION public.get_collection_stats(collection_addr TEXT)
RETURNS TABLE(
  total_nfts BIGINT,
  total_owners BIGINT,
  floor_price NUMERIC,
  listed_count BIGINT,
  total_volume NUMERIC
) 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    COUNT(*)::BIGINT as total_nfts,
    COUNT(DISTINCT owner_address)::BIGINT as total_owners,
    MIN(price) FILTER (WHERE is_listed = true) as floor_price,
    COUNT(*) FILTER (WHERE is_listed = true)::BIGINT as listed_count,
    SUM(price) FILTER (WHERE is_listed = true) as total_volume
  FROM nft_metadata
  WHERE collection_address = collection_addr;
END;
$$;
```
- **Security:** `SECURITY DEFINER` runs with function owner's permissions
- **Purpose:** Aggregates collection stats from NFT metadata

---

## 7. Security Implications

### ✅ Strengths
1. **Public Data Appropriate:** NFT marketplace data is meant to be public
2. **Write Protection:** Only system/service can modify data (application-level enforcement)
3. **No Unauthorized Deletes:** DELETE operations are blocked at RLS level
4. **Efficient Indexing:** Fast queries on common filters (collection, owner, listing status)

### ⚠️ Considerations
1. **Very Permissive:** RLS policies are essentially "disabled" with `true` conditions
2. **No Ownership Validation:** System relies on application logic to prevent unauthorized updates
3. **Unauthenticated Writes:** No authentication required for INSERT/UPDATE at database level
4. **Privacy:** All user wallet addresses and ownership data is publicly visible

---

## 8. Differences from User Authentication Model

| Aspect | `users` Table | `nft_metadata` Table |
|--------|---|---|
| **Authentication** | Uses JWT wallet claim | No JWT validation in RLS |
| **Profile State** | Restricts writes by wallet | No profile restrictions |
| **Insert Policy** | Validates wallet ownership | Unrestricted (system-managed) |
| **Update Policy** | Only owner can update | Anyone can update |
| **Visibility** | All users visible | All data visible |
| **Use Case** | User profile management | Public marketplace data |

---

## 9. Data Access Flow Diagram

```
External Request (Unauthenticated or Authenticated)
    ↓
Supabase RLS Policies on nft_metadata
    ↓
[SELECT: true] → All users read NFT data ✅
[INSERT: true] → System-managed backend inserts ✅
[UPDATE: true] → System-managed backend updates ✅
[DELETE: not defined] → No deletions allowed ❌
    ↓
Application Business Logic (secondary validation)
    ↓
Backend Edge Functions / Service Role
    ↓
Database Modifications
```

---

## 10. Related Migrations

The `nft_metadata` table is utilized by:
- `/supabase/migrations/20251024163207_318dcdb4-0e52-42d5-8d98-5f2eb698c6b0.sql` - Marketplace activity tracking (sales, listings)
- `/supabase/migrations/20251024163446_ea2bcf8a-6fa8-46e6-a07c-2871cae8e7bb.sql` - Additional activity logging
- `/supabase/migrations/20251103021543_d38fe3f8-cfb6-40d0-abcf-576e37e98e9d.sql` - Floor price caching system
- `/supabase/migrations/20251103021727_28ad9241-d264-456f-a920-8332b9e41222.sql` - Additional floor price management

---

## 11. Conclusion

**Summary:**
- `nft_metadata` is a **public, system-managed table** with no user-specific access restrictions
- All RLS policies use permissive conditions (`true`) making them essentially "transparent"
- Unlike the `users` table (which validates wallet addresses), `nft_metadata` has no authentication-based RLS
- Data modifications are controlled at the **application layer** (backend edge functions), not at the database RLS level
- All NFT marketplace data is **intentionally public** with no profile-based hiding of fields

**Access Pattern:**
- ✅ Everyone can **READ** all NFT metadata
- ✅ Backend **INSERTS/UPDATES** NFT data (application-controlled)
- ❌ No one can **DELETE** NFT metadata
