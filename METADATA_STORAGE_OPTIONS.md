# Metadata Storage Options: IPFS vs R2 (Cloudflare) vs Centralized

## TL;DR: You Can Use Any Storage 🎉

**The NFT contract doesn't care where your metadata lives.** It just stores a `baseURI` string on-chain. You can use:
- ✅ IPFS (decentralized)
- ✅ Cloudflare R2 (fast CDN)
- ✅ AWS S3 (centralized)
- ✅ Your own web server
- ✅ Any HTTPS URL

---

## How tokenURI() Works

The NFT contract has a simple concatenation logic:

```solidity
function tokenURI(uint256 tokenId) public view returns (string memory) {
    // Returns: baseURI + tokenId + ".json"
    // Example: "https://my-r2-bucket.dev/" + "5" + ".json"
    //       = "https://my-r2-bucket.dev/5.json"
    return string(abi.encodePacked(base, tokenId.toString(), ".json"));
}
```

**This means you can set baseURI to ANY URL format:**

```javascript
// IPFS
await setBaseURI("ipfs://QmXYZ.../");
// → Token 5 returns: "ipfs://QmXYZ.../5.json"

// Cloudflare R2
await setBaseURI("https://pub-123abc.r2.dev/my-collection/");
// → Token 5 returns: "https://pub-123abc.r2.dev/my-collection/5.json"

// Custom domain
await setBaseURI("https://metadata.mynft.com/collection-1/");
// → Token 5 returns: "https://metadata.mynft.com/collection-1/5.json"

// AWS S3
await setBaseURI("https://my-bucket.s3.amazonaws.com/nfts/");
// → Token 5 returns: "https://my-bucket.s3.amazonaws.com/nfts/5.json"
```

---

## Option 1: IPFS (Current Default)

### Pros ✅
- **Decentralized:** No single point of failure
- **Immutable:** Content-addressed (hash = content)
- **Permanent:** Files persist as long as someone pins them
- **Trustless:** Anyone can verify metadata hasn't changed
- **Standard:** Most NFT marketplaces expect IPFS

### Cons ❌
- **Slower:** Gateway requests can be 2-5 seconds
- **Gateway dependency:** If gateway goes down, images may not load
- **Not updatable:** Can't fix typos without re-uploading and changing baseURI
- **Pinning costs:** Requires Pinata/Web3.Storage subscription for reliable pinning

### Upload Flow (Current Implementation)
```javascript
// 1. Upload images folder
const imagesResult = await supabase.functions.invoke('upload-folder-to-ipfs', {
  body: formDataWithImages
});
// Returns: { cid: "QmXYZ..." }

// 2. Create metadata JSON files referencing IPFS images
const metadata = {
  name: "NFT #0",
  image: "ipfs://QmXYZ.../0.png",  // IPFS reference
  attributes: [...]
};

// 3. Upload metadata folder
const metadataResult = await supabase.functions.invoke('upload-folder-to-ipfs', {
  body: formDataWithMetadata
});
// Returns: { cid: "QmABC..." }

// 4. Set baseURI on contract
await contract.setBaseURI("ipfs://QmABC.../");
```

### When to Use IPFS
- ✅ Building PFP/art collections (10k+ supply)
- ✅ Need immutability guarantees
- ✅ Aiming for long-term preservation (decades)
- ✅ Want true decentralization
- ✅ Listing on major marketplaces (OpenSea, Blur, etc.)

---

## Option 2: Cloudflare R2 (Recommended Alternative)

### Pros ✅
- **Fast:** CDN-backed, <100ms response times globally
- **Cheap:** $0.015/GB/month storage, no egress fees
- **Updatable:** Can fix metadata/images anytime
- **Reliable:** Cloudflare's 99.9% uptime
- **Custom domains:** Use your own branded URLs
- **Public buckets:** Can serve metadata without auth

### Cons ❌
- **Centralized:** Depends on Cloudflare
- **Not immutable:** Owner can change metadata (good or bad depending on use case)
- **Less "Web3":** Some purists prefer decentralized storage

### Setup Flow

#### 1. Create R2 Bucket
```bash
# Via Cloudflare Dashboard
1. Go to R2 → Create bucket
2. Name: "my-nft-metadata"
3. Enable public access
4. Note the public URL: https://pub-123abc.r2.dev
```

#### 2. Upload Metadata Structure
```bash
# Your folder structure
metadata/
  ├── images/
  │   ├── 0.png
  │   ├── 1.png
  │   └── 2.png
  ├── 0.json
  ├── 1.json
  └── 2.json

# Upload to R2 (via Wrangler CLI or Dashboard)
npx wrangler r2 object put my-nft-metadata/0.json --file=0.json
npx wrangler r2 object put my-nft-metadata/images/0.png --file=0.png
# ... repeat for all files

# Or bulk upload
npx wrangler r2 object put my-nft-metadata --file=metadata/ --recursive
```

