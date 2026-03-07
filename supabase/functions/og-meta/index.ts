import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const SITE_URL = 'https://lumio.markets'
const SITE_NAME = 'Lumio Marketplace'
const DEFAULT_DESCRIPTION = 'Discover, create, and trade NFTs on LUMIO - the premier NFT marketplace on Gravity blockchain'

// Dynamic OG image URL via our og-image edge function
const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || 'https://qgpfqigfgnlexepgkncd.supabase.co'
function ogImageUrl(path: string): string {
  return `${SUPABASE_URL}/functions/v1/og-image?path=${encodeURIComponent(path)}`
}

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
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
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
    
    // All pages use dynamic OG image
    const dynamicImage = ogImageUrl(path)
    
    let og: OGData = {
      title: `${SITE_NAME} - NFT Marketplace on Gravity`,
      description: DEFAULT_DESCRIPTION,
      image: dynamicImage,
      url: `${SITE_URL}${path}`,
      type: 'website',
    }
    
    const pathParts = path.split('/').filter(Boolean)
    
    // NFT Page: /nft/:collectionAddress/:tokenId
    if (pathParts[0] === 'nft' && pathParts.length >= 3) {
      const collectionAddress = pathParts[1].toLowerCase()
      const tokenId = parseInt(pathParts[2])
      
      const [{ data: nftData }, { data: collectionData }] = await Promise.all([
        supabase.from('nft_metadata').select('name, description, price, is_listed').eq('collection_address', collectionAddress).eq('token_id', tokenId).maybeSingle(),
        supabase.from('external_collection_settings').select('collection_name').eq('contract_address', collectionAddress).maybeSingle(),
      ])
      
      const collectionName = collectionData?.collection_name || formatAddress(collectionAddress)
      const priceText = nftData?.is_listed && nftData?.price ? ` • ${nftData.price} G` : ''
      
      og = {
        title: `${nftData?.name || `#${tokenId}`} - ${collectionName} | ${SITE_NAME}`,
        description: nftData?.description || `View ${nftData?.name || `Token #${tokenId}`} from ${collectionName} on ${SITE_NAME}${priceText}`,
        image: dynamicImage,
        url: `${SITE_URL}/nft/${collectionAddress}/${tokenId}`,
        type: 'article',
      }
    }
    
    // Collection Page: /collection/:collectionAddress
    else if (pathParts[0] === 'collection' && pathParts.length >= 2) {
      const collectionAddress = pathParts[1].toLowerCase()
      
      const [{ data: collectionData }, { data: floorListings }, { count: itemCount }] = await Promise.all([
        supabase.from('external_collection_settings').select('collection_name').eq('contract_address', collectionAddress).maybeSingle(),
        supabase.from('external_marketplace_items').select('price').eq('collection_address', collectionAddress).eq('is_active', true).gt('price', 0).order('price', { ascending: true }).limit(1).maybeSingle(),
        supabase.from('nft_metadata').select('*', { count: 'exact', head: true }).eq('collection_address', collectionAddress),
      ])
      
      const collectionName = collectionData?.collection_name || formatAddress(collectionAddress)
      const floorText = floorListings?.price ? `Floor: ${floorListings.price} G` : ''
      const itemsText = itemCount ? `${itemCount} items` : ''
      const statsText = [floorText, itemsText].filter(Boolean).join(' • ')
      
      og = {
        title: `${collectionName} | ${SITE_NAME}`,
        description: `Explore ${collectionName} collection on ${SITE_NAME}. ${statsText}`,
        image: dynamicImage,
        url: `${SITE_URL}/collection/${collectionAddress}`,
        type: 'website',
      }
    }
    
    // Profile Page: /profile/:address
    else if (pathParts[0] === 'profile' && pathParts.length >= 2) {
      const walletAddress = pathParts[1].toLowerCase()
      
      const [{ data: userData }, { count: nftCount }] = await Promise.all([
        supabase.from('users').select('username, bio').eq('wallet_address', walletAddress).maybeSingle(),
        supabase.from('nft_metadata').select('*', { count: 'exact', head: true }).eq('owner_address', walletAddress),
      ])
      
      const displayName = userData?.username || formatAddress(walletAddress)
      const nftText = nftCount ? `${nftCount} NFTs` : ''
      
      og = {
        title: `${displayName} | ${SITE_NAME}`,
        description: userData?.bio || `View ${displayName}'s profile and collection on ${SITE_NAME}. ${nftText}`,
        image: dynamicImage,
        url: `${SITE_URL}/profile/${walletAddress}`,
        type: 'profile',
      }
    }
    
    // Launchpad Project: /launchpad/project/:id
    else if (pathParts[0] === 'launchpad' && pathParts[1] === 'project' && pathParts.length >= 3) {
      const projectId = pathParts[2]
      
      const { data: project } = await supabase
        .from('launchpad_projects')
        .select('token_name, token_symbol, token_description, raised_amount, hard_cap, status')
        .eq('id', projectId)
        .maybeSingle()
      
      if (project) {
        const percent = project.hard_cap > 0 ? ((project.raised_amount || 0) / project.hard_cap * 100).toFixed(1) : '0'
        og = {
          title: `${project.token_name} ($${project.token_symbol}) - Launchpad | ${SITE_NAME}`,
          description: project.token_description || `${project.token_name} presale on ${SITE_NAME}. ${percent}% raised. Status: ${project.status}`,
          image: dynamicImage,
          url: `${SITE_URL}/launchpad/project/${projectId}`,
          type: 'article',
        }
      }
    }
    
    // Live Mints: /live/:contractAddress
    else if (pathParts[0] === 'live' && pathParts.length >= 2) {
      const contractAddress = pathParts[1].toLowerCase()
      
      const { data: projectData } = await supabase
        .from('upcoming_projects')
        .select('title, description, mint_price, currency')
        .eq('contract_address', contractAddress)
        .maybeSingle()
      
      if (projectData) {
        const priceText = projectData.mint_price ? ` • Mint: ${projectData.mint_price} ${projectData.currency || 'G'}` : ''
        og = {
          title: `${projectData.title} - Live Mint | ${SITE_NAME}`,
          description: projectData.description || `Mint ${projectData.title} now on ${SITE_NAME}${priceText}`,
          image: dynamicImage,
          url: `${SITE_URL}/live/${contractAddress}`,
          type: 'article',
        }
      }
    }
    
    // Generic pages
    else if (pathParts[0] === 'launchpad') {
      og = { title: `Token Launchpad | ${SITE_NAME}`, description: 'Launch your token on Gravity Network with Lumio Launchpad', image: dynamicImage, url: `${SITE_URL}/launchpad`, type: 'website' }
    } else if (pathParts[0] === 'swap') {
      og = { title: `Swap | ${SITE_NAME}`, description: 'Trade tokens on Gravity Network', image: dynamicImage, url: `${SITE_URL}/swap`, type: 'website' }
    } else if (pathParts[0] === 'rewards') {
      og = { title: `Rewards | ${SITE_NAME}`, description: 'Earn LP points and unlock rewards on Lumio', image: dynamicImage, url: `${SITE_URL}/rewards`, type: 'website' }
    } else if (pathParts[0] === 'guide') {
      og = { title: `Guide | ${SITE_NAME}`, description: 'Learn how to use Lumio Marketplace on Gravity', image: dynamicImage, url: `${SITE_URL}/guide`, type: 'website' }
    } else if (pathParts[0] === 'lumio-ai') {
      og = { title: `Lumio AI | ${SITE_NAME}`, description: 'AI-powered tools on Gravity Network', image: dynamicImage, url: `${SITE_URL}/lumio-ai`, type: 'website' }
    } else if (pathParts[0] === 'collections') {
      og = { title: `Collections | ${SITE_NAME}`, description: 'Explore NFT collections on Gravity Network', image: dynamicImage, url: `${SITE_URL}/collections`, type: 'website' }
    } else if (pathParts[0] === 'creators') {
      og = { title: `Creators | ${SITE_NAME}`, description: 'Verified creators on Lumio Marketplace', image: dynamicImage, url: `${SITE_URL}/creators`, type: 'website' }
    } else if (pathParts[0] === 'top-traders') {
      og = { title: `Top Traders | ${SITE_NAME}`, description: 'Leaderboard of top NFT traders on Gravity', image: dynamicImage, url: `${SITE_URL}/top-traders`, type: 'website' }
    } else if (pathParts[0] === 'bootcamp') {
      og = { title: `Bootcamp | ${SITE_NAME}`, description: 'Learn Web3 with Lumio Academy', image: dynamicImage, url: `${SITE_URL}/bootcamp`, type: 'website' }
    }
    
    const html = generateHTML(og)
    
    return new Response(html, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
      },
    })
    
  } catch (error) {
    console.error('OG Meta Error:', error)
    
    const defaultOG: OGData = {
      title: `${SITE_NAME} - NFT Marketplace on Gravity`,
      description: DEFAULT_DESCRIPTION,
      image: ogImageUrl('/'),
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
