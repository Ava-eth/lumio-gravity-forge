/**
 * Local AI Agent Engine — keyword-matching + action-suggestion system
 * Replaces the DeepSeek API call with zero API cost.
 * Feels conversational while being entirely client-side.
 */

import type { AIAction } from '@/hooks/useAIActions';

interface AgentResponse {
  reply: string;
  actions?: Partial<AIAction>[];
  images?: { id: number; svg: string }[];
  metadata?: Record<string, unknown>[];
  /** Context tag passed back so the agent can track workflow state */
  workflowHint?: string;
}

/* ═══════════ Knowledge Base ═══════════ */

interface KBEntry {
  keywords: string[];
  /** Match if ALL keywords appear (AND logic). Default false = any keyword (OR). */
  matchAll?: boolean;
  reply: string;
  actions?: Partial<AIAction>[];
  /** If set, the response carries a workflowHint for follow-up routing */
  workflowHint?: string;
  /** Priority boost — higher = preferred when scores tie */
  priority?: number;
}

const KNOWLEDGE_BASE: KBEntry[] = [
  // ─── Greetings ───
  {
    keywords: ['hello', 'hi', 'hey', 'gm', 'good morning', 'good evening', 'sup', 'yo'],
    reply: "Hey there! 👋 I'm the Lumio Market Agent. How can I help you today?\n\n**Quick actions:**\n- Browse NFTs & collections\n- Deploy tokens or presales\n- Swap tokens on DegenSwap\n- Check your portfolio\n\nJust tell me what you'd like to do!",
  },

  // ─── Contact Support / Talk to Admin ───
  {
    keywords: ['support', 'admin', 'help ticket', 'contact admin', 'talk to human', 'report issue', 'ticket', 'contact support', 'human', 'agent support', 'speak to someone'],
    reply: "I'll connect you with our **support team** right away! 🎧\n\nYou can:\n- **Open a support ticket** — describe your issue and our team will respond\n- **Request admin chat** — for urgent matters\n\nClick the button below to open the support form.",
    actions: [
      { type: 'open_support' as any, label: 'Open Support Chat', description: 'Submit a ticket or request admin help' },
    ],
  },

  // ═══════════════════════════════════════════════════════════════
  // GUIDED WORKFLOW: Deploy Collection → Metadata → Upload → Mint
  // ═══════════════════════════════════════════════════════════════

  // Step 1: Deploy a collection (enhanced with workflow awareness)
  {
    keywords: ['deploy', 'collection', 'nft collection', 'create collection', 'new collection'],
    priority: 10,
    reply: "Let's **deploy your NFT collection**! 🚀\n\nI support both **Gravity Chain** and **Monad**. Make sure your wallet is connected to the right network.\n\n**What I'll need:**\n- Collection name & symbol\n- Max supply\n- Mint price per NFT\n- Royalty percentage (0-10%)\n\nClick below to go to the collection creator, or tell me the details and I'll set it up for you!\n\n> **Tip:** After deployment, I'll guide you through adding metadata, uploading images to IPFS, and setting up your collection for minting.",
    actions: [
      { type: 'navigate', label: 'Create Collection', description: 'Deploy via UI wizard', params: { path: '/create' } },
    ],
    workflowHint: 'deploy_collection',
  },

  // Step 2: Post-deployment — "What should I do next?" after deploy_collection
  {
    keywords: ['collection', 'deployed', 'what should i do next', 'deploy', 'completed', 'created', 'transaction submitted', 'create collection'],
    matchAll: false,
    priority: 15,
    reply: "🎉 **Collection deployed successfully!**\n\nHere's what to do next:\n\n**Step 1 → Add Metadata**\nYour NFTs need metadata (name, description, image, traits). I can help you:\n- **Generate metadata** from a template\n- **Upload your own** metadata files\n\n**Step 2 → Upload to IPFS**\nOnce metadata is ready, I'll upload it to IPFS/R2 storage and set the base URI on your contract.\n\n**Step 3 → Mint NFTs**\nAfter metadata is set, you can start minting!\n\nWhat would you like to do first?",
    actions: [
      { type: 'navigate' as any, label: '📝 Generate Metadata', description: 'Create metadata from a template', params: { prompt: 'generate metadata for my collection' } },
      { type: 'navigate' as any, label: '📤 Upload Metadata to IPFS', description: 'Upload existing metadata folder', params: { prompt: 'upload metadata to ipfs' } },
      { type: 'navigate', label: '👤 View My Collections', description: 'Go to profile to manage', params: { path: '/profile' } },
    ],
    workflowHint: 'post_deploy',
  },

  // Step 2a: Generate metadata
  {
    keywords: ['generate metadata', 'create metadata', 'metadata template', 'make metadata', 'build metadata', 'metadata for my collection'],
    priority: 12,
    reply: "📝 **Let's create your NFT metadata!**\n\nTell me about your collection and I'll generate the metadata files:\n\n**I need:**\n1. **Collection name** (e.g., \"Cosmic Cats\")\n2. **Number of NFTs** (how many metadata files?)\n3. **Description template** (what each NFT represents)\n4. **Traits/attributes** (e.g., background, color, rarity)\n\n**Example:** *\"Generate 10 metadata files for 'Cosmic Cats' with traits: background (space, galaxy, nebula), fur (orange, black, white), eyes (green, blue, gold)\"*\n\nOr if you already have your metadata ready, I can help you **upload it directly** to IPFS!",
    actions: [
      { type: 'navigate' as any, label: '📤 Upload Existing Metadata', description: 'I already have metadata files', params: { prompt: 'upload metadata to ipfs' } },
    ],
    workflowHint: 'generate_metadata',
  },

  // Step 2b: Upload metadata to IPFS
  {
    keywords: ['upload metadata', 'upload to ipfs', 'ipfs upload', 'upload folder', 'set metadata', 'upload images', 'upload nft'],
    priority: 12,
    reply: "📤 **Upload Metadata to IPFS**\n\nI'll upload your metadata and images to decentralized storage, then set the base URI on your collection contract.\n\n**How it works:**\n1. Your files are uploaded to **Cloudflare R2** (reliable & fast)\n2. I set the **baseURI** on your NFT contract on-chain\n3. Metadata syncs automatically with Lumio\n\n**Options:**\n- If you used the **Metadata Builder** above, click \"Upload & Set Metadata\"\n- Or go to your **Profile → Collection → Set Base URI** to do it manually\n- You can also paste an existing IPFS URI (e.g., `ipfs://QmXXX.../`)\n\n**Supported on:** Gravity Chain & Monad",
    actions: [
      { type: 'navigate', label: '👤 My Collections', description: 'Manage collection metadata', params: { path: '/profile' } },
    ],
    workflowHint: 'upload_metadata',
  },

  // Step 3: Set base URI
  {
    keywords: ['set base uri', 'base uri', 'set uri', 'update uri', 'metadata uri', 'set baseuri'],
    priority: 12,
    reply: "🔗 **Set Base URI on your collection**\n\nThe base URI tells your NFT contract where to find metadata files.\n\n**Format:** `https://your-storage.com/folder/` or `ipfs://QmHash/`\n- The contract appends `tokenId.json` → e.g., `baseURI/0.json`, `baseURI/1.json`\n- Make sure the URI ends with `/`\n\n**How to set it:**\n1. Go to **Profile** → select your collection\n2. Click **\"Set Base URI\"**\n3. Paste your URI and confirm the transaction\n\nOr tell me the **collection address** and **URI** and I'll do it right here!",
    actions: [
      { type: 'navigate', label: 'Go to Profile', description: 'Set base URI from collection page', params: { path: '/profile' } },
    ],
    workflowHint: 'set_base_uri',
  },

  // Step 4: Mint NFTs (post-metadata)
  {
    keywords: ['mint nft', 'start minting', 'mint from collection', 'ready to mint', 'how to mint'],
    priority: 12,
    reply: "⛏️ **Ready to mint!**\n\nNow that your metadata is set, you can start minting NFTs.\n\n**From your collection page:**\n1. Go to **Profile** → select your deployed collection\n2. Click **\"Mint NFTs\"**\n3. Choose quantity and confirm the transaction\n\n**Mint phases (V3 collections):**\n- **OG Phase** — for OG allowlisted wallets\n- **Whitelist Phase** — for WL holders\n- **Public Phase** — open to everyone\n\n**Or** visit **Live Mints** to see all active collections you can mint from.\n\n**Costs:**\n- Gravity: 50 G per NFT\n- Monad: 50 MON per NFT",
    actions: [
      { type: 'navigate', label: 'My Collections', description: 'Mint from your collection', params: { path: '/profile' } },
      { type: 'navigate', label: 'Live Mints', description: 'Browse active mints', params: { path: '/live' } },
    ],
    workflowHint: 'mint_nfts',
  },

  // Complete guided workflow prompt
  {
    keywords: ['full workflow', 'step by step', 'guide me', 'walk me through', 'end to end', 'full process'],
    priority: 15,
    reply: "🗺️ **Complete NFT Collection Workflow**\n\nHere's the full process from start to finish:\n\n**1. Deploy Collection** → Create your NFT smart contract\n**2. Prepare Metadata** → Generate or create JSON files + images\n**3. Upload to Storage** → Upload metadata folder to IPFS/R2\n**4. Set Base URI** → Point your contract to the metadata\n**5. Configure Phases** → Set up mint phases (OG, WL, Public)\n**6. Start Minting** → Mint NFTs or open to public\n**7. List on Marketplace** → Sell your NFTs on Lumio\n\nWorks on **Gravity Chain** and **Monad**!\n\nWhich step would you like to start with?",
    actions: [
      { type: 'navigate', label: '🚀 Deploy Collection', description: 'Start from step 1', params: { path: '/create' } },
      { type: 'navigate', label: '👤 My Collections', description: 'Continue from where you left off', params: { path: '/profile' } },
    ],
  },

  // ═══════════════════════════════════════════════════════════════
  // ORIGINAL KB ENTRIES (existing functionality preserved)
  // ═══════════════════════════════════════════════════════════════

  // ─── NFT Listing ───
  {
    keywords: ['list', 'sell', 'nft'],
    reply: "To **list an NFT** for sale on Lumio:\n\n1. Go to your **Profile** → NFTs tab\n2. Click the NFT you want to sell\n3. Click **\"List for Sale\"** and set your price\n4. Confirm the transaction in your wallet\n\n**Tips:**\n- Check the floor price before listing\n- Listings can be cancelled anytime\n- Platform fee is applied on sale\n\nWould you like me to take you to your profile or check floor prices?",
    actions: [
      { type: 'navigate', label: 'Go to My Profile', description: 'View your NFTs', params: { path: '/profile' } },
      { type: 'navigate', label: 'Browse Marketplace', description: 'See listed NFTs', params: { path: '/marketplace' } },
    ],
  },

  // ─── Buy NFT ───
  {
    keywords: ['buy', 'purchase', 'nft'],
    reply: "To **buy an NFT** on Lumio:\n\n1. Browse the **Marketplace** or **Collections** page\n2. Find an NFT you like and click on it\n3. Click **\"Buy Now\"** (for fixed-price) or **\"Make Offer\"**\n4. Confirm the transaction in your wallet\n\n**Pro tips:**\n- Use collection offers to bid on any NFT in a collection\n- Check the price history before buying\n- Make sure you have enough G tokens for gas",
    actions: [
      { type: 'navigate', label: 'Browse Marketplace', description: 'Find NFTs for sale', params: { path: '/marketplace' } },
      { type: 'navigate', label: 'View Collections', description: 'Browse all collections', params: { path: '/collections' } },
    ],
  },

  // ─── Minting ───
  {
    keywords: ['mint', 'create', 'nft'],
    reply: "**Minting NFTs on Lumio:**\n\n1. Go to **Create** to deploy your own collection\n2. Or visit **Live Mints** to mint from existing collections\n3. Set your metadata, images, and royalties\n4. Deploy your contract and start minting!\n\n**Collection types:**\n- **Standard (V2)**: Simple, gas-efficient minting\n- **Advanced (V3)**: Multi-phase mints, allowlists, and more",
    actions: [
      { type: 'navigate', label: 'Create Collection', description: 'Deploy a new NFT collection', params: { path: '/create' } },
      { type: 'navigate', label: 'Live Mints', description: 'Browse active mints', params: { path: '/live' } },
    ],
  },

  // ─── Deploy Token ───
  {
    keywords: ['deploy', 'token', 'erc20', 'erc-20', 'create token'],
    reply: "**Deploy a new ERC-20 token** on Lumio Launchpad! 🚀\n\nYou can customize:\n- Token name, symbol, and supply\n- Mintable / burnable features\n- Transfer taxes and reflections\n- Deployment costs **2000 G** (platform fee)\n\nHead to the Launchpad to get started!",
    actions: [
      { type: 'navigate', label: 'Go to Launchpad', description: 'Token deployment hub', params: { path: '/launchpad' } },
    ],
  },

  // ─── Presale / Launch ───
  {
    keywords: ['presale', 'launch', 'ico', 'ido', 'tge', 'fair launch'],
    reply: "**Lumio Launchpad** supports multiple launch modes:\n\n- **Presale**: Set soft/hard cap, whitelist, and vesting\n- **Fair Launch**: No presale, direct listing\n- **ICO/IDO/TGE**: Structured token offerings\n\n**How it works:**\n1. Deploy your token (2000 G fee)\n2. Configure presale parameters\n3. Deposit tokens to escrow\n4. Contributors buy during the presale window\n5. Finalize → tokens become claimable\n\n**Costs:** 2000 G deployment + 2000 G launch fee + 10% platform fee on contributions.",
    actions: [
      { type: 'navigate', label: 'Go to Launchpad', description: 'Launch your token', params: { path: '/launchpad' } },
    ],
  },

  // ─── Contribute to presale ───
  {
    keywords: ['contribute', 'presale', 'invest'],
    reply: "To **contribute to a presale**:\n\n1. Go to **Launchpad** → browse live presales\n2. Click on a project to see details\n3. Enter your contribution amount (in G tokens)\n4. Confirm the transaction\n\n**Important:**\n- Check soft/hard cap and your max contribution limit\n- A 10% platform fee applies\n- If presale fails (doesn't reach soft cap), you can request a refund\n- Tokens become claimable after the creator finalizes the presale",
    actions: [
      { type: 'navigate', label: 'Browse Presales', description: 'View active presales', params: { path: '/launchpad' } },
    ],
  },

  // ─── Claim Tokens ───
  {
    keywords: ['claim', 'tokens', 'presale'],
    reply: "To **claim your presale tokens**:\n\n1. The presale must have ended and been **finalized** by the creator\n2. Go to the project page on the Launchpad\n3. Click **\"Claim Tokens\"**\n4. If vesting is enabled, tokens unlock gradually over time\n\n**Note:** The creator must call \"Finalize Presale\" first. If the presale failed (didn't meet soft cap), you can request a refund instead.",
  },

  // ─── Refund ───
  {
    keywords: ['refund', 'money back', 'failed'],
    reply: "**Requesting a refund** from a failed presale:\n\n1. The presale must be in **Failed** status (didn't meet soft cap)\n2. Go to the project page on Launchpad\n3. Click **\"Request Refund\"**\n4. Your contribution (minus platform fee) will be returned\n\n**Note:** Platform fees (10%) are not refundable. Refunds are only available for failed presales, not ended/successful ones.",
  },

  // ─── Swap / Trade ───
  {
    keywords: ['swap', 'trade', 'exchange', 'degen'],
    reply: "**DegenSwap** — Lumio's built-in token swap! 🔄\n\n- Swap between G tokens and project tokens\n- Add/remove liquidity to earn fees\n- Place limit orders for target prices\n- Create new trading pools\n\nHead to the Swap page to get started!",
    actions: [
      { type: 'navigate', label: 'Go to Swap', description: 'Trade tokens on DegenSwap', params: { path: '/swap' } },
    ],
  },

  // ─── Portfolio / My NFTs ───
  {
    keywords: ['portfolio', 'my nfts', 'my collection', 'what do i own', 'my tokens'],
    reply: "Check your **portfolio** to see all your NFTs, tokens, and activity!\n\nYour profile shows:\n- 🖼️ NFTs you own across all collections\n- 📊 Trading activity and history\n- 💰 Token balances\n- ⭐ Collections you follow",
    actions: [
      { type: 'navigate', label: 'View My Profile', description: 'See your portfolio', params: { path: '/profile' } },
    ],
  },

  // ─── Floor Price ───
  {
    keywords: ['floor', 'price', 'cheapest'],
    reply: "To check **floor prices**:\n\n- Browse the **Collections** page to see floor prices for all collections\n- Click on a specific collection to see detailed pricing\n- The marketplace shows the cheapest available NFTs\n\n**Tip:** Floor prices update in real-time as new listings and sales happen.",
    actions: [
      { type: 'navigate', label: 'View Collections', description: 'See floor prices', params: { path: '/collections' } },
      { type: 'navigate', label: 'Marketplace', description: 'Browse cheapest NFTs', params: { path: '/marketplace' } },
    ],
  },

  // ─── Staking ───
  {
    keywords: ['stake', 'staking', 'points', 'lp', 'loyalty'],
    reply: "**NFT Staking & Lumio Points (LP):**\n\n- Stake your NFTs to earn Lumio Points\n- Points can be used for mystery boxes, raffles, and rewards\n- Higher-tier badges earn more points\n- Daily claim system with multipliers based on your badge tier\n\nVisit the Rewards page to see your points and available rewards!",
    actions: [
      { type: 'navigate', label: 'Go to Rewards', description: 'Stake & earn points', params: { path: '/rewards' } },
      { type: 'navigate', label: 'Go to Staking', description: 'Stake your NFTs', params: { path: '/staking' } },
    ],
  },

  // ─── Metadata (troubleshooting) ───
  {
    keywords: ['metadata', 'not loading', 'images broken', 'traits'],
    reply: "**Metadata troubleshooting:**\n\n1. **Check your baseURI** — it should point to a valid IPFS gateway or HTTP endpoint\n2. **Format:** Each token needs a JSON file at `baseURI/tokenId.json`\n3. **Required fields:** `name`, `description`, `image`, and `attributes` array\n4. **IPFS tips:** Use `ipfs://` URIs; Lumio resolves them automatically\n\n**Common fixes:**\n- Trailing slash on baseURI (`ipfs://QmHash/` not `ipfs://QmHash`)\n- JSON must be valid — check for trailing commas\n- Images should be under 10MB for best loading\n\nNeed to update your baseURI? Go to your collection page and click \"Set Base URI\".",
  },

  // ─── Gas / Fees ───
  {
    keywords: ['gas', 'fees', 'cost', 'expensive', 'transaction fee'],
    reply: "**Lumio Platform Fees:**\n\n**Gravity Chain:**\n- Collection deployment: **550 G**\n- NFT mint: **50 G** per NFT\n- Token deployment: **2,000 G**\n- Launch/Presale: **4,000 G** total\n\n**Monad:**\n- Collection deployment: **1,000 MON**\n- NFT mint: **50 MON** per NFT\n\n**Marketplace:**\n- Platform commission: **2.5%** on sales\n- Presale platform fee: **10%** on contributions\n\n**Tips:** Bundle operations when possible. Gas fees vary by network congestion.",
  },

  // ─── Bridge ───
  {
    keywords: ['bridge', 'transfer', 'cross-chain'],
    reply: "**Cross-chain bridging:**\n\nLumio supports operations on:\n- **Gravity Chain** (primary)\n- **Monad** (fully supported)\n- **Base** (coming soon)\n\nUse the Bridge page to move assets between chains. Make sure you have native tokens on both chains for gas fees.",
    actions: [
      { type: 'navigate', label: 'Go to Bridge', description: 'Bridge assets cross-chain', params: { path: '/bridge' } },
    ],
  },

  // ─── Monad-specific ───
  {
    keywords: ['monad', 'mon', 'monad network'],
    priority: 8,
    reply: "**Monad Network on Lumio** 🟣\n\nLumio fully supports Monad (Chain ID 143)!\n\n**What you can do on Monad:**\n- 🖼️ Deploy NFT collections (V3 only)\n- ⛏️ Mint NFTs (50 MON per mint)\n- 🏪 List & trade on the marketplace\n- 📤 Upload metadata & set base URI\n\n**To switch:** Connect your wallet and switch to Monad network. The agent automatically detects your chain.\n\n**Fees:** 1,000 MON for collection deployment, 50 MON per NFT mint.",
    actions: [
      { type: 'navigate', label: 'Deploy on Monad', description: 'Create a collection on Monad', params: { path: '/create' } },
    ],
  },

  // ─── Gravity-specific ───
  {
    keywords: ['gravity', 'gravity chain', 'g token'],
    priority: 8,
    reply: "**Gravity Chain on Lumio** ⚡\n\nGravity is Lumio's primary chain.\n\n**What you can do:**\n- 🖼️ Deploy NFT collections (V2 or V3)\n- 🚀 Launch tokens via Launchpad\n- 🔄 Swap on DegenSwap\n- 🏪 Full marketplace (buy, sell, auction, offers)\n\n**Fees:** 550 G for collection deployment, 50 G per NFT mint, 2,000 G for token deployment.",
    actions: [
      { type: 'navigate', label: 'Create Collection', description: 'Deploy on Gravity', params: { path: '/create' } },
      { type: 'navigate', label: 'Launchpad', description: 'Token launches', params: { path: '/launchpad' } },
    ],
  },

  // ─── Wallet ───
  {
    keywords: ['wallet', 'connect', 'metamask', 'disconnect'],
    reply: "**Wallet connection:**\n\n- Click the wallet button in the top-right corner\n- Supported wallets: MetaMask, WalletConnect, and more\n- Make sure you're on the **Gravity Chain** or **Monad** network\n- Your wallet address is your identity on Lumio\n\n**Troubleshooting:**\n- Clear your browser cache if connection fails\n- Make sure your wallet extension is up to date\n- Try disconnecting and reconnecting",
  },

  // ─── LUMI Token ───
  {
    keywords: ['lumi', 'earn', 'balance', 'rewards'],
    reply: "**LUMI Rewards:**\n\n- LUMI is earned through platform activity — **not for sale**\n- Earn LUMI by using the Market Agent, referring friends, and trading\n- Share your referral link to earn bonus LUMI when friends sign up\n- Check your LUMI balance in the sidebar",
  },

  // ─── Games ───
  {
    keywords: ['game', 'games', 'play', 'lumio doll'],
    reply: "**Lumio Games:**\n\nCheck out the Games section for fun ways to spend your Lumio Points!\n- 🎰 Mystery boxes with NFT and token rewards\n- 🎲 Raffles with LP tickets\n- 🪆 Lumio Doll — risk/reward layered game",
    actions: [
      { type: 'navigate', label: 'Go to Games', description: 'Play & win rewards', params: { path: '/games' } },
    ],
  },

  // ─── Bootcamp ───
  {
    keywords: ['bootcamp', 'learn', 'course', 'class', 'education'],
    reply: "**Lumio Bootcamp** — Learn Web3 & NFTs! 📚\n\nFree educational content covering:\n- NFT fundamentals and creation\n- Smart contract basics\n- Marketplace strategies\n- Token launch best practices\n\nEarn XP and LP rewards for completing lessons and assignments!",
    actions: [
      { type: 'navigate', label: 'Go to Bootcamp', description: 'Start learning', params: { path: '/bootcamp' } },
    ],
  },

  // ─── Help / Support (general) ───
  {
    keywords: ['help', 'how', 'guide', 'tutorial'],
    reply: "I'm here to help! Here are the most common topics:\n\n🖼️ **\"Buy an NFT\"** — Browse and purchase NFTs\n🚀 **\"Deploy a collection\"** — Create a new NFT collection\n🪙 **\"Deploy a token\"** — Create a new ERC-20\n🔄 **\"Swap tokens\"** — Trade on DegenSwap\n📊 **\"My portfolio\"** — View your holdings\n💰 **\"Floor prices\"** — Check collection prices\n🗺️ **\"Full workflow\"** — End-to-end guided NFT launch\n🎧 **\"Contact support\"** — Talk to our team\n\nWhat would you like to know more about?",
    actions: [
      { type: 'open_support' as any, label: 'Contact Support', description: 'Open a support ticket' },
    ],
  },

  // ─── Show Listings ───
  {
    keywords: ['show', 'listings', 'available', 'what\'s for sale'],
    reply: "Here's where you can find what's available:\n\n- **Marketplace** — All listed NFTs across collections\n- **Collections** — Browse by collection with floor prices\n- **Live Mints** — Currently minting collections\n\nWhich one would you like to explore?",
    actions: [
      { type: 'navigate', label: 'Marketplace', description: 'Browse all listings', params: { path: '/marketplace' } },
      { type: 'navigate', label: 'Collections', description: 'View by collection', params: { path: '/collections' } },
      { type: 'navigate', label: 'Live Mints', description: 'Active mints', params: { path: '/live' } },
    ],
  },

  // ─── What is Lumio ───
  {
    keywords: ['what is lumio', 'about lumio', 'what does lumio do'],
    reply: "**Lumio** is a full-featured NFT marketplace and DeFi platform! 🌟\n\n**Key features:**\n- 🖼️ NFT Marketplace (buy, sell, auction, offers)\n- 🚀 Token Launchpad (deploy ERC-20s, run presales)\n- 🔄 DegenSwap (token trading, liquidity pools)\n- 💎 NFT Staking & Rewards\n- 🎮 Games (mystery boxes, raffles)\n- 📚 Bootcamp (Web3 education)\n- 🤖 Market Agent (that's me!)\n\nSupported on **Gravity Chain** and **Monad**!",
  },

  // ─── Top Traders ───
  {
    keywords: ['top traders', 'leaderboard', 'ranking', 'best traders'],
    reply: "Check out the **Top Traders** leaderboard to see who's making the most trades and volume on Lumio!",
    actions: [
      { type: 'navigate', label: 'View Top Traders', description: 'Leaderboard', params: { path: '/top-traders' } },
    ],
  },

  // ─── Creators ───
  {
    keywords: ['creators', 'artists', 'top creators'],
    reply: "Discover the top **creators** on Lumio — artists and builders who deploy collections and drive the ecosystem.",
    actions: [
      { type: 'navigate', label: 'View Creators', description: 'Browse top creators', params: { path: '/creators' } },
    ],
  },

  // ─── Verify Collection ───
  {
    keywords: ['verify', 'verification', 'verified', 'blue check'],
    reply: "**Collection Verification** ✅\n\nTo get your collection verified on Lumio:\n1. Deploy your collection on the platform\n2. Go to **Profile** → select your collection\n3. Click **\"Request Verification\"**\n4. Our team will review and verify within 24-48 hours\n\nVerified collections get a blue checkmark and higher visibility!",
    actions: [
      { type: 'navigate', label: 'My Collections', description: 'Request verification', params: { path: '/profile' } },
    ],
  },

  // ─── Allowlist / Whitelist ───
  {
    keywords: ['allowlist', 'whitelist', 'wl', 'og list'],
    reply: "**Allowlist Management (V3 Collections):**\n\n1. Go to **Profile** → select your V3 collection\n2. Open **Phase Management**\n3. Add wallet addresses to OG or WL phases\n4. Set phase-specific pricing and supply caps\n\n**Tip:** You can import addresses from a CSV or add them individually.",
    actions: [
      { type: 'navigate', label: 'Manage Collection', description: 'Set up allowlists', params: { path: '/profile' } },
    ],
  },
];

