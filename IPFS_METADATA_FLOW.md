# IPFS Metadata Upload Flow on Lumio

## Complete Architecture Overview

### System Components

1. **Frontend (React/TypeScript)**
   - File selection and validation
   - User interface for uploads
   - Transaction management

2. **Supabase Edge Functions (Deno)**
   - Secure API key management
   - Proxy for Pinata IPFS service
   - Two functions:
     - `upload-to-ipfs` - Single file upload
     - `upload-folder-to-ipfs` - Batch folder upload

3. **Pinata (IPFS Service)**
   - Decentralized storage provider
   - Content pinning service
   - Returns IPFS hash (CID)

4. **Smart Contracts (Gravity Chain)**
   - NFT Collection contract with `setBaseURI()`
   - Stores IPFS base URI on-chain
   - `tokenURI()` function returns metadata URL

5. **Database (Supabase PostgreSQL)**
   - `nft_metadata` table - Caches NFT data
   - `user_contracts` table - Tracks collections

---

## Upload Flow 1: Single NFT Metadata Upload

**Used by:** NFTMetadataUpload component (updating individual NFT metadata)

### Step-by-Step Process:

```
┌─────────────┐     ┌──────────────┐     ┌─────────────┐     ┌──────────┐
│   Browser   │────▶│   Supabase   │────▶│   Pinata    │────▶│   IPFS   │
│  (Frontend) │     │ Edge Function│     │    API      │     │ Network  │
└─────────────┘     └──────────────┘     └─────────────┘     └──────────┘
```

#### 1. **User Selects File** (`NFTMetadataUpload.tsx`)
```typescript
// File validation
- Max size: 5MB
- Allowed types: images (jpg, png, gif, webp, svg), videos (mp4, webm), 
                 audio (mp3, wav), pdf
- Creates preview URL
```

#### 2. **Image Upload to IPFS** (`ipfs.ts` service)
```typescript
const imageResult = await IPFSService.uploadFile(selectedFile);
// Returns: { hash, url, size }
// URL format: https://ipfs.io/ipfs/[CID]
```

**Behind the scenes:**
- Creates FormData with file + metadata
- Calls `supabase.functions.invoke('upload-to-ipfs')`
- Edge function forwards to Pinata API
- Pinata pins file and returns CID
- Edge function returns standardized result

#### 3. **Create Metadata JSON**
```typescript
const metadata = {
  name: "My NFT #1",
  description: "Description here",
  image: "https://ipfs.io/ipfs/[IMAGE_CID]",  // From step 2
  attributes: [
    { trait_type: "Background", value: "Blue" }
  ],
  external_url: "",
  background_color: ""
};
```

#### 4. **Upload Metadata JSON to IPFS**
```typescript
const metadataResult = await IPFSService.uploadJSON(metadata);
// Converts JSON to Blob
// Uploads as metadata.json
// Returns: { hash, url, size }
// URL format: https://ipfs.io/ipfs/[METADATA_CID]
```

#### 5. **Update Database** (`nft_metadata` table)
```sql
UPDATE nft_metadata
SET 
  name = 'My NFT #1',
  description = 'Description here',
  image_url = 'https://ipfs.io/ipfs/[IMAGE_CID]',
  metadata_uri = 'https://ipfs.io/ipfs/[METADATA_CID]',
  last_synced_at = NOW()
WHERE collection_address = '0x...' AND token_id = 1;
```

**Note:** This flow is currently used for updating existing NFT metadata, not for initial collection setup.

---

## Upload Flow 2: Bulk Metadata Upload for Collections

**Used by:** MetadataFolderUpload component (setting up entire collection)

### Step-by-Step Process:

```
┌──────────┐     ┌──────────┐     ┌─────────┐     ┌──────────┐     ┌────────────┐
│  Images  │────▶│ IPFS CID │────▶│ Create  │────▶│ Upload   │────▶│ Set Base   │
│  Folder  │     │   (Step1)│     │Metadata │     │ Metadata │     │ URI On-Chain
└──────────┘     └──────────┘     │  JSON   │     │(Step 2)  │     └────────────┘
                                   └─────────┘     └──────────┘
```

#### Step 1: Upload Images Folder

**User action:** Select multiple images from a folder
```
my-collection/
  ├── 0.png
  ├── 1.png
  ├── 2.png
  └── 3.png
```

**Upload process:**
```typescript
// Create FormData with all files, preserving folder structure
const formData = new FormData();
for (let i = 0; i < files.length; i++) {
  formData.append("files", files[i], files[i].webkitRelativePath || files[i].name);
}

// Add Pinata metadata
const pinataMetadata = {
  name: "Collection Name images upload",
  keyvalues: {
    uploadedAt: new Date().toISOString(),
    contractAddress: "0x...",
    creatorWallet: "0x...",
    fileCount: "4",
    type: "images"
  }
};

// Invoke edge function
const { data } = await supabase.functions.invoke("upload-folder-to-ipfs", {
  body: formData
});

// Result: IPFS CID for the folder
// Example: QmXYZ123...
```

