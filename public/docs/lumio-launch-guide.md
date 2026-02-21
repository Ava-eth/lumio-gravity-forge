# Lumio Launch — The Complete Guide to Lumio's Token Launchpad

*Your zero-knowledge, trustless token deployment & presale platform on Gravity Chain.*

---

## 🚀 What is Lumio Launch?

**Lumio Launch** is a fully on-chain token launchpad built on the Gravity Chain. It allows anyone to deploy custom ERC-20 tokens, create presales with escrow protection, swap tokens, and manage liquidity — all powered by **G Token**, the native currency of Gravity Chain.

Whether you're a project creator looking to launch your next token, or an investor hunting for early opportunities, Lumio Launch provides the tools, transparency, and trust layer you need.

---

## 📍 How to Access

Navigate to the **Launchpad** section from the Lumio platform:
- Click **"Launchpad"** in the footer or main navigation
- URL: `lumio-marketplace.lovable.app/launchpad`

You'll be greeted by the **Dashboard** — the central hub of the launchpad.

---

## 🏠 Dashboard — The Command Center

![Dashboard View](/docs/screenshots/dashboard.png)

The Dashboard is the first thing you see when entering the Launchpad. It provides a bird's-eye view of the entire ecosystem.

### What You'll See:

**Hero Section — "Zero-Knowledge Token Deployment"**
- A bold header introducing the platform
- **Connect Wallet** button to link your Gravity Chain wallet (MetaMask, WalletConnect, etc.)
- **Learn More** link for additional documentation

**Global Statistics Panel (Top Right)**
The stats panel shows real-time platform metrics:
| Metric | Description |
|---|---|
| **Total Liquidity Raised** | Total G tokens raised across all projects |
| **Total Projects** | Number of tokens deployed on the platform |
| **Total Participants** | Sum of all contributors across all presales |
| **Live Presales** | Number of currently active presales |

**Recent Projects Section**
Below the hero, you'll find project cards with filter tabs:
- **All** — Show every project
- **🟢 Live** — Currently accepting contributions
- **Upcoming** — Scheduled but not yet started
- **Ended** — Completed presales

**Quick Stats Bar**
Four summary cards showing:
- Live Projects count
- Total Raised (in G)
- Participants count
- Upcoming count

---

## 📋 Sidebar Navigation

The left sidebar is your main navigation within the launchpad. Here's every section:

| Section | Sub-Items | Description |
|---|---|---|
| **Dashboard** | — | Main overview page |
| **Launchpad** | Create Presale, Lumio Launch | Create or browse token launches |
| **Token** | Create Token, Swap | Deploy tokens or trade them |
| **Lock** | Create Lock *(Coming Soon)* | Lock liquidity or tokens |
| **Airdrops** | *(Coming Soon)* | Token airdrop tool |
| **Leaderboard** | *(Coming Soon)* | Top projects & contributors |
| **My Launches** | — | View your created projects (wallet required) |
| **My Contributions** | — | Track your investments (wallet required) |

---

## 🪙 Create Token — Deploy Your Own ERC-20

![Create Token View](/docs/screenshots/create-token.png)

### What It Does
The **Create Token** feature lets you deploy a fully custom ERC-20 token directly to the Gravity Chain through the LaunchpadFactory smart contract.

### How to Use
1. Navigate to **Token → Create Token** in the sidebar
2. **Connect your wallet** (required)
3. Fill in the token configuration form:

| Field | Description | Required |
|---|---|---|
| **Token Name** | Full name of your token (e.g., "My Project") | ✅ |
| **Token Symbol** | Ticker symbol (e.g., "MPT") | ✅ |
| **Decimals** | Token precision (6–18, default: 18) | ✅ |
| **Total Supply** | Initial token supply | ✅ |
| **Max Supply** | Maximum mintable supply (0 = unlimited) | Optional |
| **Mintable** | Can new tokens be minted after deployment? | Optional |
| **Burnable** | Can tokens be burned? | Optional |
| **Pausable** | Can transfers be paused? | Optional |
| **Burn on Transfer** | Auto-burn percentage per transfer (basis points) | Optional |
| **Tax on Transfer** | Tax percentage per transfer (basis points) | Optional |
| **Tax Receiver** | Wallet that receives the transfer tax | Optional |
| **Reflections** | Enable holder reward redistribution | Optional |

