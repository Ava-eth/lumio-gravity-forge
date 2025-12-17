/**
 * Add NFT Collection Listing Guide to About Page
 * 
 * This script adds the collection listing documentation as a new section
 * in the about_us_content table.
 */

const supabaseUrl = 'https://qgpfqigfgnlexepgkncd.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E';

console.log('📝 Adding NFT Collection Listing Guide to About page...\n');

// Content blocks for the listing guide
const listingGuideContent = {
  blocks: [
    {
      id: 'intro',
      type: 'text',
      order: 1,
      content: {
        title: 'NFT Collection Listing Guide',
        title_size: 'text-4xl',
        text: '<p>Lumio Marketplace is a curated NFT marketplace on Gravity Chain (chainId: 1625) that showcases <strong>verified collections only</strong>. This guide explains the requirements and process for listing your NFT collection on our platform.</p>',
        text_align: 'left'
      }
    },
    {
      id: 'requirements',
      type: 'container',
      order: 2,
      content: {
        type: 'info',
        content: '✅ Quick Requirements: NFT contract on Gravity Chain (chainId: 1625) • ERC721/ERC1155 standard • OpenSea metadata format • IPFS or HTTPS hosting • Verified on Gravity Explorer (recommended)'
      }
    },
    {
      id: 'contract-reqs',
      type: 'text',
      order: 3,
      content: {
        title: '1. Contract Requirements',
        title_size: 'text-3xl',
        text: `
          <h4 class="text-xl font-semibold mt-4 mb-2">Supported Token Standards</h4>
          <ul>
            <li><strong>ERC721</strong>: Must implement <code>tokenURI()</code>, <code>ownerOf()</code>, <code>balanceOf()</code></li>
            <li><strong>ERC1155</strong>: Must implement <code>uri()</code>, <code>balanceOf()</code></li>
          </ul>
          
          <h4 class="text-xl font-semibold mt-6 mb-2">Deployment Requirements</h4>
          <ul>
            <li>Deployed on <strong>Gravity Chain</strong> (chainId: 1625, RPC: https://rpc.gravity.xyz)</li>
            <li>Emit standard <strong>Transfer</strong> events (ERC721) or <strong>TransferSingle/TransferBatch</strong> (ERC1155)</li>
            <li>Implement <code>tokenURI()</code> or <code>uri()</code> that returns valid metadata URI</li>
            <li>Publicly accessible (no paywalls or authentication)</li>
          </ul>
          
          <h4 class="text-xl font-semibold mt-6 mb-2">Contract Verification (Recommended)</h4>
          <p>Verify your contract on <a href="https://explorer.gravity.xyz" target="_blank">Gravity Explorer</a> for:</p>
          <ul>
            <li>Increased user trust</li>
            <li>Easier debugging</li>
            <li>Display verified badge on marketplace</li>
            <li>Transparent contract functionality</li>
          </ul>
        `,
        text_align: 'left'
      }
    },
    {
      id: 'metadata-standards',
      type: 'text',
      order: 4,
      content: {
        title: '2. Metadata Standards',
        title_size: 'text-3xl',
        text: `
          <h4 class="text-xl font-semibold mt-4 mb-2">Required Metadata Format (OpenSea Standard)</h4>
          <p><strong>Minimum Required Fields:</strong></p>
          <ul>
            <li><code>name</code> - Token display name (string, required)</li>
            <li><code>description</code> - Token description (string, required)</li>
            <li><code>image</code> - IPFS or HTTPS URL to image (required)</li>
            <li><code>attributes</code> - Array of traits (recommended)</li>
          </ul>
          
          <h4 class="text-xl font-semibold mt-6 mb-2">Optional Fields</h4>
          <ul>
            <li><code>external_url</code> - Link to project website</li>
            <li><code>animation_url</code> - IPFS/HTTPS URL to animation (MP4/WEBM/GLB)</li>
            <li><code>rarity_score</code> - Numeric rarity score</li>
            <li><code>rarity_rank</code> - Rank out of total supply (e.g., #42/10000)</li>
          </ul>
          
          <h4 class="text-xl font-semibold mt-6 mb-2">Image Hosting</h4>
          <p><strong>IPFS (Recommended):</strong></p>
          <ul>
            <li>✅ Decentralized and permanent</li>
            <li>✅ Content-addressed (immutable)</li>
            <li>✅ No hosting costs</li>
            <li>Format: <code>ipfs://QmXxxx.../image.png</code></li>
          </ul>
          
          <p class="mt-4"><strong>HTTPS (Acceptable):</strong></p>
          <ul>
            <li>✅ Must support CORS</li>
            <li>✅ Images should be &lt; 10 MB</li>
            <li>✅ Stable hosting (no downtime)</li>
            <li>❌ NOT supported: data: URIs, authentication-required URLs, localhost</li>
          </ul>
        `,
        text_align: 'left'
      }
    },
    {
      id: 'submission-process',
      type: 'text',
      order: 5,
      content: {
        title: '3. Submission Process',
        title_size: 'text-3xl',
        text: `
          <h4 class="text-xl font-semibold mt-4 mb-2">Step 1: Prepare Collection Information</h4>
          <p>Gather the following:</p>
          <ul>
            <li><strong>Contract Details:</strong> Address, token standard, total supply, deployment tx hash</li>
            <li><strong>Project Details:</strong> Name, symbol, description, website, social media links</li>
            <li><strong>Visual Assets:</strong> Banner (1500×500px), profile image (400×400px), sample NFTs</li>
          </ul>
          
          <h4 class="text-xl font-semibold mt-6 mb-2">Step 2: Submit Contract Address</h4>
          <p><strong>Important:</strong> This is for collections <strong>not yet indexed</strong> by our external indexer API.</p>
          <p class="mt-2"><strong>Contact us via:</strong></p>
          <ul>
            <li>📧 Email: <a href="mailto:team@lumio.markets">team@lumio.markets</a></li>
            <li>💬 Discord: <a href="https://discord.gg/lumio" target="_blank">https://discord.gg/lumio</a></li>
          </ul>
          
          <p class="mt-4"><strong>Email Subject:</strong> "NFT Collection Submission - [Your Collection Name]"</p>
          
          <p class="mt-4"><strong>Include:</strong></p>
          <ul>
            <li>Collection Name</li>
            <li>Contract Address (0x...)</li>
            <li>Token Standard (ERC721 / ERC1155)</li>
            <li>Total Supply</li>
            <li>Deployment Date</li>
            <li>Project Website & Social Media</li>
            <li>Short Description (2-3 sentences)</li>
            <li>Why should Lumio list your collection?</li>
          </ul>
          
          <h4 class="text-xl font-semibold mt-6 mb-2">Step 3: Indexer Addition & Verification Review</h4>
          <p><strong>Phase 1: Indexer Addition</strong> (if not already indexed)</p>
          <ul>
            <li>We add your contract to the indexer (1-24 hours depending on size)</li>
            <li>Indexer scans all historical Transfer events</li>
            <li>Metadata fetched and cached permanently</li>
          </ul>
          
          <p class="mt-4"><strong>Phase 2: Verification Review</strong> (1-3 business days)</p>
          <p>Our team reviews:</p>
          <ul>
            <li>✅ <strong>Technical:</strong> Contract standards, metadata accessibility, images load, attributes formatted, at least 1 NFT minted</li>
            <li>✅ <strong>Project:</strong> Legitimate community, no scam indicators, clear purpose, verifiable team</li>
            <li>✅ <strong>Quality:</strong> Artwork quality, complete metadata, no copyright violations, professional presentation</li>
          </ul>
          
          <h4 class="text-xl font-semibold mt-6 mb-2">Step 4: Verification Request & On-Chain Approval</h4>
          <ol>
            <li><strong>Submit Verification Request:</strong> Reply to our approval email (UI coming soon)</li>
            <li><strong>Admin Approval:</strong> Lumio admin sends on-chain transaction: <code>setCollectionVerified(yourAddress, true)</code> (gas fees paid by Lumio, 2-5 minutes confirmation)</li>
            <li><strong>Status Tracking:</strong> Email notification when approved (self-service UI coming soon)</li>
            <li><strong>Launch:</strong> Collection goes live immediately, NFTs can be listed on Open Marketplace</li>
          </ol>
        `,
        text_align: 'left'
      }
    },
    {
      id: 'verification-criteria',
      type: 'text',
      order: 6,
      content: {
        title: '4. Verification Criteria',
        title_size: 'text-3xl',
        text: `
          <h4 class="text-xl font-semibold mt-4 mb-2">✅ Approved Collections</h4>
          <p><strong>Technical Requirements:</strong></p>
          <ul>
            <li>Must implement <code>tokenURI()</code> (ERC721) or <code>uri()</code> (ERC1155)</li>
            <li>At least 1 NFT minted (total supply &gt; 0)</li>
            <li>Metadata URLs publicly accessible (test fetch succeeds)</li>
            <li>Standard Transfer events emitted</li>
            <li>Valid JSON with required fields (name, description, image)</li>
          </ul>
          
          <p class="mt-4"><strong>Project Quality:</strong></p>
          <ul>
            <li>Active community (Discord/Twitter)</li>
            <li>Clear utility (art, gaming, membership, etc.)</li>
            <li>Professional quality artwork and metadata</li>
            <li>Transparent team or verifiable history</li>
            <li>Gravity Chain native (built for Gravity ecosystem)</li>
            <li>Original content (not copied from other chains)</li>
          </ul>
          
          <h4 class="text-xl font-semibold mt-6 mb-2">❌ Rejected Collections</h4>
          <ul>
            <li>Scams/rugs with honeypot contracts or rugpull indicators</li>
            <li>Copyright violations or stolen artwork</li>
            <li>Low quality artwork, incomplete metadata, broken images</li>
            <li>Spam/meme collections with no real purpose</li>
            <li>Impersonation of other brands</li>
            <li>Test/personal non-production NFTs</li>
            <li>Galxe OATs (campaign badges)</li>
          </ul>
        `,
        text_align: 'left'
      }
    },
    {
      id: 'indexing-process',
      type: 'text',
      order: 7,
      content: {
        title: '5. Indexing Process',
        title_size: 'text-3xl',
        text: `
          <p><strong>Important:</strong> Lumio uses an <strong>external indexer API</strong> to track NFT data. This is a separate service that Lumio reads from.</p>
          
          <h4 class="text-xl font-semibold mt-4 mb-2">How the External Indexer Works</h4>
          <ol>
            <li><strong>Scans Transfer Events:</strong> Queries Gravity blockchain for all Transfer events, tracks ownership from deployment to present</li>
            <li><strong>Fetches Metadata:</strong> Calls <code>tokenURI()</code> for each token, downloads metadata from IPFS/HTTPS, extracts all fields including rarity. <strong>Metadata is cached permanently</strong> after first fetch.</li>
            <li><strong>Caches Data:</strong> Stores NFT data in Cloudflare R2 storage, indexed by collection and token ID, images cached via CDN</li>
            <li><strong>Updates Ownership:</strong> Indexer updates every <strong>2 minutes</strong>, new transfers detected within 2-4 minutes</li>
          </ol>
          
          <h4 class="text-xl font-semibold mt-6 mb-2">Performance Expectations</h4>
          <p><strong>Initial Indexing (by external indexer):</strong></p>
          <ul>
            <li>Small collections (&lt;1000 NFTs): 5-30 minutes</li>
            <li>Medium collections (1K-10K NFTs): 30 minutes - 2 hours</li>
            <li>Large collections (&gt;10K NFTs): 2-6 hours</li>
          </ul>
          
          <p class="mt-4"><strong>Ownership Updates:</strong></p>
          <ul>
            <li>Indexer scans for new transfers: Every 2 minutes</li>
            <li>New transfers detected: Within 2-4 minutes</li>
            <li>Ownership reflected in marketplace: Immediate (reads from indexer API)</li>
          </ul>
          
          <h4 class="text-xl font-semibold mt-6 mb-2">Metadata Caching</h4>
          <p>Metadata cached <strong>permanently</strong> after first fetch. To trigger refresh, email <a href="mailto:team@lumio.markets">team@lumio.markets</a> with "Metadata Update Request - [Collection Address]" including what changed and date of update.</p>
        `,
        text_align: 'left'
      }
    },
    {
      id: 'special-features',
      type: 'text',
      order: 8,
      content: {
        title: '6. Special Features',
        title_size: 'text-3xl',
        text: `
          <h4 class="text-xl font-semibold mt-4 mb-2">Rarity Rankings</h4>
          <p>Include <code>rarity_score</code> and/or <code>rarity_rank</code> in metadata. Displays as "Rarity: #42 / 10,000" with sorting support.</p>
          
          <h4 class="text-xl font-semibold mt-6 mb-2">Floor Price & Volume</h4>
          <p><strong>Floor Price ✅ Live:</strong></p>
          <ul>
            <li>Calculated by <strong>Lumio Marketplace</strong> (not the external indexer)</li>
            <li>Based on <strong>active listings on Lumio only</strong></li>
            <li>Shows lowest-priced NFT currently listed</li>
            <li>Updated in real-time as listings change</li>
          </ul>
          
          <p class="mt-4"><strong>Trading Volume & Sales ✅ Tracked:</strong></p>
          <ul>
            <li>Lumio tracks all trades that occur <strong>on Lumio Marketplace only</strong></li>
            <li>External trades (other marketplaces) are <strong>not counted</strong></li>
            <li>Sales history stored in Lumio database</li>
            <li>Volume stats: 24h, 7d, all-time (coming to UI soon)</li>
          </ul>
          
          <p class="mt-4"><em><strong>Important:</strong> Only sales through Lumio Marketplace contracts count in statistics. Sales on other platforms won't appear in Lumio's volume/sales data.</em></p>
        `,
        text_align: 'left'
      }
    },
    {
      id: 'contact',
      type: 'text',
      order: 9,
      content: {
        title: '7. Contact & Support',
        title_size: 'text-3xl',
        text: `
          <h4 class="text-xl font-semibold mt-4 mb-2">General Inquiries & Collection Submission</h4>
          <ul>
            <li>📧 Email: <a href="mailto:team@lumio.markets">team@lumio.markets</a></li>
            <li>💬 Discord: <a href="https://discord.gg/lumio" target="_blank">Lumio Official Discord</a></li>
            <li>⏱️ Response Time: 24-48 hours (business days)</li>
          </ul>
          
          <h4 class="text-xl font-semibold mt-6 mb-2">Technical Issues</h4>
          <ul>
            <li>📧 Email: <a href="mailto:team@lumio.markets">team@lumio.markets</a></li>
            <li>💬 Discord: <a href="https://discord.gg/lumio" target="_blank">Lumio Official Discord</a> - #support channel</li>
          </ul>
          
          <h4 class="text-xl font-semibold mt-6 mb-2">Social Media</h4>
          <ul>
            <li>💬 Discord: <a href="https://discord.gg/lumio" target="_blank">Lumio Community</a></li>
            <li>🌐 Website: <a href="https://lumio.markets" target="_blank">https://lumio.markets</a></li>
          </ul>
        `,
        text_align: 'left'
      }
    },
    {
      id: 'faq',
      type: 'text',
      order: 10,
      content: {
        title: '8. FAQ',
        title_size: 'text-3xl',
        text: `
          <h4 class="text-lg font-semibold mt-4">Q: How long does approval take?</h4>
          <p>A: Typically 1-3 business days for review. If your collection isn't indexed yet, add 1-24 hours for indexer to scan it. On-chain verification by admin takes 2-5 minutes after approval.</p>
          
          <h4 class="text-lg font-semibold mt-4">Q: Can I update metadata after listing?</h4>
          <p>A: Yes, but metadata is cached permanently by the indexer. Email team@lumio.markets with "Metadata Update Request" to refresh the cache.</p>
          
          <h4 class="text-lg font-semibold mt-4">Q: Do you charge listing fees?</h4>
          <p>A: No, verification and listing are completely free. Admin pays gas fees for on-chain verification.</p>
          
          <h4 class="text-lg font-semibold mt-4">Q: Can I list on multiple marketplaces?</h4>
          <p>A: Yes! Your NFTs can be listed on multiple marketplaces simultaneously. However, sales on other platforms won't count toward Lumio's volume statistics.</p>
          
          <h4 class="text-lg font-semibold mt-4">Q: How often does ownership update?</h4>
          <p>A: The external indexer updates ownership every 2 minutes. New transfers are detected within 2-4 minutes and immediately reflected in Lumio marketplace.</p>
          
          <h4 class="text-lg font-semibold mt-4">Q: How do I check my verification status?</h4>
          <p>A: Currently via email (team@lumio.markets) or Discord. A self-service UI for status tracking is coming soon. Once verified on-chain, status is permanent.</p>
        `,
        text_align: 'left'
      }
    },
    {
      id: 'cta',
      type: 'container',
      order: 11,
      content: {
        type: 'success',
        content: '📧 Ready to list your collection? Email us at team@lumio.markets with your contract address!'
      }
    }
  ]
};

