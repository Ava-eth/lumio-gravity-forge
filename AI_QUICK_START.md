# 🚀 AI Marketplace - Quick Start Guide

## What's New?

Your LUMIO AI Market Agent can now:
- 📊 Show real-time market data and trending collections
- 💼 Analyze your NFT portfolio with floor prices
- 🔍 Search collections and check floor prices
- ✨ Generate NFT metadata (1-1000 files instantly)
- 🎨 Create SVG artwork for your collection
- 📤 Upload to IPFS with one click
- 💡 Give smart recommendations based on market data

**Zero API costs. Full ownership. Unlimited usage.**

---

## 🎯 Quick Examples

### 1. Check Market Trends
```
You: "What's trending?"
AI: Shows top 5 collections by 24h volume with floor prices
```

### 2. View Your Portfolio
```
You: "Show my portfolio"
AI: Lists all your NFTs with floor prices and total value
```

### 3. Generate Metadata
```
You: "Generate 100 metadata files for Space Cats"
AI: Creates 100 JSON files with randomized traits
    → Shows download button
    → Shows "Upload to IPFS" button
```

### 4. Upload to IPFS
```
Step 1: Generate metadata (see above)
Step 2: Click "Upload to IPFS" button
Step 3: Wait for upload (progress bar shows status)
Step 4: Copy the base URI
Step 5: Set it on your collection contract
```

### 5. Complete Workflow
```
You: "Walk me through creating an NFT collection"
AI: Guides you step-by-step through:
    1. Deploy collection
    2. Generate metadata
    3. Generate art (optional)
    4. Upload to IPFS
    5. Set base URI
    6. Mint NFTs
```

---

## 💬 Try These Queries

### Market Intelligence
- "What's trending?"
- "Show me the market overview"
- "What's hot right now?"
- "Recommend something to buy"
- "What should I invest in?"

### Portfolio Management
- "Show my portfolio"
- "What do I own?"
- "My NFTs"
- "How much is my portfolio worth?"

### Collection Discovery
- "Find Lumio Genesis"
- "Search for cosmic"
- "Show me verified collections"

### Floor Price Checks
- "What's the floor price for 0xABC..."
- "Floor price for [collection name]"
- "Show me floor prices"

### Metadata Generation
- "Generate 10 metadata files for [name]"
- "Create 100 metadata files"
- "Generate metadata with traits: background, color, rarity"

### Art Generation
- "Generate 5 abstract artworks"
- "Create 10 space-themed images"
- "Generate art for my collection"

### Bulk Operations
- "Bulk operations"
- "Generate 500 metadata files"
- "Batch upload"

---

## 🎨 Metadata Generation Examples

### Basic Generation
```
You: "Generate 10 metadata files for Cosmic Cats"
AI: Creates 10 files with default traits
```

### Custom Traits
```
You: "Generate 100 metadata files for Space Warriors with traits:
     - Background: space, galaxy, nebula, cosmos
     - Weapon: sword, laser, shield
     - Rarity: common, rare, epic, legendary"
AI: Creates 100 files with your custom traits
```

### Large Collections
```
You: "Generate 1000 metadata files for my collection"
AI: Creates 1000 files instantly (no API calls!)
```

---

## 📤 IPFS Upload Workflow

### Method 1: Metadata Only
```
1. Generate metadata: "Generate 100 metadata files for [name]"
2. Click "Upload to IPFS" button
3. Wait for upload (5-30 seconds)
4. Copy the base URI: ipfs://QmXXX/
5. Set base URI on your collection contract
```

### Method 2: Metadata + Images
```
1. Generate art: "Generate 100 space-themed artworks"
2. Generate metadata: "Generate 100 metadata files for [name]"
3. Click "Upload to IPFS" button
4. AI uploads images first, then metadata with IPFS image URLs
5. Copy the base URI
6. Set base URI on your collection contract
```