/* ═══════════ Matching Engine ═══════════ */

function normalizeText(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function scoreEntry(entry: KBEntry, normalizedInput: string): number {
  let matchedKeywords = 0;

  for (const keyword of entry.keywords) {
    const normalizedKw = normalizeText(keyword);
    if (normalizedInput.includes(normalizedKw)) {
      matchedKeywords++;
    }
  }

  if (matchedKeywords === 0) return 0;
  if (entry.matchAll && matchedKeywords < entry.keywords.length) return 0;

  const ratio = matchedKeywords / entry.keywords.length;
  const lengthBonus = entry.keywords.reduce((sum, kw) => {
    return normalizedInput.includes(normalizeText(kw)) ? sum + kw.length : sum;
  }, 0);

  // Apply priority boost
  const priorityBoost = (entry.priority || 0) * 5;

  return ratio * 100 + lengthBonus + priorityBoost;
}

/* ═══════════ Main Engine ═══════════ */

export function generateLocalResponse(
  userMessage: string,
  _walletAddress?: string,
): AgentResponse {
  const normalized = normalizeText(userMessage);

  // Score all entries
  const scored = KNOWLEDGE_BASE.map(entry => ({
    entry,
    score: scoreEntry(entry, normalized),
  }))
    .filter(s => s.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length > 0) {
    const best = scored[0].entry;
    return {
      reply: best.reply,
      actions: best.actions?.map(a => ({
        ...a,
        id: crypto.randomUUID(),
        requiresWallet: a.type !== 'navigate' && (a.type as string) !== 'open_support',
        status: 'pending' as const,
      })),
      workflowHint: best.workflowHint,
    };
  }

  // Fallback response
  return {
    reply: "I'm not sure what you're looking for. Here are some things I can help with:\n\n🖼️ **\"Buy an NFT\"** — Browse and purchase NFTs\n🚀 **\"Deploy a collection\"** — Create a new NFT collection\n🔄 **\"Swap tokens\"** — Trade on DegenSwap\n📊 **\"My portfolio\"** — View your holdings\n💰 **\"Floor prices\"** — Check collection prices\n🗺️ **\"Full workflow\"** — End-to-end guided NFT launch\n🎧 **\"Contact support\"** — Talk to our team\n\nTry one of these or ask a specific question!",
    actions: [
      { type: 'navigate', label: 'Marketplace', description: 'Browse NFTs', params: { path: '/marketplace' }, id: crypto.randomUUID(), requiresWallet: false, status: 'pending' as const },
      { type: 'navigate', label: 'Launchpad', description: 'Token launches', params: { path: '/launchpad' }, id: crypto.randomUUID(), requiresWallet: false, status: 'pending' as const },
      { type: 'navigate', label: 'Swap', description: 'Trade tokens', params: { path: '/swap' }, id: crypto.randomUUID(), requiresWallet: false, status: 'pending' as const },
      { type: 'open_support' as any, label: 'Contact Support', description: 'Open a ticket', id: crypto.randomUUID(), requiresWallet: false, status: 'pending' as const },
    ],
  };
}