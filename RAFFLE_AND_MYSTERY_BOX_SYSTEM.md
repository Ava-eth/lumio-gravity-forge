# Raffle & Mystery Box System Implementation

## Overview
Complete implementation of gamification features for the Rewards Hub:
- **Raffle System**: Featured raffle cards with ticket tracking, countdown timers, and winner selection
- **Mystery Box System**: Purchasable boxes with weighted random rewards and confetti reveals

---

## Database Schema

### Raffle Tables (20251227_raffle_system.sql)

**`raffles` table:**
- Core fields: `id`, `title`, `description`, `prize_description`
- Media: `banner_image_url`, `prize_image_url`, `ticket_image_url`
- Dates: `start_date`, `end_date`, `winner_announcement_date`
- Ticket system: `ticket_collection_address`, `ticket_collection_name`
- Links: `mint_link`, `galxe_quest_link`, `discord_link`, `twitter_link`
- Status: `upcoming` → `active` → `ended` → `completed`
- Winner info: `winner_wallet`, `winner_ticket_count`

**`raffle_entries` table:**
- Tracks user participation: `raffle_id`, `user_wallet`, `ticket_count`
- Auto-synced from NFT ownership via `sync_user_raffle_tickets()`

**`raffle_winners` table:**
- Historical winner tracking with full raffle context

**RPC Functions:**
1. `sync_user_raffle_tickets(p_raffle_id, p_wallet_address)` - Reads NFT ownership and updates ticket count
2. `get_raffle_stats(p_raffle_id)` - Returns total entries, unique participants, top 10 holders
3. `end_raffle_and_pick_winner(p_raffle_id)` - Weighted random selection based on ticket count

### Mystery Box Tables (20251227_mystery_boxes.sql)

**`mystery_boxes` table (6 light-themed boxes):**
- Twilight (100 LP) - Entry-level box
- Aurora (250 LP) - Common rewards
- Luminescence (500 LP) - Better odds
- Prismatic (1000 LP) - Rare items
- Celestial (2500 LP) - Epic chances
- Radiant (5000 LP) - Legendary rewards

**`mystery_box_items` table:**
- Item types: `lp_gain`, `lp_loss`, `g_token`, `merchandise`, `nft`, `game_skin`, `discord_role`, `mystery_box`, `nothing`
- Rarity: `common`, `uncommon`, `rare`, `epic`, `legendary`
- Weighted random: `drop_weight` (higher = more common)

**`user_mystery_boxes` table:**
- Purchase tracking with status flow: `purchased` → `opened` → `claimed`
- Cooldown system: 5 minutes between purchase and opening
- Tracks selected item after opening

**RPC Functions:**
1. `purchase_mystery_box(p_box_id, p_wallet_address, p_lp_cost)` - Creates purchase record
2. `open_mystery_box(p_purchase_id)` - Weighted random item selection with cooldown check
3. `claim_mystery_box_reward(p_purchase_id)` - Marks reward as claimed

---

## React Hooks

### Raffle Hooks (useRaffle.ts)

**Queries:**
- `useFeaturedRaffle()` - Main raffle for featured card (30s refetch)
- `useActiveRaffles()` - All upcoming/active raffles
- `useUserRaffleEntry(raffleId, wallet)` - User's ticket count
- `useRaffleStats(raffleId)` - Entries, participants, top holders
- `useRaffleWinners(limit)` - Recent winner history

**Mutations:**
- `useSyncRaffleTickets()` - Sync NFT ownership to tickets

**Helpers:**
- `useRaffleCountdown(endDate)` - Live countdown (days, hours, minutes, seconds) with 1s refetch

### Raffle Admin Hooks (useRaffleAdmin.ts)
- `useAdminRaffles()` - All raffles for management
- `useCreateRaffle()`, `useUpdateRaffle()`, `useDeleteRaffle()`
- `useEndRaffle()` - Trigger winner selection
- `useRaffleEntries(raffleId)` - View all entries

### Mystery Box Hooks (useMysteryBox.ts)

**Queries:**
- `useMysteryBoxes()` - All available boxes
- `useUserMysteryBoxes(wallet)` - User's purchases
- `useMysteryBoxPurchase(purchaseId)` - Single purchase details

**Mutations:**
- `usePurchaseMysteryBox()` - Buy a box
- `useOpenMysteryBox()` - Open after cooldown
- `useClaimMysteryBoxReward()` - Claim the reward

