# NFT Collection Listing Guide - Lumio Marketplace

## Overview

Lumio Marketplace is a curated NFT marketplace on Gravity Chain (chainId: 1625) that showcases **verified collections only**. This guide explains the requirements and process for listing your NFT collection on our platform.

## Quick Requirements Checklist

- ✅ NFT contract deployed on **Gravity Chain** (chainId: 1625)
- ✅ Contract must be **ERC721** or **ERC1155** standard
- ✅ Tokens must implement `tokenURI()` function
- ✅ Metadata must be hosted on **IPFS** or **HTTPS** endpoint
- ✅ Metadata must follow **OpenSea standard** format
- ✅ Collection must have verifiable **project information**
- ✅ Contract must be **verified** on Gravity Explorer (recommended)

---

## Table of Contents

1. [Contract Requirements](#contract-requirements)
2. [Metadata Standards](#metadata-standards)
3. [Submission Process](#submission-process)
4. [Verification Criteria](#verification-criteria)
5. [Indexing Process](#indexing-process)
6. [Special Features](#special-features)
7. [Common Issues](#common-issues)
8. [Contact & Support](#contact--support)

---

## 1. Contract Requirements

### Supported Token Standards

**ERC721** (Non-Fungible Tokens):
```solidity
interface IERC721 {
    function tokenURI(uint256 tokenId) external view returns (string memory);
    function ownerOf(uint256 tokenId) external view returns (address);
    function balanceOf(address owner) external view returns (uint256);
}
```

**ERC1155** (Multi-Token Standard):
```solidity
interface IERC1155 {
    function uri(uint256 tokenId) external view returns (string memory);
    function balanceOf(address account, uint256 id) external view returns (uint256);
}
```

### Contract Deployment

Your NFT contract must:
- ✅ Be deployed on **Gravity Chain** (chainId: 1625, RPC: https://rpc.gravity.xyz)
- ✅ Emit standard **Transfer** events (ERC721) or **TransferSingle/TransferBatch** (ERC1155)
- ✅ Implement `tokenURI()` or `uri()` function that returns valid metadata URI
- ✅ Be publicly accessible (not behind paywalls or authentication)

### Contract Verification (Recommended)

While not strictly required, **verifying your contract on Gravity Explorer** significantly improves trust:

1. Go to https://explorer.gravity.xyz
2. Find your contract address
3. Click "Verify & Publish" 
4. Upload source code and compiler settings
5. Pass verification

**Benefits**:
- ✅ Increased user trust
- ✅ Easier debugging for issues
- ✅ Display verified badge on marketplace
- ✅ Transparent contract functionality

---

## 2. Metadata Standards

### Required Metadata Format

Your NFTs must return metadata following the **OpenSea Metadata Standard**:

**Minimum Required Fields**:
```json
{
  "name": "My NFT #1",
  "description": "A brief description of this NFT",
  "image": "ipfs://QmXxxx... or https://example.com/image.png",
  "attributes": [
    {
      "trait_type": "Background",
      "value": "Blue"
    }
  ]
}
```

**Full Supported Format**:
```json
{
  "name": "My NFT #1",
  "description": "A detailed description of this NFT and its utility",
  "image": "ipfs://QmXxxx.../image.png",
  "external_url": "https://yourproject.com/nft/1",
  "animation_url": "ipfs://QmYyyy.../animation.mp4",
  "attributes": [
    {
      "trait_type": "Background",
      "value": "Blue"
    },
    {
      "trait_type": "Rarity Tier",
      "value": "Legendary"
    },
    {
      "display_type": "number",
      "trait_type": "Power Level",
      "value": 95
    }
  ],
  "rarity_score": 487.23,
  "rarity_rank": 42
}
```

### Field Specifications

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `name` | string | **✅ Yes** | Token display name |
| `description` | string | **✅ Yes** | Token description (supports Markdown) |
| `image` | string (URI) | **✅ Yes** | IPFS or HTTPS URL to image (PNG/JPG/GIF/SVG) |
| `external_url` | string (URL) | ❌ No | Link to project website or NFT page |
| `animation_url` | string (URI) | ❌ No | IPFS or HTTPS URL to animation (MP4/WEBM/GLB) |
| `attributes` | array | **⚠️ Recommended** | Traits for filtering and display |
| `rarity_score` | number | ❌ No | Numeric rarity score (if applicable) |
| `rarity_rank` | number | ❌ No | Rank out of total supply (e.g., #42/10000) |

### Attributes Format

**Standard Attribute**:
```json
{
  "trait_type": "Background",
  "value": "Blue"
}
```

**Numeric Attribute** (for stats):
```json
{
  "display_type": "number",
  "trait_type": "Power",
  "value": 95
}
```

**Date Attribute**:
```json
{
  "display_type": "date",
  "trait_type": "Mint Date",
  "value": 1700000000
}
```

### Rarity Data (Optional but Recommended)

If your collection has rarity rankings, include them in metadata:

**Option 1: Top-level fields** (preferred):
```json
{
  "name": "Fugly #42",
  "rarity_score": 487.23,
  "rarity_rank": 42
}
```

**Option 2: Nested in custom object**:
```json
{
  "name": "Fugly #42",
  "fuglys": {
    "rarity_score": 487.23,
    "rarity_rank": 42,
    "oneOfOne": false
  }
}
```

**Option 3: In attributes array**:
```json
{
  "attributes": [
    {
      "trait_type": "Rarity Score",
      "value": 487.23
    },
    {
      "trait_type": "Rarity Rank",
      "value": 42
    }
  ]
}
```

Our indexer automatically detects and extracts rarity data from all three formats.

### Image Hosting

**IPFS** (Recommended):
```
ipfs://QmXxxx.../image.png
ipfs://bafybeid.../nft.jpg
```

**Benefits**:
- ✅ Decentralized and permanent
- ✅ Content-addressed (immutable)
- ✅ No hosting costs
- ✅ Supported by all major NFT tools

**HTTPS** (Acceptable):
```
https://yourcdn.com/images/1.png
https://arweave.net/...
```

**Requirements**:
- ✅ Must support CORS (Cross-Origin Resource Sharing)
- ✅ Images should be < 10 MB for fast loading
- ✅ Stable hosting (no downtime)

**Not Supported**:
- ❌ `data:` URIs (embedded base64)
- ❌ Authentication-required URLs
- ❌ Localhost or private IPs

---

## 3. Submission Process

### Step 1: Prepare Collection Information

Gather the following details:

**Contract Details**:
- Contract address (0x...)
- Token standard (ERC721 or ERC1155)
- Total supply (or max supply if mintable)
- Deployment transaction hash

**Project Details**:
- Collection name
- Collection symbol
- Project description (100-500 words)
- Project website URL
- Social media links (Twitter, Discord)
- Team information (optional but recommended)

**Visual Assets**:
- Collection banner image (1500×500px recommended)
- Profile image (400×400px, typically first NFT or logo)
- Sample NFT images (at least 3)

### Step 2: Submit Contract Address

**Important**: This submission process is for collections that are **not yet indexed** by our external indexer API and you want them added to the indexer database.

**Contact us via**:
- **Email**: team@lumio.markets
- **Discord**: [Lumio Official Discord](https://discord.gg/lumio)

**Subject**: "NFT Collection Submission - [Your Collection Name]"

**Include in email**:
```
Collection Name: 
Contract Address: 0x...
Token Standard: ERC721 / ERC1155
Total Supply: 
Deployment Date: 

Project Website: 
Twitter: 
Discord: 

Short Description (2-3 sentences):


Why should Lumio list your collection?
```

### Step 3: Indexer Addition & Verification Review

**Phase 1: Indexer Addition** (if not already indexed)
If your collection is not yet in our external indexer API:
- We'll add your contract address to the indexer
- The indexer will scan all historical Transfer events
- Metadata will be fetched and cached permanently
- This process takes **1-24 hours** depending on collection size

**Phase 2: Verification Review** (typically **1-3 business days**)
Our team will review your submission and check:

✅ **Technical Verification**:
- Contract implements required standards (see technical checks above)
- Metadata URIs are accessible and return valid JSON
- Images load correctly and meet format requirements
- Attributes are properly formatted
- At least 1 NFT has been minted

✅ **Project Verification**:
- Legitimate project with active community
- No scam indicators (honeypot, rugpull risk)
- Clear project purpose and roadmap
- Verifiable team or community backing

✅ **Quality Standards**:
- Artwork quality meets marketplace standards
- Metadata is complete and consistent across NFTs
- No copyright violations or unauthorized IP usage
- Professional presentation

### Step 4: Verification Request & On-Chain Approval

Once your collection passes review:

1. **Submit Verification Request**:
   - Reply to our approval email with confirmation
   - We'll guide you through the verification request process
   - Currently via email/Discord (UI coming soon)

2. **Admin Approval Process**:
   - Lumio admin reviews your verification request
   - Admin sends **on-chain transaction** to verify collection
   - Transaction calls: `setCollectionVerified(yourAddress, true)`
   - **Gas fees paid by Lumio admin** (no cost to you)
   - Confirmation time: 2-5 minutes on Gravity Chain

3. **Verification Status Tracking**:
   - We'll notify you via email when approved
   - Check status by contacting team@lumio.markets or Discord
   - **UI for self-service status tracking coming soon**
   - On-chain verification is permanent once set

4. **Launch**:
   - Collection goes live on marketplace immediately after on-chain verification
   - Your NFTs can now be listed on Open Marketplace
   - Added to verified collections list
   - Announcement on social media (optional)

---

## 4. Verification Criteria

### ✅ Approved Collections

Your collection is likely to be approved if:

**Technical Requirements:**
- ✅ **Contract Implementation**: Must implement `tokenURI()` (ERC721) or `uri()` (ERC1155)
- ✅ **Minted Supply**: At least 1 NFT minted (total supply > 0)
- ✅ **Accessible Metadata**: Metadata URLs must be publicly accessible (test fetch succeeds)
- ✅ **Standard Events**: Must emit standard `Transfer` events (ERC721) or `TransferSingle/TransferBatch` (ERC1155)
- ✅ **Valid JSON**: Metadata must be valid JSON format
- ✅ **Required Fields**: Metadata must include `name`, `description`, and `image`

**Project Quality:**
- ✅ **Active Community**: Discord/Twitter with engaged followers
- ✅ **Clear Utility**: NFTs serve a purpose (art, gaming, membership, etc.)
- ✅ **Professional Quality**: High-quality artwork and metadata
- ✅ **Transparent Team**: Doxxed team or verifiable project history
- ✅ **Gravity Native**: Built specifically for Gravity Chain ecosystem
- ✅ **Original Content**: Not copied from other chains

### ❌ Rejected Collections

Collections that will NOT be listed:

- ❌ **Scams/Rugs**: Projects with honeypot contracts or rug pull indicators
- ❌ **Copyright Violations**: Stolen artwork or unauthorized IP usage
- ❌ **Low Quality**: Poor artwork, incomplete metadata, or broken images
- ❌ **Spam/Meme Coins**: Collections with no real purpose or value
- ❌ **Impersonation**: Projects pretending to be other brands
- ❌ **Test/Personal NFTs**: Non-production collections
- ❌ **Galxe OATs**: Campaign badges (not typical NFT collections)

### ⚠️ Special Cases

**Brand Partnerships**:
If your collection involves major brands or licensed IP, provide proof of licensing rights.

**Generated/AI Art**:
AI-generated collections are acceptable if properly disclosed and have artistic merit.

**Derivative Projects**:
If building on existing IP (parodies, tributes), ensure legal compliance.

---

## 5. Indexing Process

### How the External Indexer Works

**Important**: Lumio Marketplace uses an **external indexer API** to track NFT data. This is a separate service that Lumio reads from.

Once your collection is added to the indexer:

1. **Scans Transfer Events**:
   - Indexer queries Gravity blockchain for all `Transfer` events
   - Tracks ownership from contract deployment to present
   - Historical backfill for existing collections

2. **Fetches Metadata**:
   - Calls `tokenURI()` for each token
   - Downloads metadata JSON from IPFS/HTTPS
   - Extracts name, description, image, attributes, rarity
   - **Metadata is cached permanently** after first fetch

3. **Caches Data**:
   - Stores NFT data in Cloudflare R2 storage
   - Indexed by collection and token ID
   - Images cached via CDN for fast loading

4. **Updates Ownership**:
   - Indexer updates ownership every **2 minutes**
   - Fetches recent transfers from Gravity blockchain
   - Updates ownership in real-time
   - New transfers detected within 2-4 minutes

### Performance Expectations

**Initial Indexing** (by external indexer):
- Small collections (<1000 NFTs): **5-30 minutes**
- Medium collections (1K-10K NFTs): **30 minutes - 2 hours**
- Large collections (>10K NFTs): **2-6 hours**

**Ownership Updates** (by external indexer):
- Indexer scans for new transfers: **Every 2 minutes**
- New transfers detected: **Within 2-4 minutes**
- Ownership reflected in marketplace: **Immediate** (reads from indexer API)

### Metadata Caching

**Refresh Schedule** (handled by external indexer):
- Metadata cached **permanently** after first fetch
- Re-fetched only if you explicitly request it
- If you update metadata, contact us to request cache invalidation

**To trigger metadata refresh**:
Email **team@lumio.markets** with: "Metadata Update Request - [Collection Address]"

Include:
- Collection address
- What changed in metadata
- Date of metadata update

---

## 6. Special Features

### Rarity Rankings

If your collection has rarity rankings, we display them on NFT pages:

**Requirements**:
- Include `rarity_score` and/or `rarity_rank` in metadata
- Scores must be consistent across collection
- Rank must be numeric (1 = rarest)

**Display**:
- "Rarity: #42 / 10,000"
- "Rarity Score: 487.23"
- Sorting by rarity in collection view

### Collection Profile Images

Your collection's profile image is automatically set to the **first NFT's image** (token #0 or #1).

**To use a custom logo**:
Contact us with:
- Collection address
- Logo image (400×400px PNG/JPG)
- We'll manually override the profile image

### Floor Price & Volume

**Floor Price** ✅ **Live**:
- Calculated by **Lumio Marketplace** (not the external indexer)
- Based on **active listings on Lumio** only
- Shows lowest-priced NFT currently listed
- Updated in real-time as listings change
- Displayed on collection pages

**Trading Volume & Sales** ✅ **Tracked**:
- Lumio tracks all trades that occur **on Lumio Marketplace only**
- External trades (other marketplaces) are **not counted**
- Sales history stored in Lumio database
- Volume stats: 24h, 7d, all-time (coming to UI soon)

**Important**: Only sales completed through Lumio Marketplace contracts are counted in statistics. Sales on other platforms will not appear in Lumio's volume/sales data.

### Collection Stats

Automatically calculated:
- ✅ Total supply
- ✅ Total holders (unique owners)
- ✅ Distribution (how many NFTs per holder)

---

## 7. Common Issues

### Issue: "No metadata found"

**Cause**: `tokenURI()` returns empty string or invalid URI

**Solution**:
- Ensure `tokenURI()` is implemented correctly
- Test with: `contract.tokenURI(1)` on Gravity Explorer
- Metadata URI must be publicly accessible

### Issue: "Images not loading"

**Cause**: CORS restrictions or broken IPFS gateway

**Solution**:
- For HTTPS: Enable CORS headers
- For IPFS: Use reliable gateway (ipfs.io, cloudflare-ipfs.com)
- Test image URL in browser

### Issue: "Attributes not displaying"

**Cause**: Incorrect `attributes` array format

**Solution**:
```json
// ✅ Correct
"attributes": [
  {"trait_type": "Color", "value": "Blue"}
]

// ❌ Wrong
"attributes": {
  "Color": "Blue"
}
```

### Issue: "Ownership not updating"

**Cause**: Cron job not detecting transfers

**Solution**:
- Wait 2-4 minutes after transfer
- Check if Transfer event was emitted correctly
- Contact support if still not updating

### Issue: "Rarity not showing"

**Cause**: Rarity fields not in supported format

**Solution**:
- Add `rarity_score` or `rarity_rank` to metadata root
- Or use `fuglys.rarity_score` nested format
- Or add as attributes with `trait_type: "Rarity Rank"`

---

## 8. Contact & Support

### General Inquiries & Collection Submission
- **Email**: team@lumio.markets
- **Response Time**: 24-48 hours (business days)

### Collection Submission
- **Email**: team@lumio.markets
- **Subject**: "NFT Collection Submission - [Your Collection Name]"
- **Discord**: [Lumio Official Discord](https://discord.gg/lumio)

### Technical Issues
- **Email**: team@lumio.markets
- **Discord**: [Lumio Official Discord](https://discord.gg/lumio) - #support channel

### Social Media
- **Discord**: [Lumio Community](https://discord.gg/lumio)
- **Website**: https://lumio.markets

---

## Appendix A: Example Metadata

### Example 1: PFP Collection (Basic)
```json
{
  "name": "Cool Cat #42",
  "description": "A unique Cool Cat with rare attributes from a collection of 10,000",
  "image": "ipfs://QmXxxx.../42.png",
  "attributes": [
    {
      "trait_type": "Background",
      "value": "Blue"
    },
    {
      "trait_type": "Fur",
      "value": "Golden"
    },
    {
      "trait_type": "Eyes",
      "value": "Laser"
    },
    {
      "trait_type": "Hat",
      "value": "Crown"
    }
  ]
}
```

### Example 2: Gaming NFT (Advanced)
```json
{
  "name": "Legendary Sword of Fire",
  "description": "A powerful weapon forged in the depths of the Fire Mountain. +50 Attack, +20 Fire Damage.",
  "image": "ipfs://QmYyyy.../sword.png",
  "animation_url": "ipfs://QmZzzz.../sword_spin.mp4",
  "external_url": "https://mygame.com/items/sword-of-fire",
  "attributes": [
    {
      "trait_type": "Item Type",
      "value": "Weapon"
    },
    {
      "trait_type": "Rarity",
      "value": "Legendary"
    },
    {
      "display_type": "number",
      "trait_type": "Attack Power",
      "value": 150
    },
    {
      "display_type": "number",
      "trait_type": "Fire Damage",
      "value": 20
    },
    {
      "display_type": "number",
      "trait_type": "Durability",
      "value": 95
    }
  ],
  "rarity_score": 892.5,
  "rarity_rank": 15
}
```

### Example 3: Art Collection (Minimal)
```json
{
  "name": "Abstract #7",
  "description": "Digital generative art piece from the Abstracts collection. Each piece is unique and algorithmically generated.",
  "image": "ipfs://QmAaaaa.../7.png",
  "external_url": "https://artproject.com/abstract/7",
  "attributes": [
    {
      "trait_type": "Artist",
      "value": "Jane Doe"
    },
    {
      "trait_type": "Color Palette",
      "value": "Warm"
    },
    {
      "trait_type": "Composition",
      "value": "Geometric"
    }
  ]
}
```

---

## Appendix B: Contract Examples

### ERC721 Example
```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/utils/Strings.sol";

contract MyNFTCollection is ERC721 {
    using Strings for uint256;
    
    string private baseURI;
    uint256 public totalSupply;
    
    constructor(string memory _baseURI) ERC721("My NFT Collection", "MNC") {
        baseURI = _baseURI;
    }
    
    function mint() external {
        uint256 tokenId = totalSupply++;
        _mint(msg.sender, tokenId);
    }
    
    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        require(_exists(tokenId), "Token does not exist");
        return string(abi.encodePacked(baseURI, tokenId.toString(), ".json"));
    }
}
```

### Metadata Hosting on IPFS

**Option 1: CID per token**
```solidity
string baseURI = "ipfs://QmBase.../";
// Returns: ipfs://QmBase.../1.json
```

**Option 2: Folder CID**
```solidity
string baseURI = "ipfs://QmFolder/";
// Returns: ipfs://QmFolder/1.json
```

---

## FAQ

**Q: How long does approval take?**
A: Typically 1-3 business days for review. If your collection isn't indexed yet, add 1-24 hours for indexer to scan it. On-chain verification by admin takes 2-5 minutes after approval.

**Q: Can I update metadata after listing?**
A: Yes, but metadata is cached permanently by the indexer. Email team@lumio.markets with "Metadata Update Request" to refresh the cache.

**Q: Do you charge listing fees?**
A: No, verification and listing are completely free. Admin pays gas fees for on-chain verification.

**Q: Can I list on multiple marketplaces?**
A: Yes! Your NFTs can be listed on multiple marketplaces simultaneously. However, sales on other platforms won't count toward Lumio's volume statistics.

**Q: What if my collection is already on OpenSea/other chains?**
A: You'll need to deploy a new contract on Gravity Chain. We only support Gravity Chain (chainId: 1625) NFTs.

**Q: Do you support dynamic/evolving NFTs?**
A: Yes, if metadata changes, contact team@lumio.markets to refresh the indexer cache. Automatic detection may be added in the future.

**Q: How often does ownership update?**
A: The external indexer updates ownership every 2 minutes. New transfers are detected within 2-4 minutes and immediately reflected in Lumio marketplace.

**Q: How do I check my verification status?**
A: Currently via email (team@lumio.markets) or Discord. A self-service UI for status tracking is coming soon. Once verified on-chain, status is permanent.

**Q: What happens after I submit my collection?**
A: 1) If not indexed yet, we add it to the indexer (1-24 hours). 2) Team reviews for quality/legitimacy (1-3 days). 3) Admin approves and sends on-chain transaction to verify. 4) You're notified via email when live.

---

## Changelog

- **v1.0** (Dec 2025): Initial listing guide published
- Support for ERC721/ERC1155, IPFS metadata, rarity rankings
- Automated 2-minute ownership sync via Explorer API

---

## Troubleshooting

### Why was my collection rejected?

Common rejection reasons:

**Technical Issues:**
- ❌ Contract doesn't implement `tokenURI()` or `uri()` function
- ❌ Metadata URLs return 404 or invalid JSON
- ❌ Images fail to load (broken links, CORS issues)
- ❌ No NFTs have been minted (total supply = 0)
- ❌ Transfer events not emitted correctly
- ❌ Metadata missing required fields (name, description, image)

**Quality Issues:**
- ❌ Low-quality or placeholder artwork
- ❌ Incomplete or inconsistent metadata across NFTs
- ❌ Copyright violations or stolen artwork
- ❌ Suspicious contract code (honeypot patterns)
- ❌ No active community or social presence

**Policy Violations:**
- ❌ Scam/rugpull indicators
- ❌ Impersonating existing projects
- ❌ Adult content or illegal material
- ❌ Spam or test collections

**What to do if rejected:**
1. Review the rejection reason in our email
2. Fix the identified issues
3. Re-submit after 7 days with explanation of changes

### My collection isn't showing up

**Checklist:**
- ✅ Did you receive approval confirmation email?
- ✅ Did admin send on-chain verification transaction?
- ✅ Is your collection in the external indexer?
- ✅ Have NFTs been minted? (total supply > 0)
- ✅ Wait 2-4 minutes after approval for indexer to update

**Still not showing?**
Contact team@lumio.markets with:
- Collection contract address
- Screenshot of approval email
- Link to collection on Gravity Explorer

### Metadata/images not updating

**Issue**: You updated metadata but changes don't appear

**Solution**:
1. Email team@lumio.markets with subject: "Metadata Update Request"
2. Include:
   - Collection address
   - What changed
   - Date of update
3. We'll request indexer cache invalidation
4. Changes appear within 10-30 minutes

**Note**: Metadata is cached permanently by design for performance. Updates require manual cache refresh.

### Ownership not syncing

**Issue**: NFT sold/transferred but still shows old owner

**Likely causes:**
- ⏱️ Wait 2-4 minutes - indexer updates every 2 minutes
- 🔗 Transfer happened on-chain but indexer hasn't scanned that block yet
- ⚠️ Transfer event wasn't emitted correctly

**Steps to resolve:**
1. Wait 5 minutes and refresh page
2. Check transaction on Gravity Explorer - was Transfer event emitted?
3. If still wrong after 10 minutes, contact team@lumio.markets with:
   - Collection + Token ID
   - Transaction hash of transfer
   - Expected owner address

### Floor price showing incorrectly

**Issue**: Floor price doesn't match lowest listing

**Explanation**: Floor price is calculated from **active Lumio Marketplace listings only**. It does NOT include:
- Listings on other marketplaces
- NFTs listed but then transferred (stale listings)
- Offers (only fixed-price listings count)

**If floor price is wrong:**
1. Check if lowest-priced NFT is actually listed on Lumio
2. Refresh page (cache may be 1-2 minutes old)
3. If still incorrect after 5 minutes, report to team@lumio.markets

### Volume statistics missing

**Important**: Lumio only tracks sales completed **through Lumio Marketplace contracts**.

**Not counted:**
- ❌ Sales on other marketplaces (OpenSea, etc.)
- ❌ Direct transfers (wallet-to-wallet)
- ❌ Offers/auctions on other platforms

**If Lumio sales aren't showing:**
- Wait 2-5 minutes after sale completes
- Check transaction succeeded on Gravity Explorer
- Verify sale went through Lumio Marketplace contract (not TheOpenMarket)

### Verification status stuck

**Issue**: Submitted verification request but status hasn't changed

**Timeline expectations:**
- ⏱️ Review: 1-3 business days
- ⏱️ On-chain verification: 2-5 minutes after admin approval
- ⏱️ Email notification: Within 1 hour of status change

**If waiting longer:**
- Check spam/junk folder for emails from team@lumio.markets
- Ask in Discord #support channel for status update
- Provide collection address for faster lookup

### Need urgent help?

**Priority support for:**
- 🚨 Security issues (suspected hack, vulnerability)
- 🔴 Critical bugs affecting many users
- 💰 Sales/transfers not processing

**Contact**:
- Discord: https://discord.gg/lumio (ping @admin for urgent issues)
- Email: team@lumio.markets (subject: "URGENT - [Brief description]")

**Non-urgent inquiries:**
- Use normal support channels
- Response time: 24-48 hours

---

**Ready to list your collection?**  
📧 Email us at **team@lumio.markets** with your contract address!
