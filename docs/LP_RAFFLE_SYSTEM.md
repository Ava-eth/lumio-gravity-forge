# LP Raffle System — Technical Documentation

**Lumio Marketplace — Internal Reference**
**Last updated:** March 3, 2026

---

## Overview

The LP Raffle system is a short-duration GameFi feature on Lumio Marketplace where users spend **Lumio Points (LP)** to buy tickets and compete to win **G tokens** or custom prizes. Winner selection uses a **Provably Fair Randomizer** seeded by a live Gravity Chain block hash — making every draw publicly verifiable and tamper-proof.

---

## Architecture

```
User (Rewards Page)
  └─ /rewards → RaffleSectionV2.tsx
       ├─ useLPRaffle.ts          ← data hooks
       ├─ useLPBalance.ts         ← user LP balance
       └─ supabase RPC calls

Admin (Admin Panel)
  └─ /admin → LP Raffle tab
       └─ AdminLPRaffleManager.tsx
            ├─ Create / Edit / Delete raffles
            ├─ View participants
            └─ Pick Winner (Provably Fair)

Database
  ├─ raffles                      ← raffle definitions
  ├─ raffle_entries               ← per-user ticket counts
  ├─ raffle_winners               ← immutable winner records
  └─ lp_raffle_tickets            ← individual ticket purchase log

PostgreSQL Function
  └─ pick_raffle_winner(UUID, TEXT, BIGINT)
       ← provably fair winner selection via SHA256
```

---

## Database Tables

### `raffles`
The primary raffle definition table.

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key |
| `title` | TEXT | Raffle name shown to users |
| `description` | TEXT | Optional short description |
| `prize_description` | TEXT | Human-readable prize text |
| `banner_image_url` | TEXT | Hero image for the raffle card |
| `prize_image_url` | TEXT | Prize visual (NFT, token, etc.) |
| `lp_cost_per_ticket` | INT | LP cost per ticket (e.g., 50 LP) |
| `g_token_prize` | INT | G token prize amount |
| `custom_prize` | TEXT | Optional custom prize (NFT, whitelist, etc.) |
| `max_tickets_per_user` | INT | Per-wallet ticket cap |
| `total_entries` | INT | Total tickets sold (aggregated) |
| `total_lp_spent` | INT | Total LP consumed by this raffle |
| `start_date` | TIMESTAMPTZ | When tickets go on sale |
| `end_date` | TIMESTAMPTZ | When ticket sales close |
| `status` | TEXT | `upcoming` → `active` → `ended` → `completed` |
| `winner_wallet` | TEXT | Winning wallet address (set on draw) |
| `winner_ticket_count` | INT | How many tickets the winner held |
| `claim_status` | TEXT | `pending` → `claimed` (7-hour claim window) |
| `claim_deadline` | TIMESTAMPTZ | NOW + 7 hours after winner is picked |
| `is_featured` | BOOL | Shows prominently in Rewards Hub |
| `random_seed` | TEXT | The block hash used as random seed |
| `random_block_number` | BIGINT | The block number used (for verification) |

### `raffle_entries`
One row per (raffle, wallet) pair — aggregated ticket count.

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key |
| `raffle_id` | UUID | FK → raffles |
| `user_wallet` | TEXT | Participant's wallet address |
| `ticket_count` | INT | Total tickets held in this raffle |
| `created_at` | TIMESTAMPTZ | First entry timestamp |

### `raffle_winners`
Immutable audit log — one row per completed raffle.

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key |
| `raffle_id` | UUID | FK → raffles |
| `winner_wallet` | TEXT | Winner's wallet address |
| `winner_name` | TEXT | Display name at time of draw |
| `ticket_count` | INT | Tickets held by winner |
| `total_entries` | INT | Total tickets in the raffle |
| `prize_description` | TEXT | Prize snapshot |
| `random_seed` | TEXT | Block hash used (verifiable) |
| `random_block_number` | BIGINT | Block number on Gravity Chain |

### `lp_raffle_tickets`
Individual ticket purchase records (audit trail).

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key |
| `raffle_id` | UUID | FK → raffles |
| `user_wallet` | TEXT | Buyer's wallet |
| `ticket_count` | INT | Tickets purchased in this transaction |
| `lp_spent` | INT | LP deducted for this purchase |

---

## Raffle Lifecycle

