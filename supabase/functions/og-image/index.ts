import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import satori from 'https://esm.sh/satori@0.12.0'
import { init, Resvg } from 'https://esm.sh/@aspect-build/resvg-wasm@1.0.0'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const WIDTH = 1200
const HEIGHT = 630

const BRAND_COLORS = {
  bg: '#0b0a09',
  card: '#1c1917',
  border: '#292524',
  accent: '#f59e0b',
  accentGlow: '#fbbf24',
  text: '#fafaf9',
  textMuted: '#a8a29e',
  green: '#22c55e',
  red: '#ef4444',
  blue: '#3b82f6',
}

// Cache font data
let fontData: ArrayBuffer | null = null

async function loadFont(): Promise<ArrayBuffer> {
  if (fontData) return fontData
  const res = await fetch('https://fonts.gstatic.com/s/inter/v18/UcCO3FwrK3iLTeHuS_nVMrMxCp50SjIw2boKoduKmMEVuLyfAZ9hiA.woff')
  fontData = await res.arrayBuffer()
  return fontData
}

let fontBoldData: ArrayBuffer | null = null

async function loadBoldFont(): Promise<ArrayBuffer> {
  if (fontBoldData) return fontBoldData
  const res = await fetch('https://fonts.gstatic.com/s/inter/v18/UcCO3FwrK3iLTeHuS_nVMrMxCp50SjIw2boKoduKmMEVuFuYAZ9hiA.woff')
  fontBoldData = await res.arrayBuffer()
  return fontBoldData
}

let wasmInitialized = false

function formatAddress(address: string): string {
  if (!address) return ''
  return `${address.slice(0, 6)}...${address.slice(-4)}`
}

function convertIpfsUrl(url: string | null): string | null {
  if (!url) return null
  if (url.startsWith('ipfs://')) {
    return url.replace('ipfs://', 'https://ipfs.io/ipfs/')
  }
  return url
}

// Base card layout wrapper
function baseCard(children: any[], opts?: { subtitle?: string }) {
  return {
    type: 'div',
    props: {
      style: {
        width: WIDTH,
        height: HEIGHT,
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: BRAND_COLORS.bg,
        padding: '48px',
        fontFamily: 'Inter',
        position: 'relative',
        overflow: 'hidden',
      },
      children: [
        // Background gradient accent
        {
          type: 'div',
          props: {
            style: {
              position: 'absolute',
              top: '-200px',
              right: '-200px',
              width: '600px',
              height: '600px',
              borderRadius: '50%',
              background: `radial-gradient(circle, ${BRAND_COLORS.accent}15, transparent 70%)`,
            },
          },
        },
        // Content
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              flexDirection: 'column',
              flex: 1,
              zIndex: 1,
            },
            children,
          },
        },
        // Footer branding
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              zIndex: 1,
            },
            children: [
              {
                type: 'div',
                props: {
                  style: {
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                  },
                  children: [
                    {
                      type: 'div',
                      props: {
                        style: {
                          fontSize: '24px',
                          fontWeight: 700,
                          color: BRAND_COLORS.accent,
                          letterSpacing: '2px',
                        },
                        children: 'LUMIO',
                      },
                    },
                    {
                      type: 'div',
                      props: {
                        style: {
                          fontSize: '16px',
                          color: BRAND_COLORS.textMuted,
                        },
                        children: opts?.subtitle || 'lumio.markets',
                      },
                    },
                  ],
                },
              },
              {
                type: 'div',
                props: {
                  style: {
                    fontSize: '14px',
                    color: BRAND_COLORS.textMuted,
                    display: 'flex',
                  },
                  children: 'Gravity Network',
                },
              },
            ],
          },
        },
      ],
    },
  }
}

// Stat pill component
function statPill(label: string, value: string, color?: string) {
  return {
    type: 'div',
    props: {
      style: {
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: BRAND_COLORS.card,
        border: `1px solid ${BRAND_COLORS.border}`,
        borderRadius: '12px',
        padding: '16px 24px',
        gap: '4px',
      },
      children: [
        {
          type: 'div',
          props: {
            style: { fontSize: '14px', color: BRAND_COLORS.textMuted },
            children: label,
          },
        },
        {
          type: 'div',
          props: {
            style: { fontSize: '24px', fontWeight: 700, color: color || BRAND_COLORS.text },
            children: value,
          },
        },
      ],
    },
  }
}

