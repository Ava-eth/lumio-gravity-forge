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
}

/* ═══════════ Knowledge Base ═══════════ */

interface KBEntry {
  keywords: string[];
  /** Match if ALL keywords appear (AND logic). Default false = any keyword (OR). */
  matchAll?: boolean;
  reply: string;
  actions?: Partial<AIAction>[];
  mode?: 'support' | 'agent' | 'both';
}

const KNOWLEDGE_BASE: KBEntry[] = [
  // ─── Greetings ───
  {
    keywords: ['hello', 'hi', 'hey', 'gm', 'good morning', 'good evening', 'sup', 'yo'],
    reply: "Hey there! 👋 I'm the Lumio Market Agent. How can I help you today?\n\n**Quick actions:**\n- Browse NFTs & collections\n- Deploy tokens or presales\n- Swap tokens on DegenSwap\n- Check your portfolio\n\nJust tell me what you'd like to do!",
    mode: 'both',
  },

  // ─── NFT Listing ───
  {
    keywords: ['list', 'sell', 'nft'],
    reply: "To **list an NFT** for sale on Lumio:\n\n1. Go to your **Profile** → NFTs tab\n2. Click the NFT you want to sell\n3. Click **\"List for Sale\"** and set your price\n4. Confirm the transaction in your wallet\n\n**Tips:**\n- Check the floor price before listing\n- Listings can be cancelled anytime\n- Platform fee is applied on sale\n\nWould you like me to take you to your profile or check floor prices?",
    actions: [
      { type: 'navigate', label: 'Go to My Profile', description: 'View your NFTs', params: { path: '/profile' } },
      { type: 'navigate', label: 'Browse Marketplace', description: 'See listed NFTs', params: { path: '/marketplace' } },
    ],
    mode: 'both',
  },

  // ─── Buy NFT ───
  {
    keywords: ['buy', 'purchase', 'nft'],
    reply: "To **buy an NFT** on Lumio:\n\n1. Browse the **Marketplace** or **Collections** page\n2. Find an NFT you like and click on it\n3. Click **\"Buy Now\"** (for fixed-price) or **\"Make Offer\"**\n4. Confirm the transaction in your wallet\n\n**Pro tips:**\n- Use collection offers to bid on any NFT in a collection\n- Check the price history before buying\n- Make sure you have enough G tokens for gas",
    actions: [
      { type: 'navigate', label: 'Browse Marketplace', description: 'Find NFTs for sale', params: { path: '/marketplace' } },
      { type: 'navigate', label: 'View Collections', description: 'Browse all collections', params: { path: '/collections' } },
    ],
    mode: 'both',
  },

  // ─── Minting ───
  {
    keywords: ['mint', 'create', 'nft'],
    reply: "**Minting NFTs on Lumio:**\n\n1. Go to **Create** to deploy your own collection\n2. Or visit **Live Mints** to mint from existing collections\n3. Set your metadata, images, and royalties\n4. Deploy your contract and start minting!\n\n**Collection types:**\n- **Standard (V2)**: Simple, gas-efficient minting\n- **Advanced (V3)**: Multi-phase mints, allowlists, and more",
    actions: [
      { type: 'navigate', label: 'Create Collection', description: 'Deploy a new NFT collection', params: { path: '/create' } },
      { type: 'navigate', label: 'Live Mints', description: 'Browse active mints', params: { path: '/live' } },
    ],
    mode: 'both',
  },

  // ─── Deploy Token ───
  {
    keywords: ['deploy', 'token', 'erc20', 'erc-20', 'create token'],
    reply: "**Deploy a new ERC-20 token** on Lumio Launchpad! 🚀\n\nYou can customize:\n- Token name, symbol, and supply\n- Mintable / burnable features\n- Transfer taxes and reflections\n- Deployment costs **2000 G** (platform fee)\n\nHead to the Launchpad to get started, or use Agent mode to deploy directly from chat.",
    actions: [
      { type: 'navigate', label: 'Go to Launchpad', description: 'Token deployment hub', params: { path: '/launchpad' } },
    ],
    mode: 'both',
  },

  // ─── Presale / Launch ───
  {
    keywords: ['presale', 'launch', 'ico', 'ido', 'tge', 'fair launch'],
    reply: "**Lumio Launchpad** supports multiple launch modes:\n\n- **Presale**: Set soft/hard cap, whitelist, and vesting\n- **Fair Launch**: No presale, direct listing\n- **ICO/IDO/TGE**: Structured token offerings\n\n**How it works:**\n1. Deploy your token (2000 G fee)\n2. Configure presale parameters\n3. Deposit tokens to escrow\n4. Contributors buy during the presale window\n5. Finalize → tokens become claimable\n\n**Costs:** 2000 G deployment + 2000 G launch fee + 10% platform fee on contributions.",
    actions: [
      { type: 'navigate', label: 'Go to Launchpad', description: 'Launch your token', params: { path: '/launchpad' } },
    ],
    mode: 'both',
  },

  // ─── Contribute to presale ───
  {
    keywords: ['contribute', 'presale', 'invest'],
    reply: "To **contribute to a presale**:\n\n1. Go to **Launchpad** → browse live presales\n2. Click on a project to see details\n3. Enter your contribution amount (in G tokens)\n4. Confirm the transaction\n\n**Important:**\n- Check soft/hard cap and your max contribution limit\n- A 10% platform fee applies\n- If presale fails (doesn't reach soft cap), you can request a refund\n- Tokens become claimable after the creator finalizes the presale",
    actions: [
      { type: 'navigate', label: 'Browse Presales', description: 'View active presales', params: { path: '/launchpad' } },
    ],
    mode: 'both',
  },

  // ─── Claim Tokens ───
  {
    keywords: ['claim', 'tokens', 'presale'],
    reply: "To **claim your presale tokens**:\n\n1. The presale must have ended and been **finalized** by the creator\n2. Go to the project page on the Launchpad\n3. Click **\"Claim Tokens\"**\n4. If vesting is enabled, tokens unlock gradually over time\n\n**Note:** The creator must call \"Finalize Presale\" first. If the presale failed (didn't meet soft cap), you can request a refund instead.",
    mode: 'both',
  },

  // ─── Refund ───
  {
    keywords: ['refund', 'money back', 'failed'],
    reply: "**Requesting a refund** from a failed presale:\n\n1. The presale must be in **Failed** status (didn't meet soft cap)\n2. Go to the project page on Launchpad\n3. Click **\"Request Refund\"**\n4. Your contribution (minus platform fee) will be returned\n\n**Note:** Platform fees (10%) are not refundable. Refunds are only available for failed presales, not ended/successful ones.",
    mode: 'both',
  },

  // ─── Swap / Trade ───
  {
    keywords: ['swap', 'trade', 'exchange', 'degen'],
    reply: "**DegenSwap** — Lumio's built-in token swap! 🔄\n\n- Swap between G tokens and project tokens\n- Add/remove liquidity to earn fees\n- Place limit orders for target prices\n- Create new trading pools\n\nHead to the Swap page to get started!",
    actions: [
      { type: 'navigate', label: 'Go to Swap', description: 'Trade tokens on DegenSwap', params: { path: '/swap' } },
    ],
    mode: 'both',
  },

  // ─── Portfolio / My NFTs ───
  {
    keywords: ['portfolio', 'my nfts', 'my collection', 'what do i own', 'my tokens'],
    reply: "Check your **portfolio** to see all your NFTs, tokens, and activity!\n\nYour profile shows:\n- 🖼️ NFTs you own across all collections\n- 📊 Trading activity and history\n- 💰 Token balances\n- ⭐ Collections you follow",
    actions: [
      { type: 'navigate', label: 'View My Profile', description: 'See your portfolio', params: { path: '/profile' } },
    ],
    mode: 'both',
  },

  // ─── Floor Price ───
  {
    keywords: ['floor', 'price', 'cheapest'],
    reply: "To check **floor prices**:\n\n- Browse the **Collections** page to see floor prices for all collections\n- Click on a specific collection to see detailed pricing\n- The marketplace shows the cheapest available NFTs\n\n**Tip:** Floor prices update in real-time as new listings and sales happen.",
    actions: [
      { type: 'navigate', label: 'View Collections', description: 'See floor prices', params: { path: '/collections' } },
      { type: 'navigate', label: 'Marketplace', description: 'Browse cheapest NFTs', params: { path: '/marketplace' } },
    ],
    mode: 'both',
  },

  // ─── Staking ───
  {
    keywords: ['stake', 'staking', 'points', 'lp', 'loyalty'],
    reply: "**NFT Staking & Lumio Points (LP):**\n\n- Stake your NFTs to earn Lumio Points\n- Points can be used for mystery boxes, raffles, and rewards\n- Higher-tier badges earn more points\n- Daily claim system with multipliers based on your badge tier\n\nVisit the Rewards page to see your points and available rewards!",
    actions: [
      { type: 'navigate', label: 'Go to Rewards', description: 'Stake & earn points', params: { path: '/rewards' } },
      { type: 'navigate', label: 'Go to Staking', description: 'Stake your NFTs', params: { path: '/staking' } },
    ],
    mode: 'both',
  },

  // ─── Metadata ───
  {
    keywords: ['metadata', 'not loading', 'images broken', 'traits', 'ipfs'],
    reply: "**Metadata troubleshooting:**\n\n1. **Check your baseURI** — it should point to a valid IPFS gateway or HTTP endpoint\n2. **Format:** Each token needs a JSON file at `baseURI/tokenId` (no extension)\n3. **Required fields:** `name`, `description`, `image`, and `attributes` array\n4. **IPFS tips:** Use `ipfs://` URIs; Lumio resolves them automatically\n\n**Common fixes:**\n- Trailing slash on baseURI (`ipfs://QmHash/` not `ipfs://QmHash`)\n- JSON must be valid — check for trailing commas\n- Images should be under 10MB for best loading\n\nNeed to update your baseURI? Go to your collection page and click \"Set Base URI\".",
    mode: 'both',
  },

  // ─── Gas / Fees ───
  {
    keywords: ['gas', 'fees', 'cost', 'expensive', 'transaction fee'],
    reply: "**Lumio Platform Fees:**\n\n- **Token deployment:** 2,000 G\n- **Launch/Presale setup:** 2,000 G (additional)\n- **Platform fee on contributions:** 10%\n- **Marketplace trading fee:** Varies by collection royalties\n- **Gas fees:** Standard Gravity Chain gas costs apply\n\n**Tips to save:**\n- Bundle operations when possible\n- Check gas prices during off-peak hours\n- Use limit orders on DegenSwap to avoid slippage",
    mode: 'both',
  },

  // ─── Bridge ───
  {
    keywords: ['bridge', 'transfer', 'cross-chain', 'monad', 'base'],
    reply: "**Cross-chain bridging:**\n\nLumio supports bridging between multiple chains:\n- **Gravity Chain** (primary)\n- **Monad** (supported)\n- **Base** (coming soon)\n\nUse the Bridge page to move assets between chains. Make sure you have native tokens on both chains for gas fees.",
    actions: [
      { type: 'navigate', label: 'Go to Bridge', description: 'Bridge assets cross-chain', params: { path: '/bridge' } },
    ],
    mode: 'both',
  },

  // ─── Wallet ───
  {
    keywords: ['wallet', 'connect', 'metamask', 'disconnect'],
    reply: "**Wallet connection:**\n\n- Click the wallet button in the top-right corner\n- Supported wallets: MetaMask, WalletConnect, and more\n- Make sure you're on the **Gravity Chain** network\n- Your wallet address is your identity on Lumio\n\n**Troubleshooting:**\n- Clear your browser cache if connection fails\n- Make sure your wallet extension is up to date\n- Try disconnecting and reconnecting",
    mode: 'both',
  },

  // ─── LUMI Token ───
  {
    keywords: ['lumi', 'token', 'earn', 'balance'],
    reply: "**LUMI Token:**\n\n- LUMI is earned through platform activity — **not for sale**\n- Use LUMI to unlock Agent mode and earn daily credits\n- Daily credits = 5 base + floor(LUMI balance ÷ 2)\n- Earn LUMI by using the Market Agent, referring friends, and participating in the ecosystem\n\n**Agent mode** requires holding at least **5 LUMI** to unlock.",
    mode: 'both',
  },

  // ─── Games ───
  {
    keywords: ['game', 'games', 'play', 'lumio doll'],
    reply: "**Lumio Games:**\n\nCheck out the Games section for fun ways to spend your Lumio Points!\n- 🎰 Mystery boxes with NFT and token rewards\n- 🎲 Raffles with LP tickets\n- 🪆 Lumio Doll — risk/reward layered game",
    actions: [
      { type: 'navigate', label: 'Go to Games', description: 'Play & win rewards', params: { path: '/games' } },
    ],
    mode: 'both',
  },

  // ─── Bootcamp ───
  {
    keywords: ['bootcamp', 'learn', 'course', 'class', 'education'],
    reply: "**Lumio Bootcamp** — Learn Web3 & NFTs! 📚\n\nFree educational content covering:\n- NFT fundamentals and creation\n- Smart contract basics\n- Marketplace strategies\n- Token launch best practices\n\nEarn XP and LP rewards for completing lessons and assignments!",
    actions: [
      { type: 'navigate', label: 'Go to Bootcamp', description: 'Start learning', params: { path: '/bootcamp' } },
    ],
    mode: 'both',
  },

  // ─── Help / Support ───
  {
    keywords: ['help', 'support', 'how', 'guide', 'tutorial'],
    reply: "I'm here to help! Here are the most common topics:\n\n🖼️ **NFTs** — Buy, sell, mint, and manage collections\n🚀 **Launchpad** — Deploy tokens and run presales\n🔄 **Swap** — Trade tokens on DegenSwap\n💰 **Staking** — Earn Lumio Points with your NFTs\n🎮 **Games** — Mystery boxes, raffles, and more\n🌉 **Bridge** — Cross-chain asset transfers\n\nWhat would you like to know more about?",
    mode: 'both',
  },

  // ─── Agent: Deploy Token (action-oriented) ───
  {
    keywords: ['deploy', 'token'],
    reply: "Ready to **deploy a token**! 🚀\n\nI can help you create an ERC-20 token on Gravity Chain. You'll need:\n- Token name and symbol\n- Total supply\n- Features (mintable, burnable, etc.)\n\n**Cost:** 2,000 G deployment fee\n\nClick below to go to the Launchpad, or tell me the token details and I'll help you set it up!",
    actions: [
      { type: 'navigate', label: 'Open Launchpad', description: 'Deploy from Launchpad UI', params: { path: '/launchpad' } },
    ],
    mode: 'agent',
  },

  // ─── Agent: Show Listings ───
  {
    keywords: ['show', 'listings', 'available', 'what\'s for sale'],
    reply: "Here's where you can find what's available:\n\n- **Marketplace** — All listed NFTs across collections\n- **Collections** — Browse by collection with floor prices\n- **Live Mints** — Currently minting collections\n\nWhich one would you like to explore?",
    actions: [
      { type: 'navigate', label: 'Marketplace', description: 'Browse all listings', params: { path: '/marketplace' } },
      { type: 'navigate', label: 'Collections', description: 'View by collection', params: { path: '/collections' } },
      { type: 'navigate', label: 'Live Mints', description: 'Active mints', params: { path: '/live' } },
    ],
    mode: 'agent',
  },

  // ─── What is Lumio ───
  {
    keywords: ['what is lumio', 'about lumio', 'what does lumio do'],
    reply: "**Lumio** is a full-featured NFT marketplace and DeFi platform built on Gravity Chain! 🌟\n\n**Key features:**\n- 🖼️ NFT Marketplace (buy, sell, auction, offers)\n- 🚀 Token Launchpad (deploy ERC-20s, run presales)\n- 🔄 DegenSwap (token trading, liquidity pools)\n- 💎 NFT Staking & Rewards\n- 🎮 Games (mystery boxes, raffles)\n- 📚 Bootcamp (Web3 education)\n- 🤖 Market Agent (that's me!)\n\nAll on Gravity Chain with Monad support coming!",
    mode: 'both',
  },

  // ─── Top Traders ───
  {
    keywords: ['top traders', 'leaderboard', 'ranking', 'best traders'],
    reply: "Check out the **Top Traders** leaderboard to see who's making the most trades and volume on Lumio!",
    actions: [
      { type: 'navigate', label: 'View Top Traders', description: 'Leaderboard', params: { path: '/top-traders' } },
    ],
    mode: 'both',
  },

  // ─── Creators ───
  {
    keywords: ['creators', 'artists', 'top creators'],
    reply: "Discover the top **creators** on Lumio — artists and builders who deploy collections and drive the ecosystem.",
    actions: [
      { type: 'navigate', label: 'View Creators', description: 'Browse top creators', params: { path: '/creators' } },
    ],
    mode: 'both',
  },
];

