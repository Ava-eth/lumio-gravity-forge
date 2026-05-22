/**
 * Enhanced AI Agent Engine with Real-Time Marketplace Integration
 * 
 * Features:
 * - Live market data (floor prices, volumes, trending)
 * - User portfolio analysis
 * - Collection statistics
 * - Smart recommendations
 * - Metadata generation & IPFS upload
 * - Complex marketplace operations made simple
 */

import type { AIAction } from '@/hooks/useAIActions';
import { supabase } from '@/integrations/supabase/client';

interface AgentResponse {
  reply: string;
  actions?: Partial<AIAction>[];
  images?: { id: number; svg: string }[];
  metadata?: Record<string, unknown>[];
  workflowHint?: string;
}

interface MarketData {
  totalCollections: number;
  totalListings: number;
  totalVolume: string;
  trendingCollections: Array<{
    address: string;
    name: string;
    floorPrice: string;
    volume24h: string;
    change24h: number;
  }>;
  recentSales: Array<{
    collection: string;
    tokenId: string;
    price: string;
    buyer: string;
    seller: string;
  }>;
}

interface UserPortfolio {
  nfts: Array<{
    collection: string;
    tokenId: string;
    name: string;
    image: string;
    floorPrice?: string;
  }>;
  totalValue: string;
  collections: string[];
}

/* ═══════════ Market Data Fetchers ═══════════ */

async function fetchMarketData(): Promise<MarketData> {
  try {
    // Fetch collection stats
    const { data: collections } = await supabase
      .from('live_contracts')
      .select('contract_address, contract_name, total_minted, is_verified')
      .eq('is_verified', true)
      .limit(100);

    // Fetch active listings from both marketplaces
    const { data: lumioListings } = await supabase
      .from('marketplace_items')
      .select('collection, token_id, price, seller_id')
      .eq('active', true)
      .limit(100);

    const { data: externalListings } = await supabase
      .from('external_marketplace_items')
      .select('collection, token_id, price')
      .eq('active', true)
      .limit(100);

    // Fetch recent sales from activities
    const { data: recentSales } = await supabase
      .from('activities')
      .select('collection_address, token_id, price, from_address, to_address, created_at')
      .eq('activity_type', 'sale')
      .order('created_at', { ascending: false })
      .limit(10);

    // Calculate trending collections (by 24h volume)
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { data: volumeData } = await supabase
      .from('activities')
      .select('collection_address, price')
      .eq('activity_type', 'sale')
      .gte('created_at', oneDayAgo);

    // Aggregate volume by collection
    const volumeByCollection = new Map<string, number>();
    volumeData?.forEach(sale => {
      const current = volumeByCollection.get(sale.collection_address) || 0;
      volumeByCollection.set(sale.collection_address, current + parseFloat(sale.price || '0'));
    });

    // Get floor prices from cache
    const { data: floorPrices } = await supabase
      .from('floor_price_cache')
      .select('collection_address, floor_price, price_change_24h')
      .order('floor_price', { ascending: true })
      .limit(20);

    // Build trending collections
    const trending = Array.from(volumeByCollection.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([address, volume]) => {
        const collection = collections?.find(c => c.contract_address.toLowerCase() === address.toLowerCase());
        const floor = floorPrices?.find(f => f.collection_address.toLowerCase() === address.toLowerCase());
        return {
          address,
          name: collection?.contract_name || 'Unknown',
          floorPrice: floor?.floor_price || '0',
          volume24h: volume.toFixed(2),
          change24h: floor?.price_change_24h || 0,
        };
      });

    return {
      totalCollections: collections?.length || 0,
      totalListings: (lumioListings?.length || 0) + (externalListings?.length || 0),
      totalVolume: Array.from(volumeByCollection.values()).reduce((a, b) => a + b, 0).toFixed(2),
      trendingCollections: trending,
      recentSales: recentSales?.map(s => ({
        collection: s.collection_address,
        tokenId: s.token_id,
        price: s.price || '0',
        buyer: s.to_address,
        seller: s.from_address,
      })) || [],
    };
  } catch (error) {
    console.error('Failed to fetch market data:', error);
    return {
      totalCollections: 0,
      totalListings: 0,
      totalVolume: '0',
      trendingCollections: [],
      recentSales: [],
    };
  }
}

