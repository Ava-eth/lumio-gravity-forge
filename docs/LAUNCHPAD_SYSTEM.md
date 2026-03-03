# Launchpad System — Technical Documentation

**Lumio Marketplace — Internal Reference**
**Last updated:** March 3, 2026

---

## Overview

The Lumio Launchpad is a permissionless, on-chain token deployment and presale platform on **Gravity Chain** (chainId: 1625). It enables anyone to deploy an ERC-20 token and launch it via one of **seven configurable modes** — each with distinct mechanics for pricing, distribution, and post-sale behavior.

All tokens are deployed through a single factory contract that manages the full lifecycle: token creation, escrow, presale, token claiming, refunds, liquidity provisioning, and a built-in swap engine.

---

## Architecture

```
User (Frontend)
  └─ /launchpad
       ├─ Dashboard              ← stats, recent projects
       ├─ Create Launch          ← mode selection + multi-step form
       │    └─ LaunchpadFullLaunch.tsx
       ├─ Projects               ← browse all launches
       ├─ Project Detail         ← contribute, claim, refund, manage
       │    └─ LaunchpadProjectDetail.tsx
       ├─ Create Token           ← deploy-only (no presale)
       ├─ Swap                   ← token-to-token swap engine
       ├─ My Launches            ← creator dashboard
       └─ My Contributions       ← investor portfolio

Smart Contracts (Gravity Mainnet)
  └─ LaunchpadFactory  0xB112052cD8dFD98BC11beA0BF42f1edf1dA08225
       ├─ deployToken()          ← DEPLOY_ONLY mode
       ├─ createPresale()        ← All 6 launch modes
       ├─ EscrowVault (per-project, deployed by factory)
       ├─ Swap Engine            ← enableDegenMode() + swap()
       └─ Liquidity Manager      ← addLiquidity() + burnLiquidity()

Database (Supabase)
  └─ launchpad_projects          ← project metadata, social links
  └─ launchpad_contributions     ← per-user contribution records
```

---

## Contract Address

| Contract | Address | Chain |
|----------|---------|-------|
| LaunchpadFactory | `0xB112052cD8dFD98BC11beA0BF42f1edf1dA08225` | Gravity (1625) |

The contract is non-upgradeable and deployed via Hardhat 3.x with viaIR enabled and optimizer runs: 50.

---

## Launch Modes

All modes go through `createPresale()` on-chain — the `mode` parameter (uint8 enum) determines behavior and metadata.

### Mode 0: DEPLOY_ONLY

**Purpose:** Deploy an ERC-20 token without any presale or fundraising.

- Uses `deployToken()` directly (separate function)
- Fee: `deploymentFee` only (currently 2000 G)
- No escrow, no presale, no liquidity management
- Token goes directly to creator's wallet
- Best for: projects that already have funding or want manual distribution

### Mode 1: PRESALE (Default)

**Purpose:** Standard presale with soft/hard caps, optional vesting, and auto-liquidity.

- Uses `createPresale()` with full PresaleConfig
- Fee: `deploymentFee + launchFee` (currently 4000 G total)
- Soft cap: minimum raise to succeed (below = refund eligible)
- Hard cap: maximum raise
- Contribution limits: per-wallet min/max
- Optional whitelist, vesting, and DEX auto-listing
- Escrow holds tokens + G until finalization
- After presale ends: creator calls `finalizePresale()` → liquidity added, tokens claimable

### Mode 2: DEGEN

**Purpose:** High-risk trading mode with swap engine and aggressive price mechanics.

- Created as a presale first (same `createPresale()` flow)
- After presale completes, creator calls `enableDegenMode(projectId, initialPriceInG)`
- This activates the **swap engine** allowing free token↔G trading
- Price discovery is automatic based on supply/demand
- Higher volatility, designed for meme tokens and speculative assets
- Best for: meme coins, community tokens with active trading

### Mode 3: ICO

**Purpose:** Traditional Initial Coin Offering with compliance emphasis.

- Same contract mechanics as PRESALE
- UI emphasizes KYC-ready workflows
- Off-chain KYC verification recommended (not enforced on-chain)
- Typically has longer vesting periods
- Best for: projects seeking institutional credibility

### Mode 4: IDO

**Purpose:** Initial DEX Offering with mandatory liquidity provisioning.

- Same contract mechanics as PRESALE
- UI enforces `autoListEnabled = true` and higher `liquidityPercent` (≥51%)
- After finalization, liquidity is automatically added to the DEX
- LP tokens can be burned permanently via `burnLiquidity()`
- Best for: projects that want instant DEX trading after presale

