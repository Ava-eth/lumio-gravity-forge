# NFT Metadata Guide for Lumio Marketplace

## 📋 Table of Contents
1. [Understanding NFT Metadata](#understanding-nft-metadata)
2. [ERC-721 Metadata Standard](#erc-721-metadata-standard)
3. [Metadata Structure](#metadata-structure)
4. [IPFS Upload Process](#ipfs-upload-process)
5. [Contract Integration](#contract-integration)
6. [Common Issues & Solutions](#common-issues--solutions)
7. [Best Practices](#best-practices)

---

## Understanding NFT Metadata

NFT metadata is **off-chain data** that describes your NFT. While the token itself lives on the blockchain, the metadata (images, descriptions, attributes) is typically stored on IPFS and referenced by a URI.

### Why Wallets Show \"Unknown\"
When a wallet shows \"+ 1 unknown\", it means:
- ✅ The NFT contract was called successfully
- ❌ The wallet cannot read the metadata (missing or incorrectly formatted tokenURI)

---

## ERC-721 Metadata Standard

Your NFT contract **MUST** implement the `tokenURI` function that returns metadata in this format:

```solidity
function tokenURI(uint256 tokenId) public view returns (string memory) {
    return string(abi.encodePacked(baseURI, tokenId.toString(), \".json\"));
}
```

### Example:
- Base URI: `ipfs://QmX.../metadata/`
- Token ID: `1`
- Result: `ipfs://QmX.../metadata/1.json`

---

## Metadata Structure

### Standard JSON Format (OpenSea Compatible)

```json
{
  "name": "Cool NFT #1",
  "description": "This is an awesome NFT from the Cool Collection",
  "image": "ipfs://QmY.../image.png",
  "external_url": "https://your-marketplace.com/nft/1",
  "attributes": [
    {
      "trait_type": "Background",
      "value": "Blue"
    },
    {
      "trait_type": "Rarity",
      "value": "Rare"
    },
    {
      "display_type": "number",
      "trait_type": "Power Level",
      "value": 85
    }
  ],
  "background_color": "FFFFFF"
}
```

### Field Descriptions

| Field | Required | Description |
|-------|----------|-------------|
| `name` | ✅ Yes | The name of the NFT |
| `description` | ✅ Yes | Detailed description |
| `image` | ✅ Yes | IPFS URI to the image |
| `external_url` | ❌ No | Link to your marketplace |
| `attributes` | ❌ No | Array of traits/properties |
| `background_color` | ❌ No | 6-digit hex color (no #) |

---

## IPFS Upload Process

### Step 1: Upload Image to IPFS

```typescript
const imageFile = /* your image file */;
const imageResult = await IPFSService.uploadFile(imageFile);
// Returns: { url: "ipfs://Qm.../image.png", hash: "Qm..." }
```

### Step 2: Create Metadata JSON

```typescript
const metadata = {
  name: "Cool NFT #1",
  description: "My awesome NFT",
  image: imageResult.url, // ipfs://Qm.../image.png
  attributes: [
    { trait_type: "Color", value: "Blue" },
    { trait_type: "Rarity", value: "Rare" }
  ],
  external_url: "https://your-site.com/nft/1",
  background_color: "0000FF"
};
```

### Step 3: Upload Metadata to IPFS

```typescript
const metadataResult = await IPFSService.uploadJSON(metadata);
// Returns: { url: "ipfs://Qm.../metadata.json", hash: "Qm..." }
```

### Step 4: Store in Database

```typescript
await supabase.from('nfts').insert({
  name: metadata.name,
  description: metadata.description,
  image_url: metadata.image,
  metadata_uri: metadataResult.url, // This is critical!
  attributes: metadata.attributes,
  // ... other fields
});
```

---

## Contract Integration

### For Collection Deployment

When deploying a collection, the **base URI** should point to a folder containing all metadata files:

```typescript
// CORRECT Structure:
ipfs://QmXYZ.../
  ├── 1.json
  ├── 2.json
  ├── 3.json
  └── ...

// Contract baseURI: "ipfs://QmXYZ.../"
// tokenURI(1) = "ipfs://QmXYZ.../1.json"
```

### Setting Base URI in Contract

```solidity
constructor(
    string memory _name,
    string memory _symbol,
    string memory _baseURI  // "ipfs://QmXYZ.../"
) ERC721(_name, _symbol) {
    baseURI = _baseURI;
}

function tokenURI(uint256 tokenId) public view override returns (string) {
    require(_exists(tokenId), "Token does not exist");
    return string(abi.encodePacked(baseURI, tokenId.toString(), \".json\"));
}
```

---

## Common Issues & Solutions

### Issue 1: Wallet Shows \"Unknown\"
**Problem:** tokenURI returns empty or invalid data

**Solutions:**
1. ✅ Verify contract has `baseURI` set
2. ✅ Check metadata JSON is uploaded to IPFS
3. ✅ Ensure metadata follows standard format
4. ✅ Test tokenURI function manually

```bash
# Test on contract
curl https://ipfs.io/ipfs/<YOUR_HASH>/1.json
# Should return valid JSON metadata
```

### Issue 2: Images Not Displaying
**Problem:** Image URL is incorrect or not accessible

**Solutions:**
1. ✅ Use IPFS gateway: `ipfs://Qm...` or `https://ipfs.io/ipfs/Qm...`
2. ✅ Verify image was uploaded successfully
3. ✅ Check image format (PNG, JPG, GIF, WEBP)
4. ✅ Ensure image size < 5MB

### Issue 3: Attributes Not Showing
**Problem:** attributes array is malformed

**Correct Format:**
```json
{
  "attributes": [
    {
      "trait_type": "Background",
      "value": "Blue"
    }
  ]
}
```

**Wrong Format:**
```json
{
  "attributes": {
    "Background": "Blue"  // ❌ Wrong - should be array
  }
}
```

---

## Best Practices

### 1. Pre-Upload Metadata Before Minting
```typescript
// ✅ CORRECT: Upload first, then mint
const metadata = await uploadToIPFS(/* ... */);
await mintNFT(contractAddress, metadata.url);

// ❌ WRONG: Mint first, upload later
await mintNFT(contractAddress);
// NFT exists but has no metadata!
```

### 2. Use Consistent Naming
```
Collection: Cool NFTs
Token IDs: 1, 2, 3, ...
Metadata Files: 1.json, 2.json, 3.json
Images: 1.png, 2.png, 3.png
```

### 3. Validate Metadata Before Upload
```typescript
function validateMetadata(metadata: any): boolean {
  if (!metadata.name || !metadata.description || !metadata.image) {
    console.error("Missing required fields");
    return false;
  }
  
  if (!metadata.image.startsWith('ipfs://')) {
    console.error("Image must be IPFS URI");
    return false;
  }
  
  if (metadata.attributes && !Array.isArray(metadata.attributes)) {
    console.error("Attributes must be an array");
    return false;
  }
  
  return true;
}
```

### 4. Test Metadata URLs
```typescript
// After uploading, verify it's accessible
const metadataUrl = "ipfs://Qm.../1.json";
const httpUrl = metadataUrl.replace('ipfs://', 'https://ipfs.io/ipfs/');

const response = await fetch(httpUrl);
const data = await response.json();
console.log("Metadata:", data);
```

---

## Workflow Summary

```mermaid
graph TD
    A[Create NFT Image] --> B[Upload Image to IPFS]
    B --> C[Get IPFS Image URL]
    C --> D[Create Metadata JSON]
    D --> E[Upload Metadata to IPFS]
    E --> F[Get Metadata URI]
    F --> G[Set as Base URI in Contract]
    G --> H[Mint NFT]
    H --> I[Wallet Reads tokenURI]
    I --> J[Fetches Metadata from IPFS]
    J --> K[Displays NFT with Image & Name]
```

---

## Example: Complete Minting Flow

```typescript
// 1. Upload image
const imageFile = document.getElementById('nft-image').files[0];
const imageResult = await IPFSService.uploadFile(imageFile);

// 2. Create metadata
const metadata = {
  name: `Cool NFT #${tokenId}`,
  description: "An awesome collectible",
  image: imageResult.url,
  attributes: [
    { trait_type: "Color", value: "Blue" },
    { trait_type: "Rarity", value: "Legendary" }
  ]
};

// 3. Upload metadata
const metadataResult = await IPFSService.uploadJSON(metadata);

// 4. Save to database
await supabase.from('nfts').insert({
  name: metadata.name,
  description: metadata.description,
  image_url: metadata.image,
  metadata_uri: metadataResult.url,
  attributes: metadata.attributes,
  token_id: tokenId,
  contract_address: contractAddress
});

// 5. Mint NFT (contract should already have baseURI set)
await mintNFT(contractAddress, tokenId);

// ✅ Now wallet will show: "Cool NFT #1" with image!
```

---

## Troubleshooting Checklist

- [ ] Contract implements `tokenURI(uint256)` function
- [ ] Base URI is set in contract (ends with `/`)
- [ ] Metadata files named as `{tokenId}.json`
- [ ] Metadata JSON follows OpenSea standard
- [ ] Image uploaded to IPFS (starts with `ipfs://`)
- [ ] Metadata uploaded to IPFS
- [ ] tokenURI returns valid IPFS URL
- [ ] Metadata accessible via IPFS gateway
- [ ] All required fields present (name, description, image)
- [ ] Attributes are in array format

---

## Support

For issues with Pinata (IPFS provider):
- Dashboard: https://pinata.cloud/
- Docs: https://docs.pinata.cloud/

For ERC-721 standard:
- Official Spec: https://eips.ethereum.org/EIPS/eip-721
- Metadata Extension: https://eips.ethereum.org/EIPS/eip-721#metadata

---

**Pro Tip:** Use the Pinata file manager to organize your IPFS uploads. Create folders for:
- `/images` - All NFT images
- `/metadata` - All metadata JSON files
- `/collections/{collection-name}` - Per-collection organization