4. Pay the **deployment fee** (2,000 G) and confirm the transaction
5. Your token is deployed instantly to Gravity Chain!

### Cost
- **Deployment Fee:** 2,000 G (paid to platform treasury)

---

## 🎯 Create Presale — Launch a Token Sale

![Create Presale View](/docs/screenshots/create-presale.png)

### What It Does
Create a structured presale for your token with escrow protection, soft/hard caps, whitelisting, vesting schedules, and automatic liquidity provisioning.

### How to Use
1. Navigate to **Launchpad → Create Presale**
2. **Connect your wallet**
3. Complete the multi-step form:

**Step 1: Token Configuration**
- Same fields as Create Token (name, symbol, supply, etc.)

**Step 2: Presale Parameters**

| Field | Description |
|---|---|
| **Soft Cap** | Minimum amount to raise (in G). If not reached, contributors get refunds |
| **Hard Cap** | Maximum amount to raise (in G). Presale ends when reached |
| **Min Contribution** | Minimum G per wallet |
| **Max Contribution** | Maximum G per wallet |
| **Presale Rate** | How many tokens per 1 G during presale |
| **Listing Rate** | How many tokens per 1 G at DEX listing (usually lower than presale rate) |
| **Start Time** | When the presale begins accepting contributions |
| **End Time** | When the presale closes |
| **Liquidity %** | Percentage of raised funds allocated to liquidity (30–100%) |
| **Liquidity Lock** | How long liquidity is locked (minimum 30 days) |

**Step 3: Optional Features**

| Feature | Description |
|---|---|
| **Whitelist** | Restrict contributions to approved wallets |
| **Vesting** | Release tokens gradually (cliff + duration) |
| **TGE Unlock %** | Percentage of tokens unlocked immediately at launch |

4. Pay the **total fee** (2,000 G deployment + 2,000 G launch = **4,000 G**)
5. **Deposit tokens to escrow** before the presale starts
6. Your presale goes live at the scheduled start time!

### Presale Lifecycle

```
PENDING → PRESALE_ACTIVE → PRESALE_ENDED → LAUNCHED (or FAILED)
```

1. **Pending** — Presale created, awaiting token deposit and start time
2. **Active** — Accepting contributions from participants
3. **Ended** — Time expired or hard cap reached
4. **Launched** — Soft cap met, tokens distributed, liquidity added
5. **Failed** — Soft cap not reached, refunds enabled

### Fee Structure
- **Platform Fee:** 10% of each contribution goes to the treasury
- **Net Contribution:** 90% goes to the project escrow
- **Deployment + Launch Fee:** 4,000 G total

---

## 🌐 Lumio Launch — Browse All Projects

![Lumio Launch View](/docs/screenshots/lumio-launch.png)

### What It Does
The **Lumio Launch** page is the marketplace where you discover and participate in token launches.

### Features
- **Search Bar** — Search by token name, symbol, or contract address
- **Filter Tabs** — All, Live, Upcoming, Ended
- **Stats Overview** — Live projects, total raised, participants, upcoming count
- **Project Cards** — Visual cards for each launch

### Project Card Details
Each project card shows at a glance:

| Info | Description |
|---|---|
| **Token Logo & Name** | Project branding |
| **Symbol** | Ticker (e.g., $TEST) |
| **Verified Badge** | Blue check for verified projects |
| **Status** | 🟢 Live, ⏳ Upcoming, or ✅ Ended |
| **Progress Bar** | Visual fundraise progress (raised / hard cap) |
| **Soft Cap** | Minimum raise target |
| **Price** | Token price in G |
| **Participants** | Number of contributors |
| **Time Left** | Countdown to presale end |
| **Reputation** | Creator trust score (out of 100) |
| **Tags** | PRESALE, Verified badges |
| **Contribute Button** | Direct link to project detail page |

---

## 📊 Project Detail Page — Deep Dive

![Project Detail View](/docs/screenshots/project-detail.png)

When you click on a project card or the **Contribute** button, you're taken to the full project detail page.

### Layout

**Header Section**
- Token logo, name, verified badge, and LIVE status
- Countdown timer ("Ends in X days")
- Links: Website, Twitter, Share

**Tab Navigation**
- **Overview** — Main project information
- **Tokenomics** — Supply distribution and allocation
- **Chart** — Price and raise history

### Overview Tab

**Raise Progress**
- Current amount raised vs hard cap (e.g., "47.16 G / 100 G")
- Visual progress bar with percentage
- Soft cap indicator
- Active/Inactive status

**Key Metrics**
| Metric | Example |
|---|---|
| Participants | 14 |
| Token Price | 0.0001 G |
| Min Contribution | 0.1 G |
| Max Contribution | 5 G |

**Schedule**
- Start Time (e.g., "February 17th, 2026 at 6:39 AM")
- End Time (e.g., "March 15th, 2026 at 7:40 AM")

**Features Grid**
Six feature tiles showing:
- **Type** — PRESALE / DEGEN / ICO / IDO / TGE / FAIR_LAUNCH
- **Verified** — Yes/No
- **KYC** — Galxe Verified status
- **Vesting** — Enabled/Disabled
- **Whitelist** — Public/Private
- **Auto-List** — Manual/Automatic

**Creator Section**
- Creator name or "Anonymous"
- Wallet address (truncated, with copy button)
- Reputation Score (e.g., 50/100)
- KYC verification badge

### Contribute Panel (Right Sidebar)
- **Connect Wallet** button to participate
- **Token Contract** address with copy and explorer links
- **Safety** indicators

### How to Contribute
1. Connect your wallet on the project detail page
2. Enter your contribution amount (between min and max)
3. Confirm the transaction (10% platform fee is deducted automatically)
4. Your tokens are allocated based on the presale rate
5. After launch, claim your tokens (instant or vested depending on config)

---

## 🔄 Swap — Trade Tokens

![Swap View](/docs/screenshots/swap.png)

### What It Does
The built-in **Swap** engine allows you to trade between G token and any launched project token without leaving the platform.

### Current Status
⚠️ **Coming Soon** — The swap feature is currently pending full AMM liquidity pool integration. The UI is ready but trading is not yet active.

### Planned Features
- Buy project tokens with G
- Sell project tokens for G
- Swap between listed tokens
- Slippage protection
- LP fee sharing

---

## 🔒 Lock — Liquidity & Token Locking

### What It Does
Lock liquidity or tokens for a specified duration to build trust with your community.

### Current Status
⚠️ **Coming Soon** — The Lock feature is under development.

### Planned Features
- Time-locked liquidity positions
- Permanent liquidity burns
- Token vesting locks
- Public lock verification

---

## 💼 My Launches — Creator Dashboard

### What It Does
View and manage all the projects you've created on the platform.

### Requirements
- Wallet must be connected

### What You'll See
- List of all your launched projects
- Status of each (Pending, Live, Ended, Failed)
- Raised amounts and participant counts
- Actions: Deposit tokens, start presale, withdraw funds

---

## 📈 My Contributions — Investor Portfolio

### What It Does
Track all your investments across every project on the launchpad.

### Requirements
- Wallet must be connected

### What You'll See
- All projects you've contributed to
- Your contribution amount per project
- Tokens allocated and claimed
- Refund status (if presale failed)
- Claim tokens button (after successful launches)