### Mode 5: TGE

**Purpose:** Token Generation Event with structured vesting schedules.

- Same contract mechanics as PRESALE
- UI enforces `vestingEnabled = true`
- Configurable cliff period (days before any tokens unlock)
- Linear vesting after cliff (daily/weekly unlock)
- TGE unlock percentage (instant release at generation event)
- Best for: projects with investor agreements requiring vesting

### Mode 6: FAIR_LAUNCH

**Purpose:** Equal opportunity distribution — same price, no whales, no whitelist.

- Same contract mechanics as PRESALE
- UI enforces: `whitelistEnabled = false`, `presaleRate == listingRate`
- Anti-whale: max wallet percentage strictly enforced
- No preferential access or tiered pricing
- Best for: community-first projects, DAO tokens

---

## Fee Structure

| Fee | Amount | When |
|-----|--------|------|
| Deployment Fee | 2000 G | Token creation (deploy-only) |
| Launch Fee | 2000 G | Launch/presale setup |
| Total Presale Fee | 4000 G | deploymentFee + launchFee (for createPresale) |
| Platform Fee | 10% | Deducted from contributions at finalization |

Fees are configurable by the contract owner via `setFees()` and `setPlatformFeePercent()`.

---

## Lifecycle

### Standard Presale Flow

```
Creator calls createPresale()
  → Token deployed by factory
  → EscrowVault deployed for this project
  → Project status: PENDING
  → Creator deposits tokens to escrow (depositTokensToEscrow)
  → Creator calls startPresale() when tokens are fully deposited
  → Status: PRESALE_ACTIVE

Users call contribute() with G tokens (msg.value)
  → Contribution recorded on-chain
  → Platform fee deducted
  → Funds held in escrow

Presale ends (endTime passes)
  → Status: PRESALE_ENDED

  If raised >= softCap:
    → Creator calls finalizePresale()
    → Liquidity automatically added to DEX (if configured)
    → Status: LAUNCHED
    → Contributors call claimTokens() (respects vesting schedule)
    → Creator calls withdrawRaisedFunds() for remaining G

  If raised < softCap:
    → Status: FAILED
    → Contributors call requestRefund() to get G back
```

### Degen Mode Flow

```
Standard presale flow completes → Status: LAUNCHED
  → Creator calls enableDegenMode(projectId, initialPriceInG)
  → Swap engine activated
  → Users trade via swap(tokenIn, tokenOut, amountIn, minAmountOut)
  → Price adjusts based on pool mechanics
```

---

## Escrow System

Every project deployed via `createPresale()` gets a dedicated **EscrowVault** contract:

- **Deployed by factory** — not directly by creator
- **Holds both G tokens and ERC-20 tokens**
- **Factory-only release** — only the LaunchpadFactory can withdraw from escrow
- **Per-project isolation** — each project has its own vault
- No creator can access escrow directly — they must go through factory functions

### Escrow Functions

| Function | Who | Action |
|----------|-----|--------|
| `depositTokensToEscrow(projectId, amount)` | Creator | Deposit ERC-20 tokens for presale |
| `getEscrowInfo(projectId)` | Anyone | Read escrow balances |
| `getRequiredTokens(projectId)` | Anyone | Check how many tokens need to be deposited |
| `getAllEscrows()` | Anyone | Get all escrow addresses and balances |
| `adminWithdrawEscrow(projectId, withdrawTokens, withdrawG)` | Owner only | Emergency admin withdrawal |

---

## Swap Engine

The factory includes a built-in swap engine for Degen mode:

```solidity
function swap(
    address tokenIn,
    address tokenOut,
    uint256 amountIn,
    uint256 minAmountOut
) external returns (uint256 amountOut)
```

- Enabled per-project via `enableDegenMode()`
- Supports any pair of tokens deployed via the factory
- Slippage protection via `minAmountOut`
- Emits `SwapExecuted` event with full trade details

---

## Liquidity Management

After a successful presale, liquidity can be managed:

| Function | Purpose |
|----------|---------|
| `addLiquidity(projectId, tokenAmount, lockDays)` | Add token + G to DEX pool (payable) |
| `burnLiquidity(projectId)` | Permanently burn LP tokens (irreversible) |
| `getLiquidityPosition(projectId)` | Read LP position details |

### Liquidity Lock

- LP tokens are locked for `liquidityLockDays` (minimum 30 days)
- After lock expires, creator can withdraw LP tokens
- **Burning LP** is permanent and irreversible — signals strong commitment to investors

---

## Whitelist Management

Creators can manage presale access:

| Function | Purpose |
|----------|---------|
| `addToWhitelist(projectId, address[])` | Add addresses to whitelist |
| `removeFromWhitelist(projectId, address[])` | Remove addresses |
| `isWhitelisted(projectId, user)` | Check whitelist status |

- Whitelist is only enforced when `presaleConfig.whitelistEnabled = true`
- Batch operations supported (array of addresses)
- Creator-only functions

---

## Reputation & Tier System

### User Tiers

| Tier | Description |
|------|-------------|
| 0 | Standard user |
| 1 | Verified contributor |
| 2+ | Higher tiers (admin-assigned) |

- Set by admin via `setUserTier(user, tier)`
- Read via `userTier(address)`

### Creator Reputation

- `creatorReputation(address)` — reputation score (0-100+)
- Updated automatically based on project outcomes
- `ReputationUpdated` event emitted on changes
- Higher reputation = more trust from contributors

### Blacklist

- `setBlacklist(user, status)` — admin can blacklist bad actors
- `blacklisted(address)` — check if user is blacklisted
- Blacklisted users cannot create projects or contribute

---

## Security Architecture

### On-Chain Security

| Feature | Implementation |
|---------|----------------|
| **Escrow Isolation** | Each project has its own EscrowVault contract |
| **Factory-Only Release** | Only the factory contract can withdraw from escrow |
| **Reentrancy Protection** | OpenZeppelin ReentrancyGuard on all state-changing functions |
| **Pausable** | Owner can pause/unpause the entire factory |
| **Input Validation** | All contributions validated against min/max limits |
| **Time Validation** | Start time must be future, end time must be after start |
| **Soft Cap Protection** | Refunds available if soft cap not met |
| **Overflow Protection** | Solidity 0.8.21 built-in overflow checks |

### Economic Security

| Feature | Implementation |
|---------|----------------|
| **Platform Fee** | 10% platform fee prevents spam launches |
| **Deployment Fee** | 2000 G per token deployment deters scam tokens |
| **Launch Fee** | 2000 G additional for presale launch |
| **Contribution Limits** | Per-wallet min/max prevents dust attacks and whale domination |
| **Max Wallet Percent** | Configurable max token holding per wallet |
| **Liquidity Lock** | Minimum 30 days liquidity lock prevents rug pulls |
| **LP Burn** | Permanent LP burn option for maximum trust |

### Access Control

| Function | Access |
|----------|--------|
| `createPresale`, `deployToken` | Any non-blacklisted user |
| `contribute` | Whitelisted users (if enabled) or any non-blacklisted user |
| `startPresale`, `depositTokensToEscrow` | Project creator only |
| `finalizePresale`, `withdrawRaisedFunds` | Project creator only |
| `enableDegenMode` | Project creator only |
| `addToWhitelist`, `removeFromWhitelist` | Project creator only |
| `setFees`, `setTreasury`, `setUserTier`, `setBlacklist` | Contract owner only |
| `pause`, `unpause` | Contract owner only |
| `adminWithdrawEscrow` | Contract owner only |
| `withdrawTreasury` | Contract owner only |

### Known Risks & Mitigations

| Risk | Mitigation |
|------|-----------|
| Creator rug pull | Escrow system prevents direct token/fund access. Liquidity lock/burn. |
| Soft cap not met | Automatic refund eligibility. Contributors can call `requestRefund()`. |
| Degen mode volatility | Clearly labeled as high-risk. Separate mode activation step. |
| Front-running | `minAmountOut` slippage protection on swaps |
| Admin key compromise | Multi-sig treasury recommended. Emergency pause available. |

---

## Frontend Files Reference

### Pages

| File | Route | Purpose |
|------|-------|---------|
| `src/pages/Launchpad.tsx` | `/launchpad` | Main launchpad page with sidebar navigation |
| `src/pages/LaunchpadProjectDetail.tsx` | `/launchpad/project/:id` | Individual project page (contribute, claim, manage) |

### Components

| File | Purpose |
|------|---------|
| `src/components/launchpad/LaunchpadFullLaunch.tsx` | Multi-step creation form (all 6 launch modes) |
| `src/components/launchpad/LaunchpadTokenDeploy.tsx` | Deploy-only token form (DEPLOY_ONLY mode) |
| `src/components/launchpad/LaunchpadProjects.tsx` | Project listing grid |
| `src/components/launchpad/LaunchpadSwap.tsx` | Token swap UI |
| `src/components/launchpad/LaunchpadChart.tsx` | Price / contribution charts |
| `src/components/launchpad/LaunchpadSpotlight.tsx` | Featured projects spotlight |
| `src/components/launchpad/LaunchpadStats.tsx` | Platform statistics display |

### Hooks

| File | Purpose |
|------|---------|
| `src/hooks/useLaunchpadFactory.ts` | **Main hook** — all read/write contract interactions |
| `src/hooks/useLaunchpadProjects.ts` | Supabase queries for project listings, user data |
| `src/hooks/useContractEventListeners.ts` | Real-time on-chain event listeners |
| `src/hooks/useGTokenPrice.ts` | G token price from CoinGecko |

### Key Exports from `useLaunchpadFactory.ts`

**Write Functions:**
- `deployToken(config)` — deploy token only
- `createPresale(tokenConfig, presaleConfig)` — create any launch mode
- `contribute(projectId, amount)` — contribute G to presale
- `claimTokens(projectId)` — claim tokens after presale
- `requestRefund(projectId)` — request refund on failed presale
- `startPresale(projectId)` — activate presale (creator)
- `finalizePresale(projectId)` — finalize after end time (creator)
- `depositTokensToEscrow(projectId, amount)` — deposit tokens (creator)
- `enableDegenMode(projectId, initialPriceInG)` — activate degen (creator)
- `addLiquidity(projectId, tokenAmount, lockDays, gAmount)` — add LP
- `burnLiquidity(projectId)` — permanently burn LP tokens
- `addToWhitelist(projectId, addresses[])` — whitelist users
- `removeFromWhitelist(projectId, addresses[])` — remove from whitelist
- `withdrawRaisedFunds(projectId)` — withdraw G after success (creator)
- `swap(tokenIn, tokenOut, amountIn, minAmountOut)` — swap tokens
- `adminWithdrawEscrow(projectId, withdrawTokens, withdrawG)` — admin only

**Read Hooks:**
- `useLaunchpadStats()` — project count, total volume, fees
- `useLaunchpadProject(id)` — single project on-chain data
- `useUserContribution(projectId, address)` — user's contribution
- `useLaunchpadEscrows()` — all escrows (admin)
- `useEscrowInfo(projectId)` — single escrow balances
- `useCreatorWithdrawable(projectId)` — withdrawable G for creator
- `useRequiredTokens(projectId)` — required vs deposited tokens

---

## Creation Flow (UI)

The `LaunchpadFullLaunch` component uses a 5-step wizard:

### Step 1: Mode & Token
- Select launch mode (6 options with visual cards)
- Enter token name, symbol, total supply, presale allocation
- Project description and media URLs
- Social links (website, Twitter, Telegram, Discord, Medium, GitHub)

### Step 2: Sale Configuration
- Token price and listing price
- Soft cap and hard cap
- Min/max contribution per wallet
- Mode-specific sections (DEGEN initial price, FAIR_LAUNCH lockdown info)

### Step 3: Timeline & Access
- Start and end time (datetime picker)
- Whitelist toggle (disabled for FAIR_LAUNCH)
- KYC toggle (emphasized for ICO)
- Anti-bot protection

### Step 4: Advanced Features
- **Vesting** tab: cliff period, vesting duration, instant release % (emphasized for TGE)
- **Liquidity** tab: auto-list toggle, LP %, lock duration (mandatory for IDO)
- **Extras** tab: burn unsold, enable refunds, max wallet %

### Step 5: Review & Launch
- Visual mode summary with colored header
- 4-panel grid: Token, Sale, Timeline, Features
- Feature badges
- Fee display with on-chain amount
- Mode-specific warnings
- Launch button with wallet confirmation

---

## Database Schema

