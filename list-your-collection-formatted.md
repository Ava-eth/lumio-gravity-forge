# List Your Collection - Formatted Content for About Us

## Section Title
**List Your Collection on Lumio Marketplace**

## Introduction Block (Text)
Lumio Marketplace is a curated NFT marketplace on Gravity Chain (chainId: 1625) that showcases verified collections only. This guide explains the requirements and process for listing your NFT collection on our platform.

## Requirements Overview (Container - Info)
**Quick Requirements:**
• NFT contract deployed on Gravity Chain (chainId: 1625)
• Contract must be ERC721 or ERC1155 standard
• Tokens must implement tokenURI() function
• Metadata hosted on IPFS or HTTPS
• Metadata follows OpenSea standard format
• Verifiable project information
• Contract verified on Gravity Explorer (recommended)

## 1. Contract Requirements (Text with HTML)
<h3>1. Contract Requirements</h3>

<p><strong>Supported Standards:</strong></p>
<ul>
  <li><strong>ERC721</strong> (Non-Fungible Tokens)</li>
  <li><strong>ERC1155</strong> (Multi-Token Standard)</li>
</ul>

<p><strong>Your contract must:</strong></p>
<ul>
  <li>✅ Be deployed on <strong>Gravity Chain</strong> (chainId: 1625)</li>
  <li>✅ Emit standard <strong>Transfer</strong> events</li>
  <li>✅ Implement tokenURI() or uri() function</li>
  <li>✅ Be publicly accessible</li>
</ul>

<p><strong>Contract Verification (Recommended):</strong></p>
<p>Verify your contract on <a href="https://explorer.gravity.xyz" target="_blank">Gravity Explorer</a> to increase trust and display a verified badge.</p>

## 2. Metadata Standards (Text with HTML)
<h3>2. Metadata Standards</h3>

<p><strong>Required Fields:</strong></p>
<ul>
  <li><strong>name</strong> (string) - Token display name</li>
  <li><strong>description</strong> (string) - Token description (supports Markdown)</li>
  <li><strong>image</strong> (string URI) - IPFS or HTTPS URL to image</li>
</ul>

<p><strong>Recommended Fields:</strong></p>
<ul>
  <li><strong>attributes</strong> (array) - Traits for filtering and display</li>
</ul>

<p><strong>Optional Fields:</strong></p>
<ul>
  <li><strong>external_url</strong> - Link to project website</li>
  <li><strong>animation_url</strong> - IPFS or HTTPS URL to animation</li>
  <li><strong>rarity_score</strong> - Numeric rarity score</li>
  <li><strong>rarity_rank</strong> - Rank out of total supply</li>
</ul>

<p><strong>Image Hosting:</strong></p>
<p>IPFS (Recommended) - Decentralized, permanent, content-addressed<br>
HTTPS (Acceptable) - Must support CORS, stable hosting</p>

## 3. Submission Process (Text with HTML)
<h3>3. Submission Process</h3>

<p><strong>Step 1: Prepare Information</strong></p>
<ul>
  <li>Contract address (0x...)</li>
  <li>Token standard (ERC721 or ERC1155)</li>
  <li>Total supply</li>
  <li>Project description (100-500 words)</li>
  <li>Project website and social media</li>
  <li>Collection banner (1500×500px) and profile image (400×400px)</li>
</ul>

<p><strong>Step 2: Submit Contract Address</strong></p>
<p>Contact us via:</p>
<ul>
  <li><strong>Email:</strong> team@lumio.markets</li>
  <li><strong>Discord:</strong> <a href="https://discord.gg/lumio" target="_blank">Lumio Official Discord</a></li>
</ul>

<p>Include: Collection name, contract address, token standard, total supply, deployment date, project website, social media, and a brief description.</p>

<p><strong>Step 3: Indexer Addition & Verification Review</strong></p>
<p><strong>Phase 1 - Indexer Addition (if not already indexed):</strong></p>
<ul>
  <li>We add your contract to the indexer</li>
  <li>Historical Transfer events are scanned</li>
  <li>Metadata fetched and cached permanently</li>
  <li>Process takes 1-24 hours depending on size</li>
</ul>

<p><strong>Phase 2 - Verification Review (1-3 business days):</strong></p>
<p>Our team reviews:</p>
<ul>
  <li>✅ <strong>Technical:</strong> Contract standards, metadata accessibility, proper formatting</li>
  <li>✅ <strong>Project:</strong> Legitimate project, no scam indicators, active community</li>
  <li>✅ <strong>Quality:</strong> Artwork quality, complete metadata, no copyright violations</li>
</ul>

