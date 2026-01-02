import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const SITE_URL = 'https://lumio.markets'
const SITE_NAME = 'Lumio Marketplace'
const DEFAULT_IMAGE = `${SITE_URL}/lumio-logo.png`
const DEFAULT_DESCRIPTION = 'Discover, create, and trade NFTs on LUMIO - the premier NFT marketplace on Gravity blockchain'

interface OGData {
  title: string
  description: string
  image: string
  url: string
  type: string
}

function generateHTML(og: OGData): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(og.title)}</title>
  <meta name="description" content="${escapeHtml(og.description)}">
  
  <!-- Open Graph / Facebook -->
  <meta property="og:type" content="${og.type}">
  <meta property="og:url" content="${escapeHtml(og.url)}">
  <meta property="og:title" content="${escapeHtml(og.title)}">
  <meta property="og:description" content="${escapeHtml(og.description)}">
  <meta property="og:image" content="${escapeHtml(og.image)}">
  <meta property="og:site_name" content="${SITE_NAME}">
  
  <!-- Twitter -->
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:url" content="${escapeHtml(og.url)}">
  <meta name="twitter:title" content="${escapeHtml(og.title)}">
  <meta name="twitter:description" content="${escapeHtml(og.description)}">
  <meta name="twitter:image" content="${escapeHtml(og.image)}">
  
  <!-- Redirect to actual page for non-crawlers -->
  <meta http-equiv="refresh" content="0; url=${escapeHtml(og.url)}">
  <link rel="canonical" href="${escapeHtml(og.url)}">
</head>
<body>
  <p>Redirecting to <a href="${escapeHtml(og.url)}">${escapeHtml(og.title)}</a>...</p>