async function fetchUserPortfolio(walletAddress: string): Promise<UserPortfolio> {
  try {
    // Fetch user's NFTs from database
    const { data: nfts } = await supabase
      .from('nfts')
      .select(`
        id,
        collection_address,
        token_id,
        name,
        image_url,
        live_contracts!inner(contract_name)
      `)
      .eq('owner_address', walletAddress.toLowerCase())
      .limit(100);

    // Get floor prices for owned collections
    const collectionAddresses = [...new Set(nfts?.map(n => n.collection_address) || [])];
    const { data: floorPrices } = await supabase
      .from('floor_price_cache')
      .select('collection_address, floor_price')
      .in('collection_address', collectionAddresses);

    const nftsWithFloor = nfts?.map(nft => {
      const floor = floorPrices?.find(f => 
        f.collection_address.toLowerCase() === nft.collection_address.toLowerCase()
      );
      return {
        collection: nft.collection_address,
        tokenId: nft.token_id,
        name: nft.name || `#${nft.token_id}`,
        image: nft.image_url || '',
        floorPrice: floor?.floor_price,
      };
    }) || [];

    // Calculate total portfolio value
    const totalValue = nftsWithFloor.reduce((sum, nft) => {
      return sum + parseFloat(nft.floorPrice || '0');
    }, 0);

    return {
      nfts: nftsWithFloor,
      totalValue: totalValue.toFixed(2),
      collections: collectionAddresses,
    };
  } catch (error) {
    console.error('Failed to fetch user portfolio:', error);
    return {
      nfts: [],
      totalValue: '0',
      collections: [],
    };
  }
}

async function searchCollections(query: string): Promise<any[]> {
  try {
    const { data } = await supabase
      .from('live_contracts')
      .select('contract_address, contract_name, contract_symbol, total_minted, max_supply, is_verified')
      .or(`contract_name.ilike.%${query}%,contract_symbol.ilike.%${query}%`)
      .limit(10);

    return data || [];
  } catch (error) {
    console.error('Failed to search collections:', error);
    return [];
  }
}

async function getCollectionStats(collectionAddress: string): Promise<any> {
  try {
    // Get collection info
    const { data: collection } = await supabase
      .from('live_contracts')
      .select('*')
      .eq('contract_address', collectionAddress.toLowerCase())
      .single();

    // Get floor price
    const { data: floor } = await supabase
      .from('floor_price_cache')
      .select('floor_price, price_change_24h, price_change_7d')
      .eq('collection_address', collectionAddress.toLowerCase())
      .single();

    // Get active listings count
    const { count: listingsCount } = await supabase
      .from('marketplace_items')
      .select('*', { count: 'exact', head: true })
      .eq('collection', collectionAddress.toLowerCase())
      .eq('active', true);

    // Get 24h volume
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { data: sales } = await supabase
      .from('activities')
      .select('price')
      .eq('collection_address', collectionAddress.toLowerCase())
      .eq('activity_type', 'sale')
      .gte('created_at', oneDayAgo);

    const volume24h = sales?.reduce((sum, s) => sum + parseFloat(s.price || '0'), 0) || 0;

    return {
      ...collection,
      floorPrice: floor?.floor_price || '0',
      priceChange24h: floor?.price_change_24h || 0,
      priceChange7d: floor?.price_change_7d || 0,
      activeListings: listingsCount || 0,
      volume24h: volume24h.toFixed(2),
    };
  } catch (error) {
    console.error('Failed to get collection stats:', error);
    return null;
  }
}

/* ═══════════ Metadata Generation ═══════════ */

interface MetadataGenerationParams {
  collectionName: string;
  count: number;
  description: string;
  traits: Record<string, string[]>;
}

function generateNFTMetadata(params: MetadataGenerationParams): Record<string, unknown>[] {
  const { collectionName, count, description, traits } = params;
  const metadata: Record<string, unknown>[] = [];

  for (let i = 0; i < count; i++) {
    // Generate random traits
    const attributes = Object.entries(traits).map(([trait_type, values]) => ({
      trait_type,
      value: values[Math.floor(Math.random() * values.length)],
    }));

    metadata.push({
      name: `${collectionName} #${i}`,
      description,
      image: `${i}.png`, // Placeholder - user will upload actual images
      attributes,
      external_url: `https://lumio.io/nft/${i}`,
    });
  }

  return metadata;
}

