# NFT Creation and Contract Deployment Guide

This document explains how NFT creation and contract deployment work on the LUMIO marketplace.

## User Roles & Permissions

### 1. Unverified Users
**Can:**
- Browse NFTs and collections
- View marketplace listings
- Mint from public live collections (quick mint only - no metadata)
- Purchase NFTs with G tokens
- Connect wallet

**Cannot:**
- Deploy new smart contracts
- Create NFTs with custom metadata and images
- Upload files to IPFS
- Become verified creators

### 2. Verified Creators
**Can:**
- Everything unverified users can do, PLUS:
- Deploy new NFT smart contracts
- Create NFTs with custom metadata
- Upload images and files to IPFS via Pinata
- Mint NFTs with metadata to their deployed contracts
- Manage their deployed contracts (edit, delete, update)

**How to Become Verified:**
1. Complete your profile (display name, bio, avatar)
2. Verify your Galxe passport
3. Both conditions must be met

## Contract Deployment

### Who Can Deploy?
- Only **verified creators**
- Admins can grant free deployment privileges

### Deployment Process
1. Navigate to Profile → Contracts
2. Click "Deploy New Contract"
3. Fill in contract details:
   - Contract name
   - Symbol
   - Max supply
   - Mint price
   - Royalty fee (basis points, e.g., 500 = 5%)
4. Pay deployment fee (unless admin with free privileges)
5. Contract is deployed to Gravity Chain
6. Contract address is saved to database

### Contract Management
After deployment, owners can:
- **Edit**: Update contract name and symbol in database
- **Delete**: Remove contract from database (doesn't affect blockchain)
- **Mint**: Create NFTs to the contract
- **View Stats**: See total minted, NFTs created

Access via Profile → Contracts → "Manage Contracts" tab

## NFT Minting

### Types of Minting

#### 1. Quick Mint (No Metadata)
**Available to:** Everyone (including unverified users)
**Location:** Live Minting page
**Process:**
- Select deployed contract
- Choose amount
- Pay mint price + platform fee
- NFTs minted without custom metadata
- Token URIs can be set later

#### 2. Create NFT with Metadata
**Available to:** Verified creators only
**Location:** Live Minting page, Profile creation
**Process:**
1. Upload image file (max 5MB)
2. Set NFT details:
   - Name *
   - Description *
   - External URL (optional)
   - Background color (optional)
   - Attributes (optional trait_type/value pairs)
   - Category tags (1-3 required)
3. Image uploaded to IPFS via Pinata
4. Metadata JSON created and uploaded to IPFS
5. NFT minted with metadata URI
6. NFT saved to database

#### 3. Owner Mint
**Available to:** Contract owners only
**Location:** Live Minting page
**Process:**
- Owner can mint for FREE (no fees)
- Used for giveaways, reserves, team mints
- Calls `ownerMint` function instead of `mint`

### Metadata Structure
```json
{
  "name": "NFT Name",
  "description": "NFT Description",
  "image": "ipfs://QmXXXXXX...",
  "attributes": [
    {
      "trait_type": "Background",
      "value": "Blue"
    }
  ],
  "external_url": "https://example.com",
  "background_color": "FFFFFF"
}
```

## Pricing & Fees

### Minting Costs
- **Public Mint**: `(Mint Price + Platform Fee) × Amount`
- **Owner Mint**: FREE (owner already paid deployment fee)
- **Currency**: All transactions in G token (Gravity native token)

### Platform Fees
- Retrieved from NFT Collection Factory contract
- Collected for each NFT minted
- Goes to platform treasury

## Live Collections

### What Are Live Collections?
Collections currently in their minting period with:
- `is_live_minting = true`
- Current time between `mint_start_date` and `mint_end_date`

### Minting from Live Collections
1. Browse Live Collections page
2. Click "Mint NFTs" on collection
3. Choose minting type:
   - Quick Mint (everyone)
   - Create with Metadata (verified only)
4. Complete minting process

## Contract Syncing

Contracts deployed directly via blockchain can be synced to database:
1. Go to Profile → Contracts
2. Click "Sync from Blockchain"
3. System reads deployed collections from factory
4. Missing contracts added to database with default values
5. User can then edit contract details

## Access Control Summary

| Feature | Unverified | Verified | Contract Owner | Admin |
|---------|-----------|----------|----------------|-------|
| Quick Mint | ✅ | ✅ | ✅ | ✅ |
| Create NFT with Metadata | ❌ | ✅ | ✅ | ✅ |
| Deploy Contract | ❌ | ✅ | N/A | ✅ |
| Owner Mint (Free) | ❌ | ❌ | ✅ | ❌ |
| Manage Contracts | ❌ | ✅ (own) | ✅ (own) | ✅ (all) |
| Free Deployment | ❌ | ❌ | N/A | ✅ (if granted) |

## Important Notes

1. **Verification Required**: Metadata creation and contract deployment require verified creator status
2. **Currency**: All prices displayed in G token, not ETH
3. **IPFS**: Uses Pinata service for decentralized storage
4. **Owner Benefits**: Contract owners can mint for free
5. **Public Access**: Anyone can quick mint from public live collections
6. **Contract Management**: Full CRUD operations available via Manage Contracts tab