#### 3. Metadata JSON Format
```json
{
  "name": "Collection NFT #0",
  "description": "Stored on Cloudflare R2",
  "image": "https://pub-123abc.r2.dev/images/0.png",  // Direct HTTPS URL
  "attributes": [
    { "trait_type": "Storage", "value": "Cloudflare R2" },
    { "trait_type": "Rarity", "value": "Common" }
  ]
}
```

#### 4. Set Base URI
```javascript
await contract.setBaseURI("https://pub-123abc.r2.dev/");

// Now tokenURI(0) returns:
// "https://pub-123abc.r2.dev/0.json"
```

#### 5. Test Access
```bash
# Verify metadata is accessible
curl https://pub-123abc.r2.dev/0.json

# Should return your metadata JSON
```

### When to Use R2
- ✅ Need fast loading times (user experience priority)
- ✅ Want ability to update metadata (fix typos, update descriptions)
- ✅ Building dynamic NFTs (gaming, evolving art)
- ✅ Cost-conscious (R2 is very cheap)
- ✅ Already using Cloudflare infrastructure

---

## Option 3: Custom Server / AWS S3 / Other

### Any HTTPS URL Works
```javascript
// Your own Node.js server
await setBaseURI("https://api.myproject.com/nfts/");

// AWS S3 bucket
await setBaseURI("https://my-bucket.s3.us-west-2.amazonaws.com/");

// Google Cloud Storage
await setBaseURI("https://storage.googleapis.com/my-bucket/");

// Vercel/Netlify static hosting
await setBaseURI("https://my-site.vercel.app/metadata/");
```

### Considerations
- **Uptime:** Ensure high availability (NFT marketplaces fetch metadata frequently)
- **CORS:** Enable CORS headers for browser requests
- **HTTPS:** Required (most marketplaces won't load HTTP)
- **Rate limiting:** Be prepared for high traffic spikes

---

## Hybrid Approach: Best of Both Worlds

Many projects use a **hybrid strategy**:

### Strategy 1: R2 Primary + IPFS Backup
```javascript
// 1. Upload to both R2 and IPFS
const r2Url = "https://pub-123abc.r2.dev/";
const ipfsUrl = "ipfs://QmXYZ.../";

// 2. Set R2 as primary for speed
await setBaseURI(r2Url);

// 3. Store IPFS URL in your database as backup
await supabase.from('user_contracts').update({
  base_uri: r2Url,
  ipfs_backup_uri: ipfsUrl  // Backup for permanence
});

// 4. If R2 ever has issues, can call setBaseURI(ipfsUrl)
```

### Strategy 2: IPFS with R2 Gateway
```javascript
// 1. Upload to IPFS (get immutable CID)
const ipfsCID = "QmXYZ...";

// 2. Set up Cloudflare R2 as IPFS gateway
// Custom domain: ipfs.myproject.com

// 3. Set baseURI to your fast gateway
await setBaseURI("https://ipfs.myproject.com/ipfs/QmXYZ.../");

// Benefits:
// - Content is on IPFS (decentralized + immutable)
// - Served via R2 (fast CDN)
// - If your gateway fails, users can access via public gateways
```

---

## Current Lumio Implementation Status

### What's Built
✅ **IPFS Upload via Pinata**
- Edge functions: `upload-to-ipfs`, `upload-folder-to-ipfs`
- Frontend: `MetadataFolderUpload` component
- Two-step flow: images → metadata → setBaseURI

✅ **Flexible tokenURI Resolution**
- Detects `ipfs://` and converts to gateway URL
- **Already supports direct HTTPS URLs** (no conversion needed)
- See: `useAllMarketplaceListingsFast.ts` lines 52-54

```typescript
// Current code (already supports both!)
const metadataUrl = tokenURI.startsWith('ipfs://')
  ? tokenURI.replace('ipfs://', 'https://ipfs.io/ipfs/')
  : tokenURI;  // ← If not IPFS, use URL as-is (R2, S3, etc.)
```

### What's Missing (For R2 Support)
❌ **R2 Upload UI Component**
- Need equivalent to `MetadataFolderUpload` for R2
- Could use Wrangler CLI or R2 API directly
- Alternative: Manual upload via Cloudflare Dashboard

❌ **Edge Function for R2** (optional)
- Could create `upload-to-r2` edge function
- Would need R2 credentials in Supabase env
- Not required if using manual uploads

---

## Migration: IPFS → R2

If you already deployed with IPFS and want to switch:

### Option A: Change baseURI (Simple)
```javascript
// 1. Upload metadata to R2
// 2. Call setBaseURI with new URL
await contract.setBaseURI("https://pub-123abc.r2.dev/");

// ⚠️ Downside: Old IPFS CID is now unused (but not harmful)
```

### Option B: Use Both (Recommended)
```javascript
// Keep IPFS for immutability record
// Add R2 for performance

// Store both in database
await supabase.from('user_contracts').update({
  base_uri: "https://pub-123abc.r2.dev/",  // Active URL
  ipfs_uri: "ipfs://QmXYZ.../",            // Permanent record
  storage_type: "hybrid"
});

// Contract uses R2 for speed
// But you have IPFS as proof of original metadata
```

---

## Decision Matrix

| Use Case | Recommended Storage | Reason |
|----------|-------------------|---------|
| 10k PFP collection | IPFS | Immutability, marketplace compatibility |
| Gaming NFTs (evolving stats) | R2 | Need to update metadata frequently |
| Art collection (<1k supply) | IPFS | Standard for art collectors |
| Dynamic/Interactive NFTs | R2 + IPFS backup | Speed + permanence |
| Utility NFTs (tickets, passes) | R2 | Updates needed, performance critical |
| High-traffic project | R2 | Better load handling via CDN |
| Long-term archival | IPFS | Decentralized preservation |
| Cost-sensitive project | R2 | Much cheaper than IPFS pinning |

---

## Implementation Guide: Adding R2 Support

### Step 1: Create R2 Bucket
```bash
# Via Cloudflare Dashboard
1. R2 → Create bucket → "lumio-nft-metadata"
2. Settings → Public access → Enable
3. Copy public domain: https://pub-xyz.r2.dev
```

### Step 2: Prepare Metadata Files
```javascript
// Script: upload-to-r2.mjs
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { readdir, readFile } from 'fs/promises';

const client = new S3Client({
  region: 'auto',
  endpoint: `https://${process.env.CLOUDFLARE_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  },
});

async function uploadFolder(localPath, bucketName) {
  const files = await readdir(localPath, { recursive: true });
  
  for (const file of files) {
    const content = await readFile(`${localPath}/${file}`);
    await client.send(new PutObjectCommand({
      Bucket: bucketName,
      Key: file,
      Body: content,
      ContentType: getContentType(file),
    }));
    console.log(`✅ Uploaded: ${file}`);
  }
}

function getContentType(filename) {
  if (filename.endsWith('.json')) return 'application/json';
  if (filename.endsWith('.png')) return 'image/png';
  if (filename.endsWith('.jpg')) return 'image/jpeg';
  return 'application/octet-stream';
}

// Usage
await uploadFolder('./metadata', 'lumio-nft-metadata');
```

### Step 3: Update Contract
```javascript
// In your deployment/setup script
await contract.setBaseURI("https://pub-xyz.r2.dev/");
```

### Step 4: Verify
```bash
# Test tokenURI resolution
node -e "
const { createPublicClient, http } = require('viem');
const client = createPublicClient({
  chain: { id: 1625, rpcUrls: { default: { http: ['https://rpc.gravity.xyz'] } } },
  transport: http()
});

(async () => {
  const uri = await client.readContract({
    address: '0xYourContract',
    abi: [{ name: 'tokenURI', type: 'function', inputs: [{ type: 'uint256' }], outputs: [{ type: 'string' }] }],
    functionName: 'tokenURI',
    args: [0n]
  });
  console.log('Token 0 URI:', uri);
  
  // Fetch metadata
  const response = await fetch(uri);
  const metadata = await response.json();
  console.log('Metadata:', metadata);
})();
"
```

---

## Recommendation for Lumio

Given that you're building a general-purpose NFT marketplace, I recommend:

### 1. **Support Both IPFS and R2**
- Let users choose during collection creation
- Add checkbox: "Storage type: [ ] IPFS [ ] Cloudflare R2"

### 2. **Default to R2 for Better UX**
- Faster load times = better marketplace experience
- Easier for non-technical users (no Pinata account needed)
- More cost-effective for creators

### 3. **Provide Migration Tool**
- Allow users to move IPFS → R2 or vice versa
- One-click duplicate to both storages

### 4. **Update UI Components**
```typescript
// New component: MetadataStorageSelector
<MetadataStorageSelector
  onIPFSUpload={handleIPFSUpload}
  onR2Upload={handleR2Upload}
  onCustomURL={handleCustomURL}
/>
```

---

## Summary

**The answer:** No, IPFS is **NOT mandatory**. The contract accepts any URL format.

**Current state:** System already supports non-IPFS URLs in the backend, just needs UI for R2 uploads.

**Next steps:**
1. Add R2 upload component (alternative to IPFS component)
2. Let users input custom baseURI manually
3. Document both flows clearly in UI

**Bottom line:** Users storing JSON on Cloudflare R2 can absolutely use Lumio - they just need to call `setBaseURI("https://their-r2-url.dev/")` on their contract!