```
upcoming ──► active ──► ended ──► completed
              │           │
         tickets sold   pick winner
                           └─ winner_wallet set
                           └─ claim_status = 'pending'
                           └─ claim_deadline = NOW + 7h
```

1. **Admin creates raffle** → status starts as `active` immediately (duration 2–8 hours)
2. **Users buy tickets** → LP deducted, `raffle_entries` updated, `raffles.total_entries` incremented
3. **End time passes** → status transitions to `ended` (auto or manually by admin)
4. **Admin picks winner** → calls `pick_raffle_winner()` RPC → status becomes `completed`
5. **7-hour claim window** → winner must claim prize before `claim_deadline`

---

## Provably Fair Randomizer

### The Problem
Standard server-side `random()` is not verifiable — the admin could theoretically manipulate results.

### The Solution
Winner selection is seeded by a **live Gravity Chain block hash** fetched at draw time. The process is deterministic, on-chain verifiable, and manipulation-proof.

### Algorithm

```
seed_input = block_hash + "|" + raffle_id
hash       = SHA256(seed_input)           -- 32 bytes
6-byte int = bytes[0..5] as big-endian    -- 48 bits of entropy
ticket_idx = 6-byte int % total_tickets   -- winning ticket index

-- Walk entries sorted deterministically by wallet ASC
cumulative = 0
for entry in raffle_entries ORDER BY user_wallet ASC:
    cumulative += entry.ticket_count
    if cumulative > ticket_idx:
        winner = entry.user_wallet
        break
```

### Why it's fair

| Property | How it's achieved |
|----------|------------------|
| **Unpredictable** | Block hash is unknown until the block is mined (after raffle ends) |
| **Tamper-proof** | Admin cannot choose a "better" block — only the latest block is used |
| **Deterministic** | Same block_hash + raffle_id always yields the same winner |
| **Publicly verifiable** | Anyone can check `explorer.gravity.xyz/block/{number}` and rerun SHA256 |
| **Weighted by tickets** | More tickets = proportionally higher win chance |

### Fallback (no block hash)
If the Gravity RPC is unreachable, the function falls back to PostgreSQL `random()`. This is recorded as `method: 'server-random'` in the verification output. In practice this should never occur.

### PostgreSQL Function Signature

```sql
pick_raffle_winner(
  p_raffle_id    UUID,
  p_block_hash   TEXT DEFAULT NULL,   -- hex string e.g. "0xabc123..."
  p_block_number BIGINT DEFAULT NULL  -- for audit record
) RETURNS JSON
```

**Return value (success):**
```json
{
  "success": true,
  "winner": "0xabc...",
  "winner_name": "Lumio User",
  "ticket_count": 12,
  "total_tickets": 340,
  "win_probability": 3.53,
  "verification": {
    "method": "gravity-block-hash",
    "block_hash": "0x...",
    "block_number": 8291045,
    "seed_hash": "a3f1...full 64-char hex...",
    "winning_index": 117,
    "total_tickets": 340
  }
}
```

**Return value (failure):**
```json
{ "success": false, "reason": "No participants in this raffle" }
```

### Verification Steps (Anyone Can Do This)

1. Find the raffle in `raffle_winners` — note `random_seed` (block hash) and `random_block_number`
2. Verify the block hash on `https://explorer.gravity.xyz/block/{random_block_number}`
3. Compute: `SHA256(random_seed + "|" + raffle_id)`
4. Take first 6 bytes as big-endian integer → mod `total_entries`
5. Sort `raffle_entries` for that raffle by `user_wallet ASC`
6. Walk cumulative ticket counts until you hit the winning index
7. The wallet at that position is the winner

---

## Admin Interface — `AdminLPRaffleManager`

Located at: `src/components/admin/AdminLPRaffleManager.tsx`
Accessed via: `/admin` → **LP Raffle** tab

### Create a Raffle
- **Title** — shown prominently in the Rewards Hub
- **Description** — optional context
- **Prize description** — free-text prize summary
- **Banner image URL** — hero image for the raffle card
- **Prize image URL** — visual of the prize
- **LP per ticket** — cost in Lumio Points (default: 50 LP)
- **G token prize** — G tokens awarded to winner
- **Custom prize** — optional add-on (e.g., "Whitelist spot", NFT)
- **Max tickets per user** — per-wallet cap (default: 100)
- **Duration** — 2–8 hours (raffle starts immediately on creation)
- **Featured** — pins to top of Rewards Hub