// Insert or update the section
async function addSection() {
  try {
    // Check if section already exists
    const checkResponse = await fetch(
      `${supabaseUrl}/rest/v1/about_us_content?section_id=eq.collection-listing`,
      {
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
        }
      }
    );

    const existing = await checkResponse.json();

    if (existing && existing.length > 0) {
      console.log('⚠️  Collection Listing section already exists, updating...');
      
      // Update existing
      const updateResponse = await fetch(
        `${supabaseUrl}/rest/v1/about_us_content?section_id=eq.collection-listing`,
        {
          method: 'PATCH',
          headers: {
            'apikey': supabaseKey,
            'Authorization': `Bearer ${supabaseKey}`,
            'Content-Type': 'application/json',
            'Prefer': 'return=representation'
          },
          body: JSON.stringify({
            content: listingGuideContent,
            is_active: true,
            updated_at: new Date().toISOString()
          })
        }
      );

      if (!updateResponse.ok) {
        const error = await updateResponse.text();
        throw new Error(`Update failed: ${error}`);
      }

      console.log('✅ Collection Listing section updated successfully!');
    } else {
      console.log('📝 Creating new Collection Listing section...');
      
      // Get highest section_order
      const orderResponse = await fetch(
        `${supabaseUrl}/rest/v1/about_us_content?select=section_order&order=section_order.desc&limit=1`,
        {
          headers: {
            'apikey': supabaseKey,
            'Authorization': `Bearer ${supabaseKey}`,
          }
        }
      );

      const orderData = await orderResponse.json();
      const nextOrder = orderData && orderData.length > 0 ? orderData[0].section_order + 1 : 10;

      // Insert new
      const insertResponse = await fetch(
        `${supabaseUrl}/rest/v1/about_us_content`,
        {
          method: 'POST',
          headers: {
            'apikey': supabaseKey,
            'Authorization': `Bearer ${supabaseKey}`,
            'Content-Type': 'application/json',
            'Prefer': 'return=representation'
          },
          body: JSON.stringify({
            section_id: 'collection-listing',
            section_label: 'List Your Collection',
            content: listingGuideContent,
            section_order: nextOrder,
            is_active: true
          })
        }
      );

      if (!insertResponse.ok) {
        const error = await insertResponse.text();
        throw new Error(`Insert failed: ${error}`);
      }

      console.log('✅ Collection Listing section created successfully!');
    }

    console.log('\n🎉 Done! The "List Your Collection" section is now available on /about page');
    console.log('🔗 Visit https://lumio.markets/about to see it live');
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

addSection();