**IPFS Result:**
```
ipfs://QmXYZ123.../
  ├── 0.png
  ├── 1.png
  ├── 2.png
  └── 3.png
```

#### Step 2: Upload Metadata Folder

**User creates metadata JSON files:**
```json
// 0.json
{
  "name": "Collection NFT #0",
  "description": "First NFT in collection",
  "image": "ipfs://QmXYZ123.../0.png",  // References image CID from Step 1
  "attributes": [
    { "trait_type": "Rarity", "value": "Common" }
  ]
}

// 1.json
{
  "name": "Collection NFT #1",
  "description": "Second NFT in collection",
  "image": "ipfs://QmXYZ123.../1.png",
  "attributes": [
    { "trait_type": "Rarity", "value": "Rare" }
  ]
}
```

**Upload metadata folder:**
```
metadata/
  ├── 0.json
  ├── 1.json
  ├── 2.json
  └── 3.json
```

**Result:**
```
Metadata IPFS CID: QmABC456...

ipfs://QmABC456.../
  ├── 0.json
  ├── 1.json
  ├── 2.json
  └── 3.json
```

#### Step 3: Set Base URI On-Chain

**Smart contract call:**
```typescript
await writeContractAsync({
  address: contractAddress,
  abi: NFT_COLLECTION_ABI,
  functionName: "setBaseURI",
  args: ["ipfs://QmABC456.../"]  // Note the trailing slash
});
```

**What happens on-chain:**
```solidity
// In the NFT contract
string public baseURI;

function setBaseURI(string memory _baseURI) external onlyOwner {
    baseURI = _baseURI;
}

function tokenURI(uint256 tokenId) public view returns (string memory) {
    // Returns: ipfs://QmABC456.../0.json for token 0
    // Returns: ipfs://QmABC456.../1.json for token 1
    return string(abi.encodePacked(baseURI, Strings.toString(tokenId), ".json"));
}
```

#### Step 4: Validation

The system automatically validates the setup by:

1. **Read tokenCounter** from contract to know which tokens exist
2. **Test candidate tokens** (0, 1, and last minted token)
3. **For each token:**
   - Call `tokenURI(tokenId)` on-chain
   - Parse the IPFS URL
   - Try fetching via multiple IPFS gateways:
     - `https://dweb.link/ipfs/[CID]/[tokenId].json`
     - `https://cloudflare-ipfs.com/ipfs/[CID]/[tokenId].json`
     - `https://ipfs.io/ipfs/[CID]/[tokenId].json`
   - Validate JSON structure
4. **Show success/failure** for each tested token

---

## Upload Flow 3: Live Minting

**Used by:** LiveMintInterface component (user mints NFT from collection)

### Process:

#### 1. **User Mints NFT**
```typescript
// Call mint function on contract
await writeContract({
  address: collectionAddress,
  abi: NFT_COLLECTION_ABI,
  functionName: "safeMint",
  args: [amount],  // Number of NFTs to mint
  value: totalPrice  // Mint price in G
});
```

#### 2. **Contract Assigns Token ID**
```solidity
// Inside contract
uint256 public tokenCounter = 0;

function safeMint(uint256 amount) external payable {
    for (uint256 i = 0; i < amount; i++) {
        _safeMint(msg.sender, tokenCounter);
        tokenCounter++;
    }
}
```

#### 3. **Metadata Resolution**
```solidity
// When someone calls tokenURI(5)
function tokenURI(uint256 tokenId) public view returns (string memory) {
    // If baseURI = "ipfs://QmABC456./"
    // Returns: "ipfs://QmABC456./5.json"
    return string(abi.encodePacked(baseURI, Strings.toString(tokenId), ".json"));
}
```

#### 4. **Frontend Fetches Metadata**
```typescript
// NFT marketplace/profile reads tokenURI from contract
const tokenURI = await readContract({
  address: collectionAddress,
  abi: NFT_COLLECTION_ABI,
  functionName: "tokenURI",
  args: [tokenId]
});

// tokenURI = "ipfs://QmABC456./5.json"

// Fetch metadata via IPFS gateway
const response = await fetch(`https://ipfs.io/ipfs/QmABC456./5.json`);
const metadata = await response.json();

// metadata = {
//   "name": "Collection NFT #5",
//   "image": "ipfs://QmXYZ123.../5.png",
//   ...
// }
```

#### 5. **Database Sync**
```typescript
// After successful mint, record in database
const nftRecords = [];
for (let i = 0; i < mintedAmount; i++) {
  const tokenId = startTokenId + i;
  nftRecords.push({
    collection_address: contractAddress.toLowerCase(),
    token_id: tokenId,
    owner_address: userAddress.toLowerCase(),
    name: `${collectionName} #${tokenId}`,
    description: `Minted from ${collectionName} collection`,
    image_url: 'https://via.placeholder.com/400',  // Placeholder
    is_listed: false,
    last_synced_at: new Date().toISOString()
  });
}

