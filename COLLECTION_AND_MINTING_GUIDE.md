# Collection Metadata & Minting Guide

## Overview

This guide explains how to prepare, upload, and manage NFT collection metadata for your deployed contracts on the LUMIO NFT Marketplace.

## Metadata Structure

### Folder Organization

Your NFT collection metadata folder should be organized as follows:

```
my-nft-collection/
├── 0.png
├── 0.json
├── 1.png
├── 1.json
├── 2.png
├── 2.json
└── ...
```

### File Naming Convention

- **Images**: `0.png`, `1.png`, `2.png`, etc.
- **Metadata**: `0.json`, `1.json`, `2.json`, etc.
- Token IDs start from 0 and increment sequentially
- Files must be numbered in order (0, 1, 2, 3, ...)

### JSON Metadata Format

Each JSON file should follow the ERC721 metadata standard:

```json
{
  "name": "My NFT #0",
  "description": "Description of this NFT",
  "image": "0.png",
  "attributes": [
    {
      "trait_type": "Background",
      "value": "Blue"
    },
    {
      "trait_type": "Eyes",
      "value": "Green"
    },
    {
      "trait_type": "Rarity",
      "value": "Common"
    }
  ]
}
```

### Supported Image Formats

- PNG (recommended)
- JPG/JPEG
- GIF
- WEBP
- SVG

## Upload Process

### Step 1: Deploy Your Contract

First, deploy your NFT collection contract through the platform:

1. Go to Profile → Create → Deploy Contract
2. Set your collection details (name, symbol, max supply, etc.)
3. Pay the deployment fee and confirm the transaction
4. Wait for contract deployment confirmation

### Step 2: Prepare Your Metadata

1. Create your NFT images (recommended: 1000x1000px or higher)
2. Generate JSON metadata files for each image
3. Ensure file naming follows the convention (0.png, 0.json, 1.png, 1.json, etc.)
4. Organize all files in a single folder

### Step 3: Upload to IPFS

1. Go to Profile → Manage Contracts → Upload Metadata tab
2. Select your deployed contract
3. Click "Select Metadata Folder" and choose your prepared folder
4. Review the file count and selection
5. Click "Upload & Set Base URI"
6. Wait for upload to complete (~30 seconds for 100 files)

### Step 4: Set Base URI

After successful upload:

1. The IPFS CID (Content Identifier) will be displayed
2. Confirm the transaction in your wallet to set the base URI
3. Wait for transaction confirmation
4. Your collection metadata is now live!

## Minting Process

### Owner Minting (Free)

As the contract owner, you can mint NFTs for free:

1. Go to Live Collections page
2. Find your collection
3. Click on it to open the minting interface
4. Use "Quick Mint" to mint without paying fees
5. Specify the amount to mint
6. Confirm transaction

The minted NFTs will automatically use the metadata from IPFS:
- Token ID 0 → `ipfs://{CID}/0.json` → displays `0.png`
- Token ID 1 → `ipfs://{CID}/1.json` → displays `1.png`
- And so on...

### Public Minting

To allow others to mint from your collection:

1. Go to Profile → Manage Contracts
2. Toggle "Public Minting" on your contract
3. Set a mint price (in G tokens)
4. Users can now mint by paying the set price

## Important Notes

### Base URI Format

- The base URI is automatically set as: `ipfs://{CID}/`
- When users mint token ID 5, the contract will look for: `ipfs://{CID}/5.json`
- The JSON file should reference: `"image": "5.png"`

### File Limits

- Maximum folder size: 500MB
- Maximum file count: 10,000 files
- Individual file size limit: 5MB per file

### IPFS Gateways

Your metadata will be accessible via multiple IPFS gateways:
- `https://gateway.pinata.cloud/ipfs/{CID}`
- `https://ipfs.io/ipfs/{CID}`
- `https://cloudflare-ipfs.com/ipfs/{CID}`

### Updating Metadata

To update your collection's metadata:

1. Prepare a new metadata folder
2. Upload it via the same process
3. The base URI will be updated to the new IPFS CID
4. **Note**: Already minted NFTs will now point to the new metadata

### Troubleshooting

**Upload fails:**
- Check file naming convention
- Ensure all files are under 5MB
- Verify you have both images and JSON files

**Metadata not showing:**
- Wait a few minutes for IPFS propagation
- Check if base URI is set correctly on contract
- Verify JSON format is correct

**Transaction fails:**
- Ensure you're the contract owner
- Check you have enough G tokens for gas
- Try again after a few minutes

## Best Practices

1. **Always backup your metadata folder** before uploading
2. **Test with a small collection first** (e.g., 10 NFTs)
3. **Use consistent image dimensions** for all NFTs
4. **Double-check file naming** before uploading
5. **Keep metadata immutable** once uploaded (IPFS is permanent)
6. **Include descriptive attributes** for better marketplace display

## Example Workflow

1. Create 100 NFT images (0.png to 99.png)
2. Generate 100 JSON files (0.json to 99.json)
3. Deploy contract with max supply of 100
4. Upload folder to IPFS via platform
5. Set base URI on contract
6. Enable public minting
7. Users can now mint NFTs 0-99 with proper metadata

## Support

For issues or questions:
- Check the API Documentation
- Visit the troubleshooting guide
- Contact support via the messaging system