**Helpers:**
- `useBoxCooldown(purchaseDate, cooldownMinutes)` - Countdown timer with 1s refetch

### Mystery Box Admin Hooks (useMysteryBoxAdmin.ts)
- `useAdminMysteryBoxes()`, `useAdminBoxItems()`, `useAdminBoxPurchases()`
- Full CRUD for boxes and items

---

## UI Components

### RaffleSection.tsx
**Large Featured Card with:**
- Banner image with gradient overlay
- Live countdown timer (days:hours:minutes:seconds)
- User ticket count with sync button
- Prize display with image
- Ticket collection NFT info (address, name, image)
- External action buttons: Mint Tickets, Galxe Quest
- Total entries and unique participants
- Top 5 ticket holders leaderboard
- Winner announcement card (completed raffles)
- Status badges: Upcoming, Live Now, Ended, Completed

**Previous Winners Section:**
- Scrollable list of recent winners
- Shows wallet, prize, ticket count/total entries, date

### MysteryBoxSection.tsx
**Purchase Flow:**
- Grid of 6 themed boxes with LP costs
- Purchase button with LP cost display
- Cooldown timer after purchase (MM:SS format)
- Open button enabled after cooldown

**Opening Dialog with:**
- Fullscreen confetti animation (react-confetti)
- Reveal animation with rarity-based coloring:
  - Common: text-gray-400
  - Uncommon: text-green-500
  - Rare: text-blue-500
  - Epic: text-purple-500
  - Legendary: text-yellow-500
- Item details: name, description, rarity, type
- Claim button to collect reward

**User Purchases:**
- List of purchased boxes with status
- "View Reward" for opened boxes
- "Claim Reward" for unclaimed items

---

## Integration

### Rewards.tsx Page
Added to section routing:
```typescript
if (section.slug === 'mystery-boxes') {
  return <MysteryBoxSection walletAddress={walletAddress} />;
}
if (section.slug === 'raffle') {
  return <RaffleSection walletAddress={walletAddress} />;
}
```

### Required Imports
```typescript
import { RaffleSection } from '@/components/rewards/RaffleSection';
import { MysteryBoxSection } from '@/components/rewards/MysteryBoxSection';
```

### Dependencies Installed
```bash
npm install react-confetti --legacy-peer-deps
npm install react-use --legacy-peer-deps
```

---

## Admin Setup Required

### 1. Apply Database Migrations
```bash
# In Supabase Dashboard or via CLI
supabase/migrations/20251227_raffle_system.sql
supabase/migrations/20251227_mystery_boxes.sql
```

### 2. Create Reward Sections
Add to `reward_sections` table:
```sql
-- Mystery Boxes Section
INSERT INTO reward_sections (title, slug, description, icon, priority)
VALUES ('Mystery Boxes', 'mystery-boxes', 'Purchase mystery boxes with LP for random rewards', 'Package', 50);

-- Raffle Section
INSERT INTO reward_sections (title, slug, description, icon, priority)
VALUES ('Raffle', 'raffle', 'Enter raffles with ticket NFTs for amazing prizes', 'Trophy', 60);
```

### 3. Create a Featured Raffle
```sql
INSERT INTO raffles (
  title, description, prize_description,
  banner_image_url, prize_image_url, ticket_image_url,
  start_date, end_date,
  ticket_collection_address, ticket_collection_name,
  mint_link, galxe_quest_link, discord_link, twitter_link,
  status, is_featured
) VALUES (
  'Grand Launch Raffle',
  'Enter for a chance to win exclusive LUMIO rewards!',
  '10,000 LP + Limited Edition NFT',
  'https://your-banner-image.png',
  'https://your-prize-image.png',
  'https://your-ticket-nft-image.png',
  NOW(),
  NOW() + INTERVAL '7 days',
  '0xYOUR_TICKET_COLLECTION_ADDRESS',
  'Raffle Tickets',
  'https://mint-link.com',
  'https://galxe.com/quest',
  'https://discord.gg/lumio',
  'https://twitter.com/lumio',
  'active',
  true
);
```