### What You Get
- ✅ IPFS CID (Content Identifier)
- ✅ Base URI (ipfs://QmXXX/)
- ✅ Gateway URL (view on IPFS)
- ✅ Copy buttons for easy use

---

## 🔥 Pro Tips

### 1. Generate First, Upload Later
Generate metadata and download it locally. Review and edit if needed, then upload.

### 2. Test with Small Batches
Start with 10 metadata files to test your workflow, then scale to 100-1000.

### 3. Use Custom Traits
Specify your own traits for unique collections:
```
"Generate 50 metadata files with traits:
 - Background: forest, desert, ocean, mountain
 - Character: warrior, mage, archer, rogue
 - Rarity: common, uncommon, rare, epic, legendary"
```

### 4. Download Before Upload
Always download metadata locally as backup before uploading to IPFS.

### 5. Verify on IPFS Gateway
After upload, click "View on IPFS Gateway" to verify your files are accessible.

---

## 🛠️ Technical Details

### Metadata Format (ERC721 Standard)
```json
{
  "name": "Collection Name #0",
  "description": "Description of the NFT",
  "image": "ipfs://QmXXX/0.png",
  "attributes": [
    {
      "trait_type": "Background",
      "value": "Space"
    },
    {
      "trait_type": "Color",
      "value": "Blue"
    }
  ],
  "external_url": "https://lumio.io/nft/0"
}
```

### IPFS Upload Process
1. **Images uploaded first** → Each gets unique CID
2. **Metadata updated** → Image URLs set to ipfs://CID
3. **Metadata folder uploaded** → Entire folder gets one CID
4. **Base URI returned** → ipfs://FolderCID/

### File Naming Convention
- Metadata: `0.json`, `1.json`, `2.json`, ...
- Images: `0.png`, `1.png`, `2.png`, ... (or .svg)
- Token ID matches filename: Token #0 → 0.json

---

## 🎯 Common Workflows

### Workflow 1: Deploy New Collection
```
1. "Deploy a new NFT collection"
2. Follow AI guidance to create collection
3. "Generate 100 metadata files for [name]"
4. Upload to IPFS
5. Set base URI on contract
6. Mint NFTs
```

### Workflow 2: Add Metadata to Existing Collection
```
1. "I have a collection at 0xABC..."
2. "Generate 100 metadata files"
3. Upload to IPFS
4. "How do I set the base URI?"
5. Follow AI instructions
```

### Workflow 3: Market Research
```
1. "What's trending?"
2. "Show me floor prices for top collections"
3. "Recommend something to buy"
4. "Show me [collection name] stats"
5. Make informed decision
```

### Workflow 4: Portfolio Analysis
```
1. "Show my portfolio"
2. "What's my total portfolio value?"
3. "Which of my NFTs has the highest floor?"
4. "Should I sell or hold?"
```

---

## 🐛 Troubleshooting

### "Upload failed"
**Cause:** Pinata credentials not configured in Supabase
**Solution:** Contact admin to set PINATA_API_KEY and PINATA_SECRET

### "No market data"
**Cause:** Database tables empty or not synced
**Solution:** Wait for indexer to sync, or contact support

### "Portfolio empty"
**Cause:** No NFTs owned or database not synced
**Solution:** Verify you own NFTs, wait for sync, or refresh

### "Metadata not showing"
**Cause:** Base URI not set on contract
**Solution:** Go to your collection page and set the base URI

---

## 📊 Performance

| Operation | Time | Notes |
|-----------|------|-------|
| Market data query | 200-500ms | Database fetch |
| Portfolio analysis | 300-700ms | Multiple queries |
| Generate 100 metadata | <1s | Local processing |
| Generate 100 images | <2s | SVG creation |
| Upload 100 files to IPFS | 5-30s | Network dependent |

---

## 🎉 What Makes This Special?

### Zero API Costs
- No OpenAI/Anthropic/DeepSeek API calls
- No rate limits
- Unlimited usage
- No monthly fees

### Full Ownership
- Complete control over AI logic
- No external dependencies
- Customizable responses
- Privacy-first (no data sent externally)

### Real-Time Data
- Live market data from database
- Floor prices updated in real-time
- Trending collections calculated on-demand
- User portfolio always current

### Seamless Integration
- Works with existing marketplace
- Uses existing Supabase infrastructure
- Integrates with wallet system
- Supports both Lumio + Open Market

---

## 🚀 Get Started Now

1. **Connect your wallet** at `/lumio-ai`
2. **Try a simple query**: "What's trending?"
3. **Generate metadata**: "Generate 10 metadata files for Test Collection"
4. **Upload to IPFS**: Click the upload button
5. **Explore more**: Try the queries above!

---

## 📚 Additional Resources

- **Full Documentation**: `AI_MARKETPLACE_INTEGRATION.md`
- **Testing Guide**: `TEST_AI_INTEGRATION.md`
- **Project Roadmap**: `docs/PROJECT_ROADMAP.md`

---

## 💡 Need Help?

Ask the AI:
- "How do I deploy a collection?"
- "Walk me through the full process"
- "What can you help me with?"
- "I need support" (opens support ticket)

---

**The marketplace IS the AI, and the AI IS the marketplace.** 🚀

Start creating your NFT collection with AI assistance today!


---

## 🆕 NEW: Presale & LP Migration Support

### Presale Participation

**Query Examples:**
```
✅ "How do I participate in a presale?"
   → Shows step-by-step guide for contributing

✅ "Show me active presales"
   → Navigates to Launchpad with active launches

✅ "I want to join a token launch"
   → Explains presale participation process

✅ "How do I create a presale?"
   → Shows presale creation workflow

✅ "Launch a token with presale"
   → Guides through token deployment + presale setup
```

**Expected Response:**
- Presale participation guide
- Requirements and steps
- What to look for in projects
- Presale stages (Active, Ended, Failed)
- Action buttons to browse or create presales

---

### LP Migration

**Query Examples:**
```
✅ "How do I migrate my LP?"
   → Shows LP migration process

✅ "Convert LP to tokens"
   → Explains migration workflow

✅ "LP migration"
   → Complete guide with requirements

✅ "What is LP migration?"
   → Explains the concept and benefits
```

**Expected Response:**
- LP migration explanation
- Step-by-step process
- Requirements and fees
- Exchange rate info
- Important warnings (one-way, irreversible)
- Action buttons to migration page

---

### LP Balance & Rewards

**Query Examples:**
```
✅ "Check my LP balance"
   → Shows how to view LP holdings

✅ "How do I earn LP?"
   → Lists all ways to earn LP tokens

✅ "LP rewards"
   → Explains LP earning and claiming

✅ "Daily LP claim"
   → Guides to rewards page for claiming
```

**Expected Response:**
- LP token explanation
- Ways to earn LP
- Daily claim eligibility
- Migration options
- Action buttons to rewards page

---

## 🎯 Complete Workflows

### Workflow 5: Participate in Presale
```
1. "Show me active presales"
2. Browse projects on Launchpad
3. Review project details
4. Click "Contribute"
5. Enter amount and confirm
6. Wait for presale to end
7. Claim tokens or request refund
```

### Workflow 6: Create Token Presale
```
1. "How do I launch a token with presale?"
2. Deploy ERC-20 token first
3. "Create a presale"
4. Fill in presale parameters:
   - Soft/hard cap
   - Min/max contribution
   - Presale rate
   - Listing rate
   - Start/end time
5. Deposit tokens to escrow
6. Start presale
7. After success: Finalize and launch on DEX
```

### Workflow 7: Migrate LP to Tokens
```
1. "How do I migrate my LP?"
2. Go to Rewards page
3. Check LP balance and eligibility
4. Enter amount to migrate
5. Review exchange rate
6. Sign migration request
7. Confirm on-chain claim
8. Receive tokens (LP burned)
```

---

## 📊 New Query Categories

### Presale Queries
- **Participation**: "participate in presale", "contribute to presale", "join token launch"
- **Creation**: "create presale", "launch token with presale", "start presale"
- **General**: "what is presale", "how do presales work", "presale info"

### LP Migration Queries
- **Migration**: "migrate LP", "convert LP to tokens", "LP migration"
- **Balance**: "LP balance", "check my LP", "how much LP do I have"
- **Earning**: "earn LP", "LP rewards", "how to get LP"
- **Claiming**: "claim LP", "daily LP claim", "LP distribution"

---

## 🎉 Updated Feature List

The AI Market Agent now supports:

### NFT Marketplace
- ✅ Market trends and floor prices
- ✅ Portfolio analysis
- ✅ Collection search
- ✅ Metadata generation
- ✅ Art generation
- ✅ IPFS upload

### Token Launchpad
- ✅ **Presale participation guide** (NEW)
- ✅ **Presale creation workflow** (NEW)
- ✅ Token deployment
- ✅ Project browsing

### LP & Rewards
- ✅ **LP migration guide** (NEW)
- ✅ **LP balance checking** (NEW)
- ✅ **LP earning methods** (NEW)
- ✅ Daily claim guidance

---

**The AI now covers the ENTIRE Lumio ecosystem!** 🚀
