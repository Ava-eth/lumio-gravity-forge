# Collection Deployment & Minting Flow Guide

## Overview
This guide explains the relationship between NFT collections and NFTs, and how the minting process works on Lumio.

---

## 1. What is an NFT Collection?

An **NFT Collection** is a smart contract deployed on the blockchain that:
- Acts as a container/template for NFTs
- Defines the rules for minting (price, supply, royalties)
- Manages the total supply and minting permissions
- Controls who can mint (public, whitelist, owner-only)

Think of it like a **factory** that produces individual NFTs.

### Collection Properties:
- **Contract Address**: Unique blockchain address (e.g., `0x445C9Eb92Ae7451144C6d32068274fBd8d1d6bcD`)
- **Name**: Collection name (e.g., "Lumio Genesis")
- **Symbol**: Token symbol (e.g., "LMG")
- **Max Supply**: Maximum number of NFTs that can be minted
- **Mint Price**: Cost to mint each NFT (in G tokens)
- **Royalty Fee**: Creator royalty percentage (e.g., 5%)

---

## 2. Deployment Process

### Step 1: Deploy Collection Contract
When you click "Deploy New Contract":
1. You fill in collection details (name, symbol, supply, price, royalty)
2. The contract is deployed to the Lumio blockchain
3. You receive a **Contract Address** (e.g., `0x445C...`)
4. The contract is automatically saved to the database (`user_contracts` table)

```solidity
// What happens on-chain:
NFTCollection newCollection = new NFTCollection(
    "Lumio Genesis",  // name
    "LMG",            // symbol
    10000,            // maxSupply
    0.01 ether,       // mintPrice
    500               // royaltyFee (5%)
);
```

### Step 2: Contract is Recorded
After successful deployment:
- **Blockchain**: Contract is live at the deployed address
- **Database**: Contract details saved in Supabase
- **Factory**: Contract address stored in the factory's `deployedCollections` array

---

## 3. Minting Process

### What is Minting?
**Minting** is the process of creating individual NFTs within a deployed collection.

### Three Types of Minting:

#### A. Quick Mint (Bulk Minting)
- **Location**: Profile → My Contracts → Quick Mint tab
- **Purpose**: Mint multiple NFTs quickly without uploading images
- **How it works**:
  - Select your collection
  - Choose quantity (1-10)
  - Select category tags (1-3)
  - Pay: (mint price × quantity) + (50G platform fee × quantity)
  - NFTs are minted to your wallet

```typescript
// Example: Minting 5 NFTs
Total Cost = (0.01G × 5) + (50G × 5) = 0.05G + 250G = 250.05G
```

#### B. Create NFT (Individual with Metadata)
- **Location**: Profile → My Contracts → Create NFT tab
- **Purpose**: Create unique NFTs with custom images and metadata
- **Process**:
  1. Upload image (max 5MB)
  2. Add name, description, attributes
  3. Select category tags
  4. Image uploaded to IPFS via Pinata
  5. Metadata (JSON) uploaded to IPFS
  6. NFT minted with metadata URI
  7. NFT saved to database with IPFS links

```json
// Metadata structure stored on IPFS:
{
  "name": "Lumio Genesis #1",
  "description": "First NFT from Lumio Genesis collection",
  "image": "ipfs://QmX...",  // IPFS hash from Pinata
  "attributes": [
    { "trait_type": "Rarity", "value": "Legendary" },
    { "trait_type": "Background", "value": "Galaxy" }
  ]
}
```

#### C. Public Minting (For Others)
- **Location**: Collections page / Live Minting page
- **Purpose**: Allow anyone to mint from your collection
- **Requirements**:
  - Minting must be enabled by owner
  - User must not be on blacklist (if whitelist enabled)
  - Supply must not be sold out

---

## 4. The Complete Flow