function generateSVGArt(theme: string, count: number): { id: number; svg: string }[] {
  const images: { id: number; svg: string }[] = [];
  const colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E2'];

  for (let i = 0; i < count; i++) {
    const color1 = colors[Math.floor(Math.random() * colors.length)];
    const color2 = colors[Math.floor(Math.random() * colors.length)];
    const shape = Math.random() > 0.5 ? 'circle' : 'rect';

    const svg = `<svg width="400" height="400" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="grad${i}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:${color1};stop-opacity:1" />
      <stop offset="100%" style="stop-color:${color2};stop-opacity:1" />
    </linearGradient>
  </defs>
  <rect width="400" height="400" fill="url(#grad${i})"/>
  ${shape === 'circle' 
    ? `<circle cx="200" cy="200" r="${100 + Math.random() * 50}" fill="rgba(255,255,255,0.3)"/>`
    : `<rect x="${100 + Math.random() * 100}" y="${100 + Math.random() * 100}" width="${100 + Math.random() * 100}" height="${100 + Math.random() * 100}" fill="rgba(255,255,255,0.3)" rx="10"/>`
  }
  <text x="200" y="380" font-family="Arial" font-size="24" fill="white" text-anchor="middle">${theme} #${i}</text>
</svg>`;

    images.push({ id: i, svg });
  }

  return images;
}

/* ═══════════ Enhanced Response Generator ═══════════ */