### `launchpad_projects`

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key |
| `token_name` | TEXT | Token name |
| `token_symbol` | TEXT | Token symbol |
| `token_address` | TEXT | Deployed token contract address |
| `token_description` | TEXT | Project description |
| `token_logo_url` | TEXT | Logo image URL |
| `token_banner_url` | TEXT | Banner image URL |
| `total_supply` | NUMERIC | Total token supply |
| `tokens_for_sale` | NUMERIC | Tokens allocated for presale |
| `mode` | TEXT | Launch mode (PRESALE, DEGEN, etc.) |
| `status` | TEXT | Current status (pending, live, ended, etc.) |
| `soft_cap` | NUMERIC | Soft cap in G |
| `hard_cap` | NUMERIC | Hard cap in G |
| `min_contribution` | NUMERIC | Min contribution per wallet (G) |
| `max_contribution` | NUMERIC | Max contribution per wallet (G) |
| `token_price` | NUMERIC | Token price in G |
| `start_time` | TIMESTAMPTZ | Presale start time |
| `end_time` | TIMESTAMPTZ | Presale end time |
| `vesting_enabled` | BOOL | Whether vesting is active |
| `vesting_cliff_days` | INT | Days before vesting starts |
| `vesting_duration_days` | INT | Days for full vesting |
| `tge_unlock_percent` | INT | % unlocked at TGE |
| `whitelist_enabled` | BOOL | Whitelist-only presale |
| `listing_price` | NUMERIC | DEX listing price (G) |
| `liquidity_percent` | INT | % of raised funds → LP |
| `website_url` | TEXT | Project website |
| `twitter_url` | TEXT | Twitter/X link |
| `telegram_url` | TEXT | Telegram group |
| `discord_url` | TEXT | Discord server |
| `creator_wallet` | TEXT | Creator's wallet address |
| `factory_address` | TEXT | Factory contract address |
| `escrow_address` | TEXT | Escrow vault address |
| `chain_project_id` | INT | On-chain project ID |
| `raised_amount` | NUMERIC | Total G raised (cached) |
| `participants_count` | INT | Number of contributors (cached) |
| `is_verified` | BOOL | Admin-verified project |

### `launchpad_contributions`

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key |
| `project_id` | UUID | FK → launchpad_projects |
| `wallet_address` | TEXT | Contributor wallet |
| `amount` | NUMERIC | G contributed |
| `tokens_allocated` | NUMERIC | Tokens to receive |
| `tokens_claimed` | NUMERIC | Tokens already claimed |
| `tx_hash` | TEXT | Contribution transaction hash |

---

## Events (On-Chain)

| Event | Emitted When |
|-------|-------------|
| `TokenDeployed` | Token created via factory |
| `ProjectCreated` | Project created (any mode) |
| `PresaleStarted` | Presale activated |
| `ContributionMade` | User contributes G |
| `TokensClaimed` | User claims tokens |
| `RefundProcessed` | User gets refund |
| `ProjectLaunched` | Presale finalized successfully |
| `LiquidityAdded` | LP added to DEX |
| `LiquidityLocked` | LP tokens locked |
| `LiquidityBurned` | LP tokens burned permanently |
| `SwapExecuted` | Token swap completed |
| `DegenModeEnabled` | Degen trading activated |
| `RaisedFundsWithdrawn` | Creator withdraws raised G |
| `TokensDeposited` | Creator deposits to escrow |
| `ReputationUpdated` | Creator reputation changed |
| `UserTierUpdated` | User tier changed (admin) |
| `ProjectCancelled` | Project cancelled |
| `FeesUpdated` | Fee structure changed (admin) |
| `PlatformFeeUpdated` | Platform fee % changed (admin) |
| `TreasuryUpdated` | Treasury address changed (admin) |
| `AdminEscrowWithdrawal` | Emergency admin withdrawal |

---

## Admin Functions

| Function | Purpose | Risk Level |
|----------|---------|-----------|
| `setFees(deployFee, launchFee)` | Update deployment/launch fees | Medium |
| `setPlatformFeePercent(percent)` | Update platform fee (max 20%) | Medium |
| `setTreasury(address)` | Change treasury address | High |
| `setUserTier(user, tier)` | Assign user tier | Low |
| `setBlacklist(user, status)` | Ban/unban users | Medium |
| `pause()` / `unpause()` | Emergency stop | Critical |
| `withdrawTreasury()` | Withdraw collected fees | High |
| `adminWithdrawEscrow(id, tokens, g)` | Emergency escrow withdrawal | Critical |

---

## Diagnostic & Testing

### Diagnostic Pages
- `/launchpad` → Dashboard with live stats
- `/launchpad/project/:id` → Individual project with on-chain data

### Diagnostic Scripts
```bash
node check-factory-registration.mjs    # Verify factory contract
node debug-v3-phases.mjs               # Debug V3 phase config
node check-v3-verification.mjs         # Check V3 contract verification
```

### Testing a Launch
1. Connect wallet on Gravity mainnet
2. Navigate to `/launchpad` → Create Launch
3. Select mode and fill token details
4. Configure sale parameters
5. Set timeline (start must be in future)
6. Configure features (vesting, liquidity, etc.)
7. Review and confirm (requires deployment fee + launch fee in G)
8. After TX confirms, navigate to project page
9. Deposit tokens to escrow
10. Start presale when tokens are deposited
11. Wait for contributions
12. After end time: finalize presale
13. For DEGEN: enable degen mode with initial price