</body>
</html>`
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

function formatAddress(address: string): string {
  if (!address) return ''
  return `${address.slice(0, 6)}...${address.slice(-4)}`
}

function convertIpfsUrl(url: string | null): string {
  if (!url) return DEFAULT_IMAGE
  if (url.startsWith('ipfs://')) {
    return url.replace('ipfs://', 'https://ipfs.io/ipfs/')
  }
  return url
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const url = new URL(req.url)
    const path = url.searchParams.get('path') || '/'
    
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseKey)
    
    let og: OGData = {
      title: `${SITE_NAME} - NFT Marketplace on Gravity`,
      description: DEFAULT_DESCRIPTION,
      image: DEFAULT_IMAGE,
      url: `${SITE_URL}${path}`,
      type: 'website',
    }
    
    // Parse the path to determine content type
    const pathParts = path.split('/').filter(Boolean)
    
    // NFT Page: /nft/:collectionAddress/:tokenId
    if (pathParts[0] === 'nft' && pathParts.length >= 3) {
      const collectionAddress = pathParts[1].toLowerCase()
      const tokenId = parseInt(pathParts[2])
      
      // Fetch NFT metadata from database
      const { data: nftData } = await supabase
        .from('nft_metadata')
        .select('name, description, image_url, price, is_listed')
        .eq('collection_address', collectionAddress)
        .eq('token_id', tokenId)
        .maybeSingle()
      
      // Fetch collection name
      const { data: collectionData } = await supabase
        .from('external_collection_settings')
        .select('collection_name')
        .eq('contract_address', collectionAddress)
        .maybeSingle()
      
      const collectionName = collectionData?.collection_name || formatAddress(collectionAddress)
      
      if (nftData) {
        const priceText = nftData.is_listed && nftData.price 
          ? ` • ${nftData.price} G` 
          : ''
        
        og = {
          title: `${nftData.name || `#${tokenId}`} - ${collectionName} | ${SITE_NAME}`,
          description: nftData.description || `View ${nftData.name || `Token #${tokenId}`} from ${collectionName} on ${SITE_NAME}${priceText}`,
          image: convertIpfsUrl(nftData.image_url),
          url: `${SITE_URL}/nft/${collectionAddress}/${tokenId}`,
          type: 'article',
        }
      } else {
        og = {
          title: `NFT #${tokenId} - ${collectionName} | ${SITE_NAME}`,
          description: `View this NFT from ${collectionName} on ${SITE_NAME}`,
          image: DEFAULT_IMAGE,
          url: `${SITE_URL}/nft/${collectionAddress}/${tokenId}`,
          type: 'article',
        }
      }
    }
    
    // Collection Page: /collection/:collectionAddress
    else if (pathParts[0] === 'collection' && pathParts.length >= 2) {
      const collectionAddress = pathParts[1].toLowerCase()
      
      // Fetch collection data
      const { data: collectionData } = await supabase
        .from('external_collection_settings')
        .select('collection_name, profile_image')
        .eq('contract_address', collectionAddress)
        .maybeSingle()
      
      // Get floor price from active marketplace listings
      const { data: floorListings } = await supabase
        .from('external_marketplace_items')
        .select('price')
        .eq('collection_address', collectionAddress)
        .eq('is_active', true)
        .gt('price', 0)
        .order('price', { ascending: true })
        .limit(1)
        .maybeSingle()
      
      const { count: itemCount } = await supabase
        .from('nft_metadata')
        .select('*', { count: 'exact', head: true })
        .eq('collection_address', collectionAddress)
      
      const collectionName = collectionData?.collection_name || formatAddress(collectionAddress)
      const floorText = floorListings?.price ? `Floor: ${floorListings.price} G` : ''
      const itemsText = itemCount ? `${itemCount} items` : ''
      const statsText = [floorText, itemsText].filter(Boolean).join(' • ')
      
      og = {
        title: `${collectionName} | ${SITE_NAME}`,
        description: `Explore ${collectionName} collection on ${SITE_NAME}. ${statsText}`,
        image: convertIpfsUrl(collectionData?.profile_image) || DEFAULT_IMAGE,
        url: `${SITE_URL}/collection/${collectionAddress}`,
        type: 'website',
      }
    }
    
    // Profile Page: /profile/:address
    else if (pathParts[0] === 'profile' && pathParts.length >= 2) {
      const walletAddress = pathParts[1].toLowerCase()
      
      // Fetch user data
      const { data: userData } = await supabase
        .from('users')
        .select('username, avatar_url, bio')
        .eq('wallet_address', walletAddress)
        .maybeSingle()
      
      // Get NFT count
      const { count: nftCount } = await supabase
        .from('nft_metadata')
        .select('*', { count: 'exact', head: true })
        .eq('owner_address', walletAddress)
      
      const displayName = userData?.username || formatAddress(walletAddress)
      const nftText = nftCount ? `${nftCount} NFTs` : ''
      
      og = {
        title: `${displayName} | ${SITE_NAME}`,
        description: userData?.bio || `View ${displayName}'s profile and collection on ${SITE_NAME}. ${nftText}`,
        image: userData?.avatar_url || DEFAULT_IMAGE,
        url: `${SITE_URL}/profile/${walletAddress}`,
        type: 'profile',
      }
    }
    
    // Live Mints Page: /live/:contractAddress
    else if (pathParts[0] === 'live' && pathParts.length >= 2) {
      const contractAddress = pathParts[1].toLowerCase()
      
      // Fetch upcoming project data
      const { data: projectData } = await supabase
        .from('upcoming_projects')
        .select('title, description, image_url, mint_price, currency')
        .eq('contract_address', contractAddress)
        .maybeSingle()
      
      if (projectData) {
        const priceText = projectData.mint_price 
          ? ` • Mint: ${projectData.mint_price} ${projectData.currency || 'G'}` 
          : ''
        
        og = {
          title: `${projectData.title} - Live Mint | ${SITE_NAME}`,
          description: projectData.description || `Mint ${projectData.title} now on ${SITE_NAME}${priceText}`,
          image: projectData.image_url || DEFAULT_IMAGE,
          url: `${SITE_URL}/live/${contractAddress}`,
          type: 'article',
        }
      }
    }
    
    const html = generateHTML(og)
    
    return new Response(html, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=3600', // Cache for 1 hour
      },
    })
    
  } catch (error) {
    console.error('OG Meta Error:', error)
    
    // Return default OG tags on error
    const defaultOG: OGData = {
      title: `${SITE_NAME} - NFT Marketplace on Gravity`,
      description: DEFAULT_DESCRIPTION,
      image: DEFAULT_IMAGE,
      url: SITE_URL,
      type: 'website',
    }
    
    return new Response(generateHTML(defaultOG), {
      headers: {
        ...corsHeaders,
        'Content-Type': 'text/html; charset=utf-8',
      },
    })
  }
})