/* ═══════════ Matching Engine ═══════════ */

function normalizeText(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function scoreEntry(entry: KBEntry, normalizedInput: string, mode: 'support' | 'agent'): number {
  // Mode filter
  if (entry.mode && entry.mode !== 'both' && entry.mode !== mode) return 0;

  const words = normalizedInput.split(' ');
  let matchedKeywords = 0;

  for (const keyword of entry.keywords) {
    const normalizedKw = normalizeText(keyword);
    // Check if the keyword (which may be multi-word) appears in the input
    if (normalizedInput.includes(normalizedKw)) {
      matchedKeywords++;
    }
  }

  if (matchedKeywords === 0) return 0;
  if (entry.matchAll && matchedKeywords < entry.keywords.length) return 0;

  // Score: ratio of matched keywords + bonus for longer keyword matches
  const ratio = matchedKeywords / entry.keywords.length;
  const lengthBonus = entry.keywords.reduce((sum, kw) => {
    return normalizedInput.includes(normalizeText(kw)) ? sum + kw.length : sum;
  }, 0);

  return ratio * 100 + lengthBonus;
}

/* ═══════════ Main Engine ═══════════ */

export function generateLocalResponse(
  userMessage: string,
  mode: 'support' | 'agent',
  _walletAddress?: string,
): AgentResponse {
  const normalized = normalizeText(userMessage);

  // Score all entries
  const scored = KNOWLEDGE_BASE.map(entry => ({
    entry,
    score: scoreEntry(entry, normalized, mode),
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
        requiresWallet: a.type !== 'navigate',
        status: 'pending' as const,
      })),
    };
  }

  // Fallback response with contextual suggestions
  if (mode === 'agent') {
    return {
      reply: "I'm not sure what you're looking for. Here are some things I can help with:\n\n🖼️ **\"Buy an NFT\"** — Browse and purchase NFTs\n🚀 **\"Deploy a token\"** — Create a new ERC-20\n🔄 **\"Swap tokens\"** — Trade on DegenSwap\n📊 **\"My portfolio\"** — View your holdings\n💰 **\"Floor prices\"** — Check collection prices\n\nTry one of these or ask a specific question!",
      actions: [
        { type: 'navigate', label: 'Marketplace', description: 'Browse NFTs', params: { path: '/marketplace' }, id: crypto.randomUUID(), requiresWallet: false, status: 'pending' as const },
        { type: 'navigate', label: 'Launchpad', description: 'Token launches', params: { path: '/launchpad' }, id: crypto.randomUUID(), requiresWallet: false, status: 'pending' as const },
        { type: 'navigate', label: 'Swap', description: 'Trade tokens', params: { path: '/swap' }, id: crypto.randomUUID(), requiresWallet: false, status: 'pending' as const },
      ],
    };
  }

  return {
    reply: "I'd love to help! I can answer questions about:\n\n- **NFTs** — buying, selling, minting, and collections\n- **Launchpad** — token deployment and presales\n- **Swap** — DegenSwap trading\n- **Staking** — earning Lumio Points\n- **Games** — mystery boxes and raffles\n- **Bridge** — cross-chain transfers\n\nCould you rephrase your question or pick one of these topics?",
  };
}