<p><strong>Step 4: Verification & On-Chain Approval</strong></p>
<ol>
  <li>Submit verification request (reply to approval email)</li>
  <li>Admin sends on-chain transaction: setCollectionVerified(yourAddress, true)</li>
  <li>Gas fees paid by Lumio admin</li>
  <li>Confirmation time: 2-5 minutes on Gravity Chain</li>
  <li>Collection goes live immediately after verification</li>
</ol>

## 4. Verification Criteria (Text with HTML)
<h3>4. Verification Criteria</h3>

<p><strong>✅ Approved Collections:</strong></p>
<p><strong>Technical Requirements:</strong></p>
<ul>
  <li>✅ Implements tokenURI() or uri()</li>
  <li>✅ At least 1 NFT minted (supply > 0)</li>
  <li>✅ Accessible metadata with valid JSON</li>
  <li>✅ Standard Transfer events</li>
  <li>✅ Required fields: name, description, image</li>
</ul>

<p><strong>Project Quality:</strong></p>
<ul>
  <li>✅ Active community (Discord/Twitter)</li>
  <li>✅ Clear utility and purpose</li>
  <li>✅ Professional quality artwork</li>
  <li>✅ Transparent team or verifiable history</li>
  <li>✅ Original content</li>
</ul>

<p><strong>❌ Rejected Collections:</strong></p>
<ul>
  <li>❌ Scams/rugpulls</li>
  <li>❌ Copyright violations or stolen artwork</li>
  <li>❌ Low quality or incomplete metadata</li>
  <li>❌ Spam/test collections</li>
  <li>❌ Impersonation of other brands</li>
  <li>❌ Galxe OATs (campaign badges)</li>
</ul>

## 5. Indexing Process (Text with HTML)
<h3>5. How the External Indexer Works</h3>

<p>Lumio uses an external indexer API to track NFT data. Once added:</p>

<ol>
  <li><strong>Scans Transfer Events</strong> - Tracks ownership from deployment to present</li>
  <li><strong>Fetches Metadata</strong> - Downloads and caches metadata permanently from IPFS/HTTPS</li>
  <li><strong>Caches Data</strong> - Stores in Cloudflare R2 for fast loading</li>
  <li><strong>Updates Ownership</strong> - Scans every 2 minutes for new transfers</li>
</ol>

<p><strong>Performance Expectations:</strong></p>
<ul>
  <li>Small collections (&lt;1000 NFTs): 5-30 minutes</li>
  <li>Medium collections (1K-10K): 30 mins - 2 hours</li>
  <li>Large collections (&gt;10K): 2-6 hours</li>
  <li>Ownership updates: Every 2 minutes, detected within 2-4 minutes</li>
</ul>

<p><strong>Metadata Refresh:</strong><br>
Metadata is cached permanently. To update, email team@lumio.markets with "Metadata Update Request - [Collection Address]"</p>

## 6. Special Features (Text with HTML)
<h3>6. Special Features</h3>

<p><strong>Rarity Rankings:</strong><br>
Include rarity_score and/or rarity_rank in your metadata to display rankings on NFT pages.</p>

<p><strong>Floor Price & Volume:</strong></p>
<ul>
  <li><strong>Floor Price ✅ Live:</strong> Calculated from active Lumio listings in real-time</li>
  <li><strong>Trading Volume ✅ Tracked:</strong> Only sales through Lumio Marketplace count</li>
</ul>

<p><strong>Note:</strong> External trades on other platforms are not counted in Lumio statistics.</p>

<p><strong>Collection Stats:</strong><br>
Automatically calculated: Total supply, unique holders, distribution</p>

## 7. Common Issues (Text with HTML)
<h3>7. Troubleshooting Common Issues</h3>

<p><strong>"No metadata found"</strong><br>
<em>Solution:</em> Ensure tokenURI() is implemented and returns a valid, publicly accessible URI.</p>

<p><strong>"Images not loading"</strong><br>
<em>Solution:</em> For HTTPS, enable CORS headers. For IPFS, use reliable gateways.</p>

<p><strong>"Attributes not displaying"</strong><br>
<em>Solution:</em> Attributes must be an array of objects: [{"trait_type": "Color", "value": "Blue"}]</p>

<p><strong>"Ownership not updating"</strong><br>
<em>Solution:</em> Wait 2-4 minutes after transfer. Check if Transfer event was emitted correctly.</p>

<p><strong>"Rarity not showing"</strong><br>
<em>Solution:</em> Add rarity_score or rarity_rank to metadata root, or in nested format, or as attributes.</p>

## Contact & Support (Container - Success)
**Ready to list your collection?**

📧 Email us at **team@lumio.markets** with your contract address!

💬 Join our Discord: [Lumio Community](https://discord.gg/lumio)

**Response Time:** 24-48 hours (business days)

---

This formatted content is ready to be added to your About Us page via the admin editor. Each section is clearly structured with proper headings, lists, and emphasis for easy reading.