```
┌─────────────────────────────────────────────────────────────┐
│                    1. DEPLOY COLLECTION                     │
│                                                             │
│  User → RealContractDeployment → Factory Contract          │
│  Result: Contract Address (e.g., 0x445C...)               │
│  Saved: user_contracts table in Supabase                   │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                   2. COLLECTION IS LIVE                      │
│                                                             │
│  • Contract deployed on blockchain                          │
│  • Factory tracks address                                   │
│  • Appears in "My Contracts"                                │
│  • Ready for minting                                        │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                      3. MINT NFTs                           │
│                                                             │
│  Option A: Quick Mint (bulk, no metadata)                  │
│  Option B: Create NFT (with image & metadata → IPFS)       │
│  Option C: Public Mint (anyone can mint)                   │
│                                                             │
│  Each mint:                                                 │
│  • Calls collection.mint(amount)                            │
│  • Pays mint price + platform fee                          │
│  • Increments token counter                                │
│  • NFT assigned unique tokenId                             │
│  • Stored in nfts table                                     │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                   4. NFTs ARE CREATED                        │
│                                                             │
│  • Each NFT has unique tokenId (0, 1, 2, ...)              │
│  • Belongs to collection contract                          │
│  • Owner can list on marketplace                           │
│  • Creator earns royalties on sales                        │
│  • Metadata stored on IPFS (permanent)                     │
└─────────────────────────────────────────────────────────────┘
```

---

## 5. Key Concepts

### Collection vs NFT

| Aspect | Collection | NFT |
|--------|-----------|-----|
| **Type** | Smart Contract | Individual Token |
| **Address** | Contract Address | TokenId within contract |
| **Uniqueness** | One per deployment | Many per collection |
| **Minting** | Deployed once | Minted multiple times |
| **Database** | `user_contracts` | `nfts` |

### Example:
```
Collection: "Lumio Genesis" at 0x445C9Eb92Ae7451144C6d32068274fBd8d1d6bcD
  ├── NFT #0: "Lumio Genesis #1" (tokenId: 0)
  ├── NFT #1: "Lumio Genesis #2" (tokenId: 1)
  ├── NFT #2: "Lumio Genesis #3" (tokenId: 2)
  └── ... (up to maxSupply)
```

---

## 6. Syncing Deployed Contracts

### The "Sync from Blockchain" Button
Located in Profile → My Contracts, this button:
1. Fetches all deployed collections from factory contract
2. Reads collection details (name, symbol, supply, price)
3. Saves missing contracts to database
4. Ensures all your deployed contracts appear

### When to Use:
- After deploying from another wallet/device
- If contract doesn't appear in "My Contracts"
- To import existing collections

---

## 7. IPFS & Pinata Integration

### Why IPFS?
- **Decentralized**: No single point of failure
- **Permanent**: Content-addressable (hash-based)
- **Standard**: NFT metadata standard (ERC-721)

### Pinata Service:
We use Pinata to upload to IPFS because:
- Reliable IPFS gateway
- Fast uploads
- Metadata management
- Professional infrastructure

### What Gets Uploaded:
1. **Image** → IPFS hash (e.g., `QmX...`)
2. **Metadata JSON** → IPFS hash with image reference
3. **NFT** → Minted with metadata URI

```
Image File → Pinata → ipfs://QmImageHash
                            ↓
Metadata JSON → Pinata → ipfs://QmMetadataHash
                            ↓
NFT Mint → Blockchain → tokenURI = ipfs://QmMetadataHash
```

---

## 8. Summary

**To create and sell NFTs on Lumio:**

1. ✅ **Deploy Collection**: Create your NFT collection contract
2. ✅ **Mint NFTs**: Create individual NFTs in the collection
3. ✅ **List on Marketplace**: Set price and list for sale
4. ✅ **Earn Royalties**: Receive royalties on secondary sales

**Remember:**
- Collection = Container (deployed once)
- NFT = Individual token (minted multiple times)
- Minting = Creating NFTs from a collection
- Metadata = Stored on IPFS (images, attributes)

---

## Need Help?
- Use the "Contact Support" button in the footer
- Admins see messages in the Admin Panel
- Users chat with support via the floating chat button

---

**Happy Minting! 🚀**