await supabase.from('nft_metadata').upsert(nftRecords);
```

---

## Security & Best Practices

### 1. **API Key Protection**
```
❌ BAD: Exposing Pinata keys in frontend
const response = await fetch('https://api.pinata.cloud/...', {
  headers: { 'pinata_api_key': 'YOUR_KEY' }  // EXPOSED!
});

✅ GOOD: Using Supabase Edge Function
- Frontend calls supabase.functions.invoke()
- Edge function has env vars (PINATA_API_KEY, PINATA_SECRET)
- Keys never exposed to client
```

### 2. **File Validation**
```typescript
// Client-side validation (user experience)
- Max file size: 5MB
- File type checking
- Preview generation

// Server-side validation (edge function)
- File size limits enforced
- MIME type verification
- Malicious file detection
```

### 3. **IPFS Gateway Redundancy**
```typescript
// Try multiple gateways for reliability
const gateways = [
  "https://dweb.link/ipfs/",
  "https://cloudflare-ipfs.com/ipfs/",
  "https://ipfs.io/ipfs/"
];

// Fallback logic if one gateway fails
for (const gateway of gateways) {
  try {
    const response = await fetch(`${gateway}${cid}`);
    if (response.ok) return response;
  } catch (err) {
    continue;  // Try next gateway
  }
}
```

### 4. **Database Caching**
```sql
-- nft_metadata table caches blockchain data
-- Reduces RPC calls and IPFS gateway requests
-- Fast queries for marketplace listings
-- Periodic sync to stay up-to-date
```

---

## Common Issues & Solutions

### Issue 1: "Metadata not found"
**Cause:** IPFS propagation delay or gateway issues
**Solution:**
- Wait 30-60 seconds for IPFS propagation
- Try different IPFS gateways
- Verify CID is correct
- Check if file was actually pinned on Pinata dashboard

### Issue 2: "Image not loading"
**Cause:** Wrong image path in metadata JSON
**Solution:**
```json
// ❌ WRONG
"image": "0.png"  // Relative path won't work

// ✅ CORRECT
"image": "ipfs://QmXYZ.../0.png"  // Full IPFS path
```

### Issue 3: "setBaseURI failed"
**Cause:** Not contract owner, or contract paused
**Solution:**
- Verify connected wallet is contract owner
- Check contract ownership: `await contract.owner()`
- Use owner wallet to call setBaseURI

### Issue 4: "tokenURI returns empty"
**Cause:** BaseURI not set or token not minted yet
**Solution:**
- Verify baseURI is set: `await contract.baseURI()`
- Check token exists: `await contract.ownerOf(tokenId)`
- Ensure token was actually minted

---

## Data Flow Summary

```
┌─────────────────────────────────────────────────────────────────┐
│                    IPFS METADATA FLOW                           │
└─────────────────────────────────────────────────────────────────┘

1. UPLOAD IMAGES
   ├─ User selects images → FormData
   ├─ Frontend → Supabase Edge Function
   ├─ Edge Function → Pinata API (with auth)
   ├─ Pinata → IPFS Network (distributed storage)
   └─ Returns: Image CID (QmXYZ...)

2. CREATE METADATA JSON
   ├─ Reference image CID in metadata
   ├─ Add name, description, attributes
   └─ Structure: ERC-721 standard format

3. UPLOAD METADATA
   ├─ User uploads metadata JSON files
   ├─ Same flow as images
   └─ Returns: Metadata CID (QmABC...)

4. SET BASE URI ON-CHAIN
   ├─ Call contract.setBaseURI("ipfs://QmABC.../")
   ├─ Owner-only transaction
   └─ Stored permanently on blockchain

5. TOKEN RESOLUTION
   ├─ contract.tokenURI(tokenId) →
   ├─ Returns: "ipfs://QmABC.../[tokenId].json"
   └─ Automatic concatenation

6. FETCH & DISPLAY
   ├─ Frontend fetches IPFS URL via gateway
   ├─ Parse JSON metadata
   ├─ Display NFT with image + attributes
   └─ Cache in database for performance
```

---

## Key Takeaways

1. **Two-step upload:** Images first, then metadata that references images
2. **Folder structure matters:** Use sequential naming (0.png, 1.png, 0.json, 1.json)
3. **Base URI on-chain:** Set once, works for all tokens automatically
4. **Gateway redundancy:** Always try multiple IPFS gateways for reliability
5. **Database caching:** Improves performance, reduces blockchain calls
6. **Security:** Never expose API keys in frontend, use edge functions
7. **Standards compliance:** Follow ERC-721 metadata standard for compatibility

---

## Related Files

- **Frontend Service:** `src/services/ipfs.ts`
- **Upload Component:** `src/components/profile/MetadataFolderUpload.tsx`
- **Single Upload:** `src/components/nft/NFTMetadataUpload.tsx`
- **Minting:** `src/components/profile/LiveMintInterface.tsx`
- **Edge Function 1:** `supabase/functions/upload-to-ipfs/index.ts`
- **Edge Function 2:** `supabase/functions/upload-folder-to-ipfs/index.ts`
- **Contract Config:** `src/config/contracts.ts`
- **Database Table:** `nft_metadata` in Supabase