export async function generateEnhancedResponse(
  userMessage: string,
  walletAddress?: string,
): Promise<AgentResponse> {
  const normalized = userMessage.toLowerCase().trim();

  // ─── Market Data Queries ───
  if (normalized.includes('market') || normalized.includes('trending') || normalized.includes('hot')) {
    const marketData = await fetchMarketData();
    
    let reply = `📊 **Market Overview**\n\n`;
    reply += `**Total Collections:** ${marketData.totalCollections}\n`;
    reply += `**Active Listings:** ${marketData.totalListings}\n`;
    reply += `**24h Volume:** ${marketData.totalVolume} G\n\n`;

    if (marketData.trendingCollections.length > 0) {
      reply += `🔥 **Trending Collections (24h):**\n\n`;
      marketData.trendingCollections.forEach((col, idx) => {
        const changeEmoji = col.change24h > 0 ? '📈' : col.change24h < 0 ? '📉' : '➡️';
        reply += `${idx + 1}. **${col.name}**\n`;
        reply += `   Floor: ${col.floorPrice} G ${changeEmoji} ${col.change24h > 0 ? '+' : ''}${col.change24h.toFixed(1)}%\n`;
        reply += `   Volume: ${col.volume24h} G\n\n`;
      });
    }

    if (marketData.recentSales.length > 0) {
      reply += `\n💰 **Recent Sales:**\n\n`;
      marketData.recentSales.slice(0, 3).forEach(sale => {
        reply += `• Token #${sale.tokenId} sold for **${sale.price} G**\n`;
      });
    }

    return {
      reply,
      actions: [
        { type: 'navigate', label: 'Browse Marketplace', description: 'See all listings', params: { path: '/marketplace' } },
        { type: 'navigate', label: 'View Collections', description: 'Explore collections', params: { path: '/collections' } },
      ],
    };
  }

  // ─── Portfolio Analysis ───
  if ((normalized.includes('my') || normalized.includes('portfolio') || normalized.includes('what do i own')) && walletAddress) {
    const portfolio = await fetchUserPortfolio(walletAddress);

    let reply = `💼 **Your Portfolio**\n\n`;
    reply += `**Total NFTs:** ${portfolio.nfts.length}\n`;
    reply += `**Collections:** ${portfolio.collections.length}\n`;
    reply += `**Estimated Value:** ${portfolio.totalValue} G\n\n`;

    if (portfolio.nfts.length > 0) {
      reply += `**Your NFTs:**\n\n`;
      portfolio.nfts.slice(0, 5).forEach(nft => {
        reply += `• ${nft.name} ${nft.floorPrice ? `(Floor: ${nft.floorPrice} G)` : ''}\n`;
      });

      if (portfolio.nfts.length > 5) {
        reply += `\n...and ${portfolio.nfts.length - 5} more\n`;
      }
    } else {
      reply += `You don't own any NFTs yet. Browse the marketplace to get started!`;
    }

    return {
      reply,
      actions: [
        { type: 'navigate', label: 'View Full Portfolio', description: 'See all your NFTs', params: { path: '/profile' } },
        { type: 'navigate', label: 'Browse Marketplace', description: 'Buy NFTs', params: { path: '/marketplace' } },
      ],
    };
  }

  // ─── Collection Search ───
  if (normalized.includes('find') || normalized.includes('search') || normalized.includes('show me')) {
    // Extract collection name from query
    const searchTerms = normalized.replace(/find|search|show me|collection/g, '').trim();
    
    if (searchTerms.length > 2) {
      const results = await searchCollections(searchTerms);

      if (results.length > 0) {
        let reply = `🔍 **Search Results for "${searchTerms}":**\n\n`;
        results.forEach((col, idx) => {
          reply += `${idx + 1}. **${col.contract_name}** (${col.contract_symbol})\n`;
          reply += `   Minted: ${col.total_minted}/${col.max_supply}\n`;
          reply += `   ${col.is_verified ? '✅ Verified' : ''}\n\n`;
        });

        return {
          reply,
          actions: results.slice(0, 3).map(col => ({
            type: 'navigate',
            label: `View ${col.contract_name}`,
            description: `See collection details`,
            params: { path: `/collection/${col.contract_address}` },
          })),
        };
      } else {
        return {
          reply: `No collections found matching "${searchTerms}". Try browsing all collections or check the spelling!`,
          actions: [
            { type: 'navigate', label: 'Browse All Collections', description: 'See all collections', params: { path: '/collections' } },
          ],
        };
      }
    }
  }

  // ─── Floor Price Check ───
  if (normalized.includes('floor') && normalized.includes('price')) {
    // Try to extract collection address or name
    const addressMatch = normalized.match(/0x[a-fA-F0-9]{40}/);
    
    if (addressMatch) {
      const stats = await getCollectionStats(addressMatch[0]);
      
      if (stats) {
        let reply = `📊 **${stats.contract_name}** Floor Price\n\n`;
        reply += `**Current Floor:** ${stats.floorPrice} G\n`;
        reply += `**24h Change:** ${stats.priceChange24h > 0 ? '+' : ''}${stats.priceChange24h.toFixed(1)}%\n`;
        reply += `**7d Change:** ${stats.priceChange7d > 0 ? '+' : ''}${stats.priceChange7d.toFixed(1)}%\n`;
        reply += `**Active Listings:** ${stats.activeListings}\n`;
        reply += `**24h Volume:** ${stats.volume24h} G\n`;

        return {
          reply,
          actions: [
            { type: 'navigate', label: 'View Collection', description: 'See all listings', params: { path: `/collection/${stats.contract_address}` } },
          ],
        };
      }
    }

    return {
      reply: `To check floor prices, tell me the collection name or address!\n\nExample: "What's the floor price for 0x123..."`,
      actions: [
        { type: 'navigate', label: 'Browse Collections', description: 'See all floor prices', params: { path: '/collections' } },
      ],
    };
  }

  // ─── Metadata Generation ───
  if (normalized.includes('generate') && (normalized.includes('metadata') || normalized.includes('nft'))) {
    // Parse generation parameters from message
    const countMatch = normalized.match(/(\d+)\s*(nfts?|metadata|files?)/i);
    const count = countMatch ? parseInt(countMatch[1]) : 10;

    // Extract collection name
    const nameMatch = normalized.match(/(?:for|called|named)\s+["']?([^"']+)["']?/i);
    const collectionName = nameMatch ? nameMatch[1].trim() : 'My Collection';

    // Generate sample metadata
    const sampleTraits = {
      'Background': ['Space', 'Galaxy', 'Nebula', 'Cosmos', 'Void'],
      'Color': ['Blue', 'Purple', 'Pink', 'Orange', 'Green'],
      'Rarity': ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'],
    };

    const metadata = generateNFTMetadata({
      collectionName,
      count,
      description: `A unique NFT from the ${collectionName} collection`,
      traits: sampleTraits,
    });

    let reply = `✨ **Generated ${count} Metadata Files for "${collectionName}"**\n\n`;
    reply += `Each NFT includes:\n`;
    reply += `• Name: ${collectionName} #0 - #${count - 1}\n`;
    reply += `• Description\n`;
    reply += `• Randomized traits (Background, Color, Rarity)\n`;
    reply += `• Image placeholder (upload your images)\n\n`;
    reply += `**Next steps:**\n`;
    reply += `1. Download the metadata files below\n`;
    reply += `2. Replace image placeholders with your actual images\n`;
    reply += `3. Upload the folder to IPFS via your collection page\n`;
    reply += `4. Set the base URI on your contract\n\n`;
    reply += `The metadata is ready to download! 📥`;

    return {
      reply,
      metadata,
      actions: [
        { type: 'navigate', label: 'Upload to IPFS', description: 'Set metadata on your collection', params: { path: '/profile' } },
      ],
    };
  }

  // ─── Art Generation ───
  if (normalized.includes('generate') && (normalized.includes('art') || normalized.includes('image') || normalized.includes('svg'))) {
    const countMatch = normalized.match(/(\d+)\s*(images?|arts?|svgs?)/i);
    const count = Math.min(countMatch ? parseInt(countMatch[1]) : 5, 20); // Max 20

    const themeMatch = normalized.match(/(?:theme|style|called)\s+["']?([^"']+)["']?/i);
    const theme = themeMatch ? themeMatch[1].trim() : 'Abstract';

    const images = generateSVGArt(theme, count);

    let reply = `🎨 **Generated ${count} ${theme} Artworks**\n\n`;
    reply += `Each image is a unique SVG with:\n`;
    reply += `• Gradient backgrounds\n`;
    reply += `• Random shapes and colors\n`;
    reply += `• 400x400px resolution\n\n`;
    reply += `**Download options:**\n`;
    reply += `• Individual SVGs (click each image)\n`;
    reply += `• Bulk download as ZIP\n`;
    reply += `• Convert to PNG (right-click → Save As)\n\n`;
    reply += `Use these as placeholders or starting points for your NFT collection!`;

    return {
      reply,
      images,
      actions: [
        { type: 'navigate', label: 'Generate Metadata', description: 'Create matching metadata', params: { prompt: 'generate metadata' } },
      ],
    };
  }

  // ─── Bulk Operations ───
  if (normalized.includes('bulk') || normalized.includes('batch')) {
    let reply = `⚡ **Bulk Operations**\n\n`;
    reply += `I can help you with batch operations:\n\n`;
    reply += `**Metadata:**\n`;
    reply += `• Generate 10-1000 metadata files at once\n`;
    reply += `• Bulk upload to IPFS\n`;
    reply += `• Set base URI for entire collection\n\n`;
    reply += `**Minting:**\n`;
    reply += `• Batch mint multiple NFTs (up to 20 per tx)\n`;
    reply += `• Owner mint (free for collection owners)\n\n`;
    reply += `**Marketplace:**\n`;
    reply += `• List multiple NFTs at once\n`;
    reply += `• Bulk price updates\n`;
    reply += `• Cancel multiple listings\n\n`;
    reply += `What would you like to do in bulk?`;

    return {
      reply,
      actions: [
        { type: 'navigate', label: 'My Collections', description: 'Manage your NFTs', params: { path: '/profile' } },
      ],
    };
  }

  // ─── Recommendations ───
  if (normalized.includes('recommend') || normalized.includes('suggest') || normalized.includes('should i buy')) {
    const marketData = await fetchMarketData();

    let reply = `💡 **Recommendations Based on Market Data**\n\n`;

    if (marketData.trendingCollections.length > 0) {
      reply += `**Hot Collections (24h):**\n\n`;
      marketData.trendingCollections.slice(0, 3).forEach((col, idx) => {
        reply += `${idx + 1}. **${col.name}**\n`;
        reply += `   Floor: ${col.floorPrice} G (${col.change24h > 0 ? '+' : ''}${col.change24h.toFixed(1)}%)\n`;
        reply += `   Volume: ${col.volume24h} G\n`;
        reply += `   ${col.change24h > 5 ? '🔥 Strong momentum' : col.change24h < -5 ? '📉 Dipping' : '➡️ Stable'}\n\n`;
      });
    }

    reply += `\n**Investment Tips:**\n`;
    reply += `• Check 7-day trends, not just 24h\n`;
    reply += `• Look for verified collections ✅\n`;
    reply += `• Compare floor price to average sale price\n`;
    reply += `• Check creator reputation and roadmap\n\n`;
    reply += `*This is not financial advice. DYOR!*`;

    return {
      reply,
      actions: [
        { type: 'navigate', label: 'View Trending', description: 'See hot collections', params: { path: '/collections' } },
      ],
    };
  }

  // ─── Presale Queries ───
  if (normalized.includes('presale') || normalized.includes('token launch') || normalized.includes('ico') || normalized.includes('ido')) {
    // Check if user wants to participate or create
    if (normalized.includes('participate') || normalized.includes('contribute') || normalized.includes('buy') || normalized.includes('join')) {
      let reply = `💎 **Participate in Token Presales**\n\n`;
      reply += `**How to Participate:**\n`;
      reply += `1. Browse active presales on the Launchpad\n`;
      reply += `2. Review project details and tokenomics\n`;
      reply += `3. Check min/max contribution limits\n`;
      reply += `4. Contribute with G (Gravity native token)\n`;
      reply += `5. Claim tokens after presale ends\n\n`;
      reply += `**What to Look For:**\n`;
      reply += `• ✅ Verified projects\n`;
      reply += `• 📊 Clear tokenomics\n`;
      reply += `• 🎯 Realistic soft/hard caps\n`;
      reply += `• 👥 Active community\n`;
      reply += `• 🔒 Liquidity lock commitment\n\n`;
      reply += `**Presale Stages:**\n`;
      reply += `• **Active** - Contribute now\n`;
      reply += `• **Ended (Funded)** - Claim tokens\n`;
      reply += `• **Ended (Failed)** - Request refund\n\n`;
      reply += `Ready to explore presales?`;

      return {
        reply,
        actions: [
          { type: 'navigate', label: 'Browse Presales', description: 'See active token launches', params: { path: '/launchpad' } },
          { type: 'navigate', label: 'My Contributions', description: 'Track your investments', params: { path: '/launchpad?view=contributions' } },
        ],
      };
    } else if (normalized.includes('create') || normalized.includes('launch') || normalized.includes('start')) {
      let reply = `🚀 **Launch Your Token with Presale**\n\n`;
      reply += `**Presale Creation Process:**\n`;
      reply += `1. Deploy your ERC-20 token\n`;
      reply += `2. Create presale with parameters:\n`;
      reply += `   • Soft cap (minimum to succeed)\n`;
      reply += `   • Hard cap (maximum raise)\n`;
      reply += `   • Min/max contribution per wallet\n`;
      reply += `   • Presale rate (tokens per G)\n`;
      reply += `   • Listing rate (DEX listing price)\n`;
      reply += `   • Start/end time\n`;
      reply += `3. Deposit tokens to escrow\n`;
      reply += `4. Start presale\n`;
      reply += `5. After success: Finalize and launch on DEX\n\n`;
      reply += `**Presale Fee:** 4000 G\n\n`;
      reply += `**Requirements:**\n`;
      reply += `• Token must be deployed first\n`;
      reply += `• Sufficient tokens for presale + liquidity\n`;
      reply += `• Clear project documentation\n\n`;
      reply += `Want to create a presale?`;

      return {
        reply,
        actions: [
          { type: 'navigate', label: 'Create Presale', description: 'Launch your token', params: { path: '/launchpad?view=create' } },
          { type: 'navigate', label: 'Deploy Token First', description: 'Create ERC-20 token', params: { path: '/launchpad?view=create' } },
        ],
      };
    } else {
      // General presale info
      let reply = `💎 **Lumio Launchpad - Token Presales**\n\n`;
      reply += `**For Investors:**\n`;
      reply += `• Participate in early-stage token launches\n`;
      reply += `• Contribute with G (Gravity native token)\n`;
      reply += `• Claim tokens after presale ends\n`;
      reply += `• Get refunds if presale fails\n\n`;
      reply += `**For Creators:**\n`;
      reply += `• Launch your token with presale\n`;
      reply += `• Raise funds for your project\n`;
      reply += `• Automatic DEX listing after success\n`;
      reply += `• Built-in liquidity lock\n\n`;
      reply += `**Presale Types:**\n`;
      reply += `• Standard Presale (soft/hard cap)\n`;
      reply += `• Fair Launch (no presale, instant DEX)\n`;
      reply += `• Degen Mode (high risk, high reward)\n\n`;
      reply += `What would you like to do?`;

      return {
        reply,
        actions: [
          { type: 'navigate', label: 'Browse Presales', description: 'See active launches', params: { path: '/launchpad' } },
          { type: 'navigate', label: 'Create Presale', description: 'Launch your token', params: { path: '/launchpad?view=create' } },
          { type: 'navigate', label: 'My Contributions', description: 'Track investments', params: { path: '/launchpad?view=contributions' } },
        ],
      };
    }
  }

  // ─── LP Migration Queries ───
  if (normalized.includes('lp') && (normalized.includes('migrate') || normalized.includes('migration') || normalized.includes('convert'))) {
    let reply = `🔄 **LP Migration - Convert LP to Tokens**\n\n`;
    reply += `**What is LP Migration?**\n`;
    reply += `LP Migration allows you to convert your Lumio LP tokens into project tokens at a fixed exchange rate.\n\n`;
    reply += `**How It Works:**\n`;
    reply += `1. Check your LP balance and eligibility\n`;
    reply += `2. Enter amount of LP to migrate\n`;
    reply += `3. Sign migration request (off-chain)\n`;
    reply += `4. Confirm on-chain claim\n`;
    reply += `5. Receive tokens, LP is burned\n\n`;
    reply += `**Requirements:**\n`;
    reply += `• Must hold LP tokens\n`;
    reply += `• Migration must be active\n`;
    reply += `• May require presale participation (project-specific)\n`;
    reply += `• Small migration fee (deducted from LP)\n\n`;
    reply += `**Exchange Rate:**\n`;
    reply += `The rate is set by the project and displayed in the migration widget.\n\n`;
    reply += `**Important:**\n`;
    reply += `• LP tokens are burned (permanently removed)\n`;
    reply += `• Migration is one-way (cannot reverse)\n`;
    reply += `• Check rate carefully before migrating\n\n`;
    reply += `Ready to migrate your LP?`;

    return {
      reply,
      actions: [
        { type: 'navigate', label: 'LP Migration', description: 'Convert LP to tokens', params: { path: '/rewards' } },
        { type: 'navigate', label: 'Check LP Balance', description: 'View your LP holdings', params: { path: '/rewards' } },
      ],
    };
  }

  // ─── LP Balance/Rewards Queries ───
  if (normalized.includes('lp') && (normalized.includes('balance') || normalized.includes('earn') || normalized.includes('reward') || normalized.includes('claim'))) {
    let reply = `💰 **LP Tokens & Rewards**\n\n`;
    reply += `**What are LP Tokens?**\n`;
    reply += `LP (Liquidity Provider) tokens represent your share of platform activity and can be:\n`;
    reply += `• Earned through platform usage\n`;
    reply += `• Purchased directly\n`;
    reply += `• Claimed daily (if eligible)\n`;
    reply += `• Migrated to project tokens\n\n`;
    reply += `**How to Earn LP:**\n`;
    reply += `• 🎨 Create NFT collections\n`;
    reply += `• 💎 Mint NFTs\n`;
    reply += `• 🛒 Trade on marketplace\n`;
    reply += `• 🚀 Launch tokens\n`;
    reply += `• 📦 Open mystery boxes\n\n`;
    reply += `**Daily LP Claims:**\n`;
    reply += `Check the Rewards page to see if you're eligible for daily LP distributions.\n\n`;
    reply += `**LP Migration:**\n`;
    reply += `Convert your LP to project tokens when migration is active.\n\n`;
    reply += `Want to check your LP balance?`;

    return {
      reply,
      actions: [
        { type: 'navigate', label: 'View LP Balance', description: 'Check your LP holdings', params: { path: '/rewards' } },
        { type: 'navigate', label: 'Claim Daily LP', description: 'Get your daily distribution', params: { path: '/rewards' } },
        { type: 'navigate', label: 'LP Migration', description: 'Convert to tokens', params: { path: '/rewards' } },
      ],
    };
  }

  // ─── Recommendations ───
      actions: [
        { type: 'navigate', label: 'View Trending', description: 'See hot collections', params: { path: '/collections' } },
      ],
    };
  }

  // Fallback to original engine for other queries
  const { generateLocalResponse } = await import('./localAgentEngine');
  return generateLocalResponse(userMessage, walletAddress);
}