### Pick Winner Flow (Admin)

```
Admin clicks "Pick Winner"
  → Frontend calls eth_getBlockByNumber('latest') on https://rpc.gravity.xyz
  → Receives: { number: 8291045, hash: "0x..." }
  → Calls supabase.rpc('pick_raffle_winner', { p_raffle_id, p_block_hash, p_block_number })
  → Function runs SHA256 → computes winning ticket index → selects winner
  → Returns verification object
  → Admin UI shows: winner wallet, win probability, seed hash, block number
  → Winner record inserted into raffle_winners
  → Raffle status → 'completed', claim_deadline set to NOW + 7 hours
```

### Participant View
Admin can click any raffle to open the participants dialog:
- Full list of participants with wallet (short) and ticket count
- Total tickets sold
- Unique participants
- Top holder ticket count

---

## User Interface — `RaffleSectionV2`

Located at: `src/components/rewards/RaffleSectionV2.tsx`
Accessed via: `/rewards` → Raffle section

### Features
- Live countdown timer (HH:MM:SS)
- Animated floating particles and prize glow
- Buy tickets UI (min 1, max up to per-wallet cap)
- Live LP balance check — disables purchase if insufficient
- Participant list with wallet + ticket count
- Confetti animation on winner announcement
- Past winners list with verification badge

### Hooks used

| Hook | Purpose |
|------|---------|
| `useActiveLPRaffle` | Fetches the current active raffle |
| `useLPRaffleSummary` | Ticket stats summary (total tickets, unique participants) |
| `useRaffleParticipants` | Full participant list for selected raffle |
| `useUserRaffleTickets` | How many tickets connected wallet holds |
| `useRecentRaffleWinners` | Last N completed raffles with winners |
| `useBuyRaffleTickets` | Mutation: buy tickets + deduct LP |
| `useLPRaffleCountdown` | Live countdown timer (updates every second) |
| `useLPBalance` | User's current LP balance |

---

## Files Reference

| File | Role |
|------|------|
| `src/components/admin/AdminLPRaffleManager.tsx` | Admin CRUD + pick winner UI |
| `src/components/rewards/RaffleSectionV2.tsx` | User-facing raffle UI |
| `src/hooks/useLPRaffle.ts` | All data hooks for raffle system |
| `src/hooks/useLPPurchase.ts` | LP balance hook |
| `src/pages/Rewards.tsx` | Mounts RaffleSectionV2 in rewards hub |
| `src/pages/Admin.tsx` | Mounts AdminLPRaffleManager under 'raffle' tab |
| `supabase/migrations/20260302000002_provably_fair_raffle.sql` | DB migration: adds verification columns + `pick_raffle_winner` function |
| `fix-pick-raffle-winner.sql` | Hotfix SQL (applied separately if migration ran without pgcrypto) |

---

## Security Notes

- `pick_raffle_winner` runs as `SECURITY DEFINER` — executes with the function owner's privileges, ensuring RLS cannot block it
- Only `authenticated` users can call the function (admin check is enforced at the application layer)
- `winner_wallet IS NOT NULL` guard prevents double-draws on the same raffle
- Block hash is fetched client-side by admin and passed to the function — it is NOT fetched inside the DB function, so the admin cannot retry with different blocks as the raffle status gates re-entry
- All verification data (`random_seed`, `random_block_number`) is stored immutably in `raffle_winners`

---

## LP Economics

- **Tickets cost LP** — LP is consumed on purchase (not refundable)
- **Admin sets ticket price** — default 50 LP per ticket
- **LP spent is tracked** — `raffles.total_lp_spent` gives total LP consumed per raffle
- **Prize is funded separately** — G token prizes are sent manually to winner's wallet by admin within the 7-hour claim window
- LP burned in raffles reduces circulating supply, creating deflationary pressure on Lumio Points

---

## Claim Window

After winner selection:
- `claim_deadline` = `NOW() + 7 hours`
- `claim_status` starts as `'pending'`
- Admin sends prize within this window
- Admin updates `claim_status` to `'claimed'` once sent
- If unclaimed at deadline — admin handles on a case-by-case basis (no automatic reroll)
