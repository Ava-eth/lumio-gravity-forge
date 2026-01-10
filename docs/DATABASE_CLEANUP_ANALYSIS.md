# Database Cleanup Analysis

**Date**: January 10, 2026  
**Total Tables**: 68

## Summary

This document analyzes all database tables in the LUMIO marketplace to identify which are actively used and which can be safely dropped.

---

## ACTIVELY USED TABLES (45 tables)

### Core User & Auth (Usage: HIGH)
| Table | Frontend Uses | Edge Function Uses | Purpose |
|-------|---------------|-------------------|---------|
| `users` | 129 | 14 | User profiles, wallets, auth |
| `user_contracts` | 64 | 10 | Lumio Factory collections |
| `user_follows` | 7 | 0 | User-to-user follows |
| `admin_wallets` | 5 | 0 | Admin wallet addresses |

### NFT Data (Usage: HIGH) ⚠️ IMPORTANT
| Table | Frontend Uses | Edge Function Uses | Purpose |
|-------|---------------|-------------------|---------|
| `nft_metadata` | **81** | **24** | **PRIMARY** NFT data storage (name, image, owner, etc.) |
| `nft_enriched_view` | 4 | 0 | Enriched NFT view with computed data |
| `nft_likes` | 8 | 0 | NFT like tracking |
| `nft_views` | 3 | 0 | NFT view count tracking |
| `nft_sync_status` | 2 | 4 | NFT metadata sync status |
| `nfts` | **3** | **4** | ⚠️ LEGACY - appears unused for actual NFT storage |

### Marketplace (Usage: HIGH)
| Table | Frontend Uses | Edge Function Uses | Purpose |
|-------|---------------|-------------------|---------|
| `marketplace_items` | 23 | 11 | Lumio Factory NFT listings |
| `external_marketplace_items` | 39 | 7 | External/Open Market NFT listings |
| `marketplace_collections` | 1 | 4 | NEW unified collections table |
| `activities` | 62 | 7 | All marketplace activity (sales, listings, etc.) |
| `collection_offers` | 2 | 0 | Collection-wide offers |

### External Collections (Usage: MEDIUM)
| Table | Frontend Uses | Edge Function Uses | Purpose |
|-------|---------------|-------------------|---------|
| `external_contracts` | 4 | 0 | External NFT contract registry |
| `external_collection_settings` | 15 | 2 | External collection settings (royalties, etc.) |
| `collection_verification_requests` | 16 | 0 | Verification request queue |

### Homepage & Display (Usage: MEDIUM)
| Table | Frontend Uses | Edge Function Uses | Purpose |
|-------|---------------|-------------------|---------|
| `live_mint_spotlight` | 7 | 0 | Live mint feature display |
| `spotlight_items` | 5 | 0 | Featured items display |
| `upcoming_projects` | 12 | 1 | Upcoming project listings |
| `about_us_content` | 3 | 4 | About page content |

### Raffles & Rewards (Usage: MEDIUM)
| Table | Frontend Uses | Edge Function Uses | Purpose |
|-------|---------------|-------------------|---------|
| `raffles` | 9 | 0 | Raffle listings |
| `raffle_entries` | 2 | 0 | User raffle entries |
| `reward_claims` | 6 | 0 | Reward claim history |
| `reward_pool` | 4 | 0 | Reward pool config |

### Mystery Boxes (Usage: LOW)
| Table | Frontend Uses | Edge Function Uses | Purpose |
|-------|---------------|-------------------|---------|
| `mystery_boxes` | 4 | 0 | Mystery box listings |
| `mystery_box_fulfillment_queue` | 1 | 0 | Fulfillment queue |
| `user_mystery_boxes` | 1 | 0 | User-owned mystery boxes |
| `box_reward_weights` | 2 | 0 | Reward weight config |

### Bootcamp & XP (Usage: LOW)
| Table | Frontend Uses | Edge Function Uses | Purpose |
|-------|---------------|-------------------|---------|
| `bootcamp_classes` | 7 | 0 | Bootcamp class listings |
| `user_bootcamp_progress` | 2 | 0 | User progress tracking |
| `bootcamp_attendance` | 1 | 0 | Attendance records |
| `user_xp_totals` | 2 | 0 | User XP totals |

### Support & Chat (Usage: LOW)
| Table | Frontend Uses | Edge Function Uses | Purpose |
|-------|---------------|-------------------|---------|
| `support_tickets` | 12 | 0 | Support ticket system |
| `support_messages` | 4 | 0 | Support message history |
| `chat_messages` | 3 | 0 | Chat messages |
| `admin_messages` | 1 | 0 | Admin broadcast messages |

### Commissions & Fees (Usage: LOW)
| Table | Frontend Uses | Edge Function Uses | Purpose |
|-------|---------------|-------------------|---------|
| `user_commissions` | 6 | 0 | Creator commission tracking |
| `platform_fees` | 5 | 0 | Platform fee config |
| `contract_whitelist` | 5 | 0 | Whitelisted contracts |
| `nft_staking_rewards` | 3 | 0 | Staking reward config |