// Progress bar
function progressBar(percent: number) {
  const clamped = Math.min(100, Math.max(0, percent))
  return {
    type: 'div',
    props: {
      style: {
        display: 'flex',
        width: '100%',
        height: '16px',
        backgroundColor: BRAND_COLORS.card,
        borderRadius: '8px',
        overflow: 'hidden',
        border: `1px solid ${BRAND_COLORS.border}`,
      },
      children: [
        {
          type: 'div',
          props: {
            style: {
              width: `${clamped}%`,
              height: '100%',
              background: `linear-gradient(90deg, ${BRAND_COLORS.accent}, ${BRAND_COLORS.accentGlow})`,
              borderRadius: '8px',
            },
          },
        },
      ],
    },
  }
}

// ---- PAGE-SPECIFIC TEMPLATES ----

function nftCard(data: { name: string; collection: string; image: string | null; price: string | null }) {
  return baseCard([
    {
      type: 'div',
      props: {
        style: { display: 'flex', gap: '40px', flex: 1, alignItems: 'center' },
        children: [
          // NFT Image
          data.image ? {
            type: 'img',
            props: {
              src: data.image,
              width: 380,
              height: 380,
              style: { borderRadius: '20px', objectFit: 'cover', border: `2px solid ${BRAND_COLORS.border}` },
            },
          } : {
            type: 'div',
            props: {
              style: {
                width: 380, height: 380, borderRadius: '20px',
                backgroundColor: BRAND_COLORS.card, border: `2px solid ${BRAND_COLORS.border}`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '48px', color: BRAND_COLORS.textMuted,
              },
              children: 'NFT',
            },
          },
          // Info
          {
            type: 'div',
            props: {
              style: { display: 'flex', flexDirection: 'column', gap: '16px', flex: 1 },
              children: [
                { type: 'div', props: { style: { fontSize: '18px', color: BRAND_COLORS.accent, textTransform: 'uppercase', letterSpacing: '2px' }, children: data.collection } },
                { type: 'div', props: { style: { fontSize: '48px', fontWeight: 700, color: BRAND_COLORS.text, lineClamp: 2 }, children: data.name } },
                data.price ? { type: 'div', props: { style: { fontSize: '32px', fontWeight: 700, color: BRAND_COLORS.accentGlow }, children: `${data.price} G` } } : null,
              ].filter(Boolean),
            },
          },
        ],
      },
    },
  ], { subtitle: 'NFT Marketplace' })
}