---

## 🔐 How Funds Are Protected — The Escrow System

Every presale on Lumio Launch uses a dedicated **Escrow Vault** smart contract. Here's how it works:

### Fund Flow

```
Contributor sends G → 10% to Treasury (platform fee) → 90% to Escrow Vault
```

### Escrow Rules
1. **Immutable** — Once deployed, escrow rules cannot be changed
2. **Deterministic Release** — Funds are released only when conditions are met
3. **Refund Protection** — If soft cap isn't reached, contributors get their 90% back
4. **Creator Withdrawal** — Only after successful launch, minus liquidity allocation
5. **On-Chain Proof** — All balances are verifiable on-chain

### What Happens After a Successful Presale?
1. Token status changes to **LAUNCHED**
2. Liquidity is automatically added (based on liquidity %)
3. Liquidity is locked for the specified duration
4. Contributors can claim their tokens (instantly or through vesting)
5. Creator can withdraw raised funds (minus liquidity portion)

### What Happens If Presale Fails?
1. Token status changes to **FAILED** (soft cap not reached)
2. Contributors can request a refund of their net contribution (90%)
3. The 10% platform fee is non-refundable
4. Creator's reputation score decreases

---

## 🏆 Reputation & Trust System

Every project creator has a **Reputation Score** (0–100) that reflects their trustworthiness:

| Action | Score Impact |
|---|---|
| Successful presale launch | +10 |
| Burning liquidity | +20 |
| Failed presale (soft cap not met) | -5 |
| Base score for new creators | 50 |

The reputation score is displayed on every project card and detail page, helping investors make informed decisions.

---

## 🎮 Coming Soon Features

| Feature | Status | Description |
|---|---|---|
| **Airdrops** | 🔜 Soon | Distribute tokens to holders |
| **Leaderboard** | 🔜 Soon | Top projects, creators, and contributors |
| **Lock** | 🔜 Soon | Lock liquidity and tokens |
| **Degen Mode** | Available | Instant price discovery, no presale |
| **ICO/IDO/TGE** | Available | Multiple launch modes |
| **Fair Launch** | Available | No presale, direct listing |

---

## 🛠 Technical Architecture

### Smart Contracts
- **LaunchpadFactory** — Main contract governing all operations
- **ProjectToken** — ERC-20 token deployed per project
- **EscrowVault** — Dedicated fund vault per presale

### Chain
- **Gravity Chain** — All transactions settled on-chain
- **G Token** — Native currency used for all platform operations

### Frontend
- Real-time updates via Supabase subscriptions
- Wallet connection via WagmiJS (MetaMask, WalletConnect)
- Responsive design for desktop and mobile

---

## ❓ FAQ

**Q: How much does it cost to launch a token?**
A: Deploying a token costs 2,000 G. Creating a presale costs an additional 2,000 G (total: 4,000 G).

**Q: What is the platform fee?**
A: 10% of every contribution goes to the platform treasury. This fee is paid by contributors, not project creators.

**Q: Can I get a refund?**
A: Yes, if the presale fails to reach its soft cap. You'll receive 90% back (the 10% platform fee is non-refundable).

**Q: What wallets are supported?**
A: MetaMask, WalletConnect, and any EVM-compatible wallet on Gravity Chain.

**Q: Is there vesting?**
A: Optional. Project creators can configure cliff periods and gradual vesting schedules.

**Q: How do I verify my project?**
A: Verification is managed by the Lumio team. Verified projects display a blue check badge.

**Q: What is Degen Mode?**
A: Degen Mode enables instant buy/sell without a traditional presale. Token price is derived dynamically from G token price and allocation ratio.

---

## 📞 Support & Community

- **Help Center** — Available via the footer "Help" link
- **Twitter** — Follow for updates
- **Discord** — Join the community

---

*Last updated: February 2026*
*Lumio Launch — Trustless, permissionless token deployment.*