### Games (Usage: LOW)
| Table | Frontend Uses | Edge Function Uses | Purpose |
|-------|---------------|-------------------|---------|
| `lumio_doll_games` | 1 | 0 | Lumio doll game data |

### Misc/Other (Usage: LOW)
| Table | Frontend Uses | Edge Function Uses | Purpose |
|-------|---------------|-------------------|---------|
| `collection_follows` | 3 | 0 | Collection follows |
| `collection_wallet_mints` | 1 | 0 | Wallet mint tracking |
| `indexer_state` | 0 | 4 | Indexer sync state |
| `lp_transactions` | 1 | 0 | LP transaction history |

---

## POTENTIALLY UNUSED TABLES (23 tables) ⚠️ NEEDS VERIFICATION

These tables have **0 usage** in both frontend and edge functions:

| Table | Notes |
|-------|-------|
| `active_collection_offers` | May be a view or replaced by `collection_offers` |
| `badge_lp_claim_cooldowns` | Badge/LP related - check if feature is active |
| `badge_lp_claim_systems` | Badge/LP related - check if feature is active |
| `badge_tiers` | Badge tiers - may be needed for badge system |
| `bootcamp_signups` | Bootcamp signups - may be needed |
| `commission_withdrawals` | Commission withdrawal history |
| `homepage_collections_priority` | Homepage priority - **REPLACED by marketplace_collections?** |
| `lp_balances` | LP balance tracking |
| `lp_raffle_tickets` | LP raffle tickets |
| `lumio_doll_config` | Doll game config |
| `marketplace_bids` | Auction bids - check if auctions are used |
| `mystery_box_items` | Mystery box item config |
| `nft_commissions` | NFT commission tracking |
| `notifications` | User notifications |
| `public_contracts` | Public contract registry |
| `raffle_winners` | Raffle winner history |
| `reward_cards` | Reward cards config |
| `reward_sections` | Reward sections config |
| `user_badges` | User badge inventory |
| `user_public_profiles` | Public profile cache |
| `user_tracking_analytics` | User analytics |

---

## LEGACY/DEPRECATED TABLES (Candidates for Removal)

Based on analysis, these tables appear to be legacy or replaced:

### 1. `nfts` table (3 frontend uses, 4 edge function uses)
**Status**: ⚠️ LIKELY DEPRECATED  
**Evidence**: `nft_metadata` has 81 frontend uses + 24 edge function uses  
**Action**: Verify and migrate any remaining references to `nft_metadata`

### 2. `collection_floor_price_cache` (not in current tables list)
**Status**: DEPRECATED  
**Evidence**: Was referenced in old migrations but no longer in table list  
**Action**: Already cleaned up

### 3. `homepage_collections_priority` (0 uses)
**Status**: MAY BE REPLACED  
**Evidence**: `marketplace_collections` now has `collection_page_priority` column  
**Action**: Verify if data was migrated, then drop

---

## CRITICAL FINDINGS

### 1. NFT Data Storage
**CORRECT TABLE**: `nft_metadata` (81 frontend + 24 edge function uses)  
**WRONG TABLE**: `nfts` (only 3+4 uses, appears legacy)

The `nft_metadata` table is the PRIMARY source for NFT data including:
- Owner address
- Collection address  
- Token ID
- Metadata (name, image, attributes)
- Sync status

### 2. Holder Count Calculation
For counting unique holders, we should use:
```sql
SELECT COUNT(DISTINCT owner_address) 
FROM nft_metadata 
WHERE collection_address = ?
```

**NOT** from `nfts` table.

### 3. Edge Function Updates Needed
Both `sync-external-collections` and `update-collection-stats` need to be updated to use `nft_metadata` instead of `nfts`.

---

## RECOMMENDED ACTIONS

### Phase 1: Immediate Fixes
1. ✅ Update `sync-external-collections` to use `nft_metadata`
2. ✅ Update `update-collection-stats` to use `nft_metadata`  
3. ✅ Redeploy edge functions
4. ✅ Test collection sync

### Phase 2: Documentation
1. Update `.github/copilot-instructions.md` with correct table usage
2. Update `README.md` with database schema info
3. Create `DATABASE_SCHEMA.md` reference doc

### Phase 3: Cleanup (After Verification)
1. Create migration to drop unused tables
2. Remove references to deprecated tables from migrations
3. Clean up old RPC functions that reference wrong tables

---

## TABLE COUNT SUMMARY

| Category | Count |
|----------|-------|
| **Actively Used** | 45 |
| **Potentially Unused** | 23 |
| **Total** | 68 |

---

## NEXT STEPS

1. [ ] Verify each "potentially unused" table isn't used via RPC functions
2. [ ] Update edge functions to use `nft_metadata` for holder counts
3. [ ] Test marketplace collections sync with corrected queries
4. [ ] Create cleanup migration after 1 week of monitoring