### 4. Configure Mystery Box Items
Example for Twilight Box (100 LP):
```sql
INSERT INTO mystery_box_items (box_id, name, description, item_type, rarity, drop_weight, value_data)
SELECT 
  mb.id,
  'Small LP Boost',
  'Gain 50 LP instantly',
  'lp_gain',
  'common',
  40,  -- 40% chance
  '{"amount": 50}'
FROM mystery_boxes mb WHERE mb.name = 'Twilight';

INSERT INTO mystery_box_items (box_id, name, description, item_type, rarity, drop_weight, value_data)
SELECT 
  mb.id,
  'Rare NFT Airdrop',
  'Receive a rare NFT from the vault',
  'nft',
  'rare',
  5,  -- 5% chance
  '{"collection": "0xNFT_ADDRESS", "tier": "rare"}'
FROM mystery_boxes mb WHERE mb.name = 'Twilight';
```

---

## User Flow

### Raffle Flow
1. User navigates to Rewards → Raffle section
2. Sees featured raffle card with countdown and prize
3. Clicks "Mint Tickets" to purchase ticket NFTs
4. Returns and clicks "Sync Tickets" to update count
5. Ticket count displayed, entered into weighted random draw
6. Winner announced when raffle ends (admin triggers)

### Mystery Box Flow
1. User navigates to Rewards → Mystery Boxes
2. Selects box tier based on LP balance
3. Purchases box (LP deducted)
4. Waits 5 minutes (cooldown with timer)
5. Clicks "Open Box" - confetti animation plays
6. Item revealed with rarity coloring
7. Clicks "Claim Reward" to receive item
8. Reward processed (LP added, NFT sent, etc.)

---

## Key Features

### Raffle System
✅ Live countdown timers with real-time updates
✅ NFT-based ticket verification via Gravity Explorer
✅ Weighted random winner selection
✅ Top holder leaderboards
✅ Multiple external action links (Mint, Galxe, Discord, Twitter)
✅ Winner history tracking
✅ Status flow management
✅ Featured raffle spotlight

### Mystery Box System
✅ 6 themed boxes with escalating LP costs
✅ Weighted random item distribution
✅ Rarity tiers (common → legendary)
✅ Cooldown system to prevent instant opening
✅ Confetti celebration on reveal
✅ Diverse item types (LP, tokens, NFTs, roles, etc.)
✅ Purchase history and status tracking
✅ Claim verification

---

## Testing Checklist

### Raffle Testing
- [ ] Featured raffle displays correctly
- [ ] Countdown updates every second
- [ ] Sync tickets reads NFT ownership
- [ ] External links open correctly
- [ ] Stats show accurate data
- [ ] Winner announcement displays properly
- [ ] Previous winners list shows history

### Mystery Box Testing
- [ ] All 6 boxes display with correct LP costs
- [ ] Purchase deducts LP correctly
- [ ] Cooldown timer counts down to zero
- [ ] Open button disabled during cooldown
- [ ] Confetti animation plays on open
- [ ] Item reveal shows correct rarity colors
- [ ] Claim processes reward correctly
- [ ] Purchase history tracks all boxes

### Admin Testing
- [ ] Create/edit/delete raffles
- [ ] Pick winners with weighted random
- [ ] View all raffle entries
- [ ] Create/edit mystery box items
- [ ] Adjust drop weights and rarities
- [ ] View purchase analytics

---

## Next Steps

1. **Apply Database Migrations** - Run both SQL files in Supabase
2. **Create Reward Sections** - Add mystery-boxes and raffle sections
3. **Set Up Featured Raffle** - Create initial raffle with all details
4. **Configure Box Items** - Add items to all 6 mystery boxes
5. **Upload Media** - Banner, prize, and ticket images to R2/IPFS
6. **Test User Flow** - Purchase boxes, sync tickets, claim rewards
7. **Admin Training** - Show how to create raffles and manage winners

---

## File Locations

### Database
- `supabase/migrations/20251227_raffle_system.sql`
- `supabase/migrations/20251227_mystery_boxes.sql`

### Hooks
- `src/hooks/useRaffle.ts`
- `src/hooks/useRaffleAdmin.ts`
- `src/hooks/useMysteryBox.ts`
- `src/hooks/useMysteryBoxAdmin.ts`

### Components
- `src/components/rewards/RaffleSection.tsx`
- `src/components/rewards/MysteryBoxSection.tsx`

### Integration
- `src/pages/Rewards.tsx` (updated imports and routing)