function collectionCard(data: { name: string; image: string | null; floor: string | null; items: number | null; volume: string | null }) {
  return baseCard([
    {
      type: 'div',
      props: {
        style: { display: 'flex', gap: '40px', flex: 1, alignItems: 'center' },
        children: [
          data.image ? {
            type: 'img',
            props: {
              src: data.image,
              width: 280,
              height: 280,
              style: { borderRadius: '20px', objectFit: 'cover', border: `2px solid ${BRAND_COLORS.border}` },
            },
          } : {
            type: 'div',
            props: {
              style: {
                width: 280, height: 280, borderRadius: '20px',
                backgroundColor: BRAND_COLORS.card, border: `2px solid ${BRAND_COLORS.border}`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '36px', color: BRAND_COLORS.textMuted,
              },
              children: '🖼',
            },
          },
          {
            type: 'div',
            props: {
              style: { display: 'flex', flexDirection: 'column', gap: '20px', flex: 1 },
              children: [
                { type: 'div', props: { style: { fontSize: '16px', color: BRAND_COLORS.accent, textTransform: 'uppercase', letterSpacing: '2px' }, children: 'COLLECTION' } },
                { type: 'div', props: { style: { fontSize: '44px', fontWeight: 700, color: BRAND_COLORS.text }, children: data.name } },
                {
                  type: 'div',
                  props: {
                    style: { display: 'flex', gap: '16px' },
                    children: [
                      data.floor ? statPill('Floor', `${data.floor} G`, BRAND_COLORS.accentGlow) : null,
                      data.items ? statPill('Items', `${data.items}`) : null,
                      data.volume ? statPill('Volume', `${data.volume} G`) : null,
                    ].filter(Boolean),
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ], { subtitle: 'NFT Collection' })
}

function profileCard(data: { name: string; avatar: string | null; nftCount: number | null; bio: string | null }) {
  return baseCard([
    {
      type: 'div',
      props: {
        style: { display: 'flex', gap: '40px', flex: 1, alignItems: 'center' },
        children: [
          data.avatar ? {
            type: 'img',
            props: {
              src: data.avatar,
              width: 240,
              height: 240,
              style: { borderRadius: '50%', objectFit: 'cover', border: `3px solid ${BRAND_COLORS.accent}` },
            },
          } : {
            type: 'div',
            props: {
              style: {
                width: 240, height: 240, borderRadius: '50%',
                backgroundColor: BRAND_COLORS.card, border: `3px solid ${BRAND_COLORS.accent}`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '72px', color: BRAND_COLORS.accent,
              },
              children: data.name.charAt(0).toUpperCase(),
            },
          },
          {
            type: 'div',
            props: {
              style: { display: 'flex', flexDirection: 'column', gap: '16px', flex: 1 },
              children: [
                { type: 'div', props: { style: { fontSize: '16px', color: BRAND_COLORS.accent, textTransform: 'uppercase', letterSpacing: '2px' }, children: 'PROFILE' } },
                { type: 'div', props: { style: { fontSize: '48px', fontWeight: 700, color: BRAND_COLORS.text }, children: data.name } },
                data.bio ? { type: 'div', props: { style: { fontSize: '20px', color: BRAND_COLORS.textMuted, lineClamp: 2 }, children: data.bio } } : null,
                data.nftCount ? statPill('NFTs Owned', `${data.nftCount}`) : null,
              ].filter(Boolean),
            },
          },
        ],
      },
    },
  ], { subtitle: 'User Profile' })
}

function launchpadCard(data: { name: string; symbol: string; logo: string | null; raised: number; hardCap: number; status: string; participants: number }) {
  const percent = data.hardCap > 0 ? (data.raised / data.hardCap) * 100 : 0
  const statusColor = data.status === 'active' ? BRAND_COLORS.green : data.status === 'upcoming' ? BRAND_COLORS.blue : BRAND_COLORS.textMuted

  return baseCard([
    {
      type: 'div',
      props: {
        style: { display: 'flex', gap: '40px', flex: 1, alignItems: 'center' },
        children: [
          data.logo ? {
            type: 'img',
            props: {
              src: data.logo,
              width: 200,
              height: 200,
              style: { borderRadius: '24px', objectFit: 'cover', border: `2px solid ${BRAND_COLORS.border}` },
            },
          } : {
            type: 'div',
            props: {
              style: {
                width: 200, height: 200, borderRadius: '24px',
                backgroundColor: BRAND_COLORS.card, border: `2px solid ${BRAND_COLORS.border}`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '48px', fontWeight: 700, color: BRAND_COLORS.accent,
              },
              children: data.symbol.slice(0, 3),
            },
          },
          {
            type: 'div',
            props: {
              style: { display: 'flex', flexDirection: 'column', gap: '16px', flex: 1 },
              children: [
                {
                  type: 'div',
                  props: {
                    style: { display: 'flex', alignItems: 'center', gap: '12px' },
                    children: [
                      { type: 'div', props: { style: { fontSize: '16px', color: BRAND_COLORS.accent, textTransform: 'uppercase', letterSpacing: '2px' }, children: 'LAUNCHPAD' } },
                      { type: 'div', props: { style: { fontSize: '14px', color: statusColor, backgroundColor: `${statusColor}20`, padding: '4px 12px', borderRadius: '6px', textTransform: 'uppercase', fontWeight: 700 }, children: data.status } },
                    ],
                  },
                },
                { type: 'div', props: { style: { fontSize: '42px', fontWeight: 700, color: BRAND_COLORS.text }, children: `${data.name} ($${data.symbol})` } },
                progressBar(percent),
                {
                  type: 'div',
                  props: {
                    style: { display: 'flex', justifyContent: 'space-between' },
                    children: [
                      { type: 'div', props: { style: { fontSize: '16px', color: BRAND_COLORS.textMuted }, children: `${data.raised.toLocaleString()} / ${data.hardCap.toLocaleString()} G` } },
                      { type: 'div', props: { style: { fontSize: '16px', color: BRAND_COLORS.accent, fontWeight: 700 }, children: `${percent.toFixed(1)}%` } },
                    ],
                  },
                },
                {
                  type: 'div',
                  props: {
                    style: { display: 'flex', gap: '16px' },
                    children: [
                      statPill('Participants', `${data.participants}`),
                    ],
                  },
                },
              ],
            },
          },
        ],
      },
    },
  ], { subtitle: 'Token Launchpad' })
}

function liveMintCard(data: { title: string; image: string | null; price: string | null; currency: string }) {
  return baseCard([
    {
      type: 'div',
      props: {
        style: { display: 'flex', gap: '40px', flex: 1, alignItems: 'center' },
        children: [
          data.image ? {
            type: 'img',
            props: {
              src: data.image,
              width: 340,
              height: 340,
              style: { borderRadius: '20px', objectFit: 'cover', border: `2px solid ${BRAND_COLORS.border}` },
            },
          } : {
            type: 'div',
            props: {
              style: {
                width: 340, height: 340, borderRadius: '20px',
                backgroundColor: BRAND_COLORS.card, border: `2px solid ${BRAND_COLORS.border}`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '48px', color: BRAND_COLORS.textMuted,
              },
              children: '🎨',
            },
          },
          {
            type: 'div',
            props: {
              style: { display: 'flex', flexDirection: 'column', gap: '20px', flex: 1 },
              children: [
                {
                  type: 'div',
                  props: {
                    style: { display: 'flex', alignItems: 'center', gap: '8px' },
                    children: [
                      { type: 'div', props: { style: { width: '12px', height: '12px', borderRadius: '50%', backgroundColor: BRAND_COLORS.green } } },
                      { type: 'div', props: { style: { fontSize: '16px', color: BRAND_COLORS.green, textTransform: 'uppercase', letterSpacing: '2px', fontWeight: 700 }, children: 'LIVE MINT' } },
                    ],
                  },
                },
                { type: 'div', props: { style: { fontSize: '48px', fontWeight: 700, color: BRAND_COLORS.text }, children: data.title } },
                data.price ? { type: 'div', props: { style: { fontSize: '32px', fontWeight: 700, color: BRAND_COLORS.accentGlow }, children: `${data.price} ${data.currency}` } } : null,
              ].filter(Boolean),
            },
          },
        ],
      },
    },
  ], { subtitle: 'Live Minting' })
}

function genericPageCard(title: string, subtitle: string, emoji: string) {
  return baseCard([
    {
      type: 'div',
      props: {
        style: { display: 'flex', flexDirection: 'column', flex: 1, alignItems: 'center', justifyContent: 'center', gap: '24px' },
        children: [
          { type: 'div', props: { style: { fontSize: '80px' }, children: emoji } },
          { type: 'div', props: { style: { fontSize: '56px', fontWeight: 700, color: BRAND_COLORS.text, textAlign: 'center' }, children: title } },
          { type: 'div', props: { style: { fontSize: '24px', color: BRAND_COLORS.textMuted, textAlign: 'center' }, children: subtitle } },
        ],
      },
    },
  ], { subtitle: 'lumio.markets' })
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

    const pathParts = path.split('/').filter(Boolean)
    let card: any

    // NFT: /nft/:collection/:tokenId
    if (pathParts[0] === 'nft' && pathParts.length >= 3) {
      const collectionAddress = pathParts[1].toLowerCase()
      const tokenId = parseInt(pathParts[2])

      const [{ data: nftData }, { data: collData }] = await Promise.all([
        supabase.from('nft_metadata').select('name, image_url, price, is_listed').eq('collection_address', collectionAddress).eq('token_id', tokenId).maybeSingle(),
        supabase.from('external_collection_settings').select('collection_name').eq('contract_address', collectionAddress).maybeSingle(),
      ])

      card = nftCard({
        name: nftData?.name || `#${tokenId}`,
        collection: collData?.collection_name || formatAddress(collectionAddress),
        image: convertIpfsUrl(nftData?.image_url),
        price: nftData?.is_listed && nftData?.price ? String(nftData.price) : null,
      })
    }

    // Collection: /collection/:address
    else if (pathParts[0] === 'collection' && pathParts.length >= 2) {
      const addr = pathParts[1].toLowerCase()

      const [{ data: collData }, { data: floorData }, { count }] = await Promise.all([
        supabase.from('external_collection_settings').select('collection_name, profile_image').eq('contract_address', addr).maybeSingle(),
        supabase.from('external_marketplace_items').select('price').eq('collection_address', addr).eq('is_active', true).gt('price', 0).order('price', { ascending: true }).limit(1).maybeSingle(),
        supabase.from('nft_metadata').select('*', { count: 'exact', head: true }).eq('collection_address', addr),
      ])

      card = collectionCard({
        name: collData?.collection_name || formatAddress(addr),
        image: convertIpfsUrl(collData?.profile_image),
        floor: floorData?.price ? String(floorData.price) : null,
        items: count || null,
        volume: null,
      })
    }

    // Profile: /profile/:address
    else if (pathParts[0] === 'profile' && pathParts.length >= 2) {
      const wallet = pathParts[1].toLowerCase()

      const [{ data: userData }, { count: nftCount }] = await Promise.all([
        supabase.from('users').select('username, avatar_url, bio').eq('wallet_address', wallet).maybeSingle(),
        supabase.from('nft_metadata').select('*', { count: 'exact', head: true }).eq('owner_address', wallet),
      ])

      card = profileCard({
        name: userData?.username || formatAddress(wallet),
        avatar: userData?.avatar_url || null,
        nftCount: nftCount || null,
        bio: userData?.bio || null,
      })
    }

    // Launchpad project: /launchpad/project/:id
    else if (pathParts[0] === 'launchpad' && pathParts[1] === 'project' && pathParts.length >= 3) {
      const projectId = pathParts[2]

      const { data: project } = await supabase
        .from('launchpad_projects')
        .select('token_name, token_symbol, token_logo_url, raised_amount, hard_cap, status, participants_count')
        .eq('id', projectId)
        .maybeSingle()

      if (project) {
        card = launchpadCard({
          name: project.token_name,
          symbol: project.token_symbol,
          logo: project.token_logo_url,
          raised: project.raised_amount || 0,
          hardCap: project.hard_cap || 0,
          status: project.status || 'upcoming',
          participants: project.participants_count || 0,
        })
      } else {
        card = genericPageCard('Launchpad Project', 'Token presale on Gravity Network', '🚀')
      }
    }

    // Live mint: /live/:address
    else if (pathParts[0] === 'live' && pathParts.length >= 2) {
      const contractAddr = pathParts[1].toLowerCase()

      const { data: projectData } = await supabase
        .from('upcoming_projects')
        .select('title, image_url, mint_price, currency')
        .eq('contract_address', contractAddr)
        .maybeSingle()

      if (projectData) {
        card = liveMintCard({
          title: projectData.title,
          image: projectData.image_url || null,
          price: projectData.mint_price ? String(projectData.mint_price) : null,
          currency: projectData.currency || 'G',
        })
      } else {
        card = genericPageCard('Live Mint', 'Mint NFTs on Gravity Network', '🎨')
      }
    }

    // Generic pages
    else if (pathParts[0] === 'launchpad') {
      card = genericPageCard('Token Launchpad', 'Launch your token on Gravity Network', '🚀')
    } else if (pathParts[0] === 'swap') {
      card = genericPageCard('Swap', 'Trade tokens on Gravity Network', '🔄')
    } else if (pathParts[0] === 'rewards') {
      card = genericPageCard('Rewards', 'Earn LP points and unlock rewards', '🎁')
    } else if (pathParts[0] === 'guide') {
      card = genericPageCard('Guide', 'Learn how to use Lumio Marketplace', '📖')
    } else if (pathParts[0] === 'lumio-ai') {
      card = genericPageCard('Lumio AI', 'AI-powered tools on Gravity', '🤖')
    } else if (pathParts[0] === 'collections') {
      card = genericPageCard('Collections', 'Explore NFT collections on Gravity', '🖼')
    } else if (pathParts[0] === 'creators') {
      card = genericPageCard('Creators', 'Verified creators on Lumio', '✨')
    } else if (pathParts[0] === 'top-traders') {
      card = genericPageCard('Top Traders', 'Leaderboard of top NFT traders', '🏆')
    } else if (pathParts[0] === 'bootcamp') {
      card = genericPageCard('Bootcamp', 'Learn Web3 with Lumio Academy', '🎓')
    } else {
      card = genericPageCard('Lumio Marketplace', 'The NFT Marketplace on Gravity Network', '⚡')
    }

    // Load fonts
    const [font, fontBold] = await Promise.all([loadFont(), loadBoldFont()])

    // Generate SVG
    const svg = await satori(card, {
      width: WIDTH,
      height: HEIGHT,
      fonts: [
        { name: 'Inter', data: font, weight: 400, style: 'normal' },
        { name: 'Inter', data: fontBold, weight: 700, style: 'normal' },
      ],
    })

    // Convert SVG to PNG
    if (!wasmInitialized) {
      await init()
      wasmInitialized = true
    }

    const resvg = new Resvg(svg, {
      fitTo: { mode: 'width', value: WIDTH },
    })
    const pngData = resvg.render()
    const pngBuffer = pngData.asPng()

    return new Response(pngBuffer, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=86400, s-maxage=86400', // Cache for 24h
      },
    })
  } catch (error) {
    console.error('OG Image Error:', error)

    // Return a 1x1 transparent pixel on error
    const pixel = new Uint8Array([
      137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82,
      0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0, 31, 21, 196,
      137, 0, 0, 0, 10, 73, 68, 65, 84, 120, 156, 98, 0, 0, 0, 2,
      0, 1, 226, 33, 188, 51, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66,
      96, 130,
    ])

    return new Response(pixel, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'image/png',
      },
    })
  }
})
