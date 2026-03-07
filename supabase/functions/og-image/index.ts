import React from 'https://esm.sh/react@18.2.0'
import { ImageResponse } from 'https://deno.land/x/og_edge@0.0.6/mod.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const h = React.createElement

const B = {
  bg: '#0b0a09', card: '#1c1917', border: '#292524',
  accent: '#f59e0b', glow: '#fbbf24', text: '#fafaf9',
  muted: '#a8a29e', green: '#22c55e', blue: '#3b82f6',
}

function fmtAddr(a: string) { return a ? `${a.slice(0, 6)}...${a.slice(-4)}` : '' }
function toIpfs(u: string | null) { return u?.startsWith('ipfs://') ? u.replace('ipfs://', 'https://ipfs.io/ipfs/') : u || undefined }

function layout(content: any, subtitle?: string) {
  return h('div', { style: { width: '100%', height: '100%', display: 'flex', flexDirection: 'column', backgroundColor: B.bg, padding: '48px', fontFamily: 'sans-serif', position: 'relative' } },
    // Glow
    h('div', { style: { position: 'absolute', top: '-200px', right: '-200px', width: '600px', height: '600px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(245,158,11,0.08), transparent 70%)' } }),
    // Content
    h('div', { style: { display: 'flex', flexDirection: 'column', flex: 1, zIndex: 1 } }, content),
    // Footer
    h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', zIndex: 1 } },
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '12px' } },
        h('span', { style: { fontSize: '24px', fontWeight: 700, color: B.accent, letterSpacing: '2px' } }, 'LUMIO'),
        h('span', { style: { fontSize: '16px', color: B.muted } }, subtitle || 'lumio.markets'),
      ),
      h('span', { style: { fontSize: '14px', color: B.muted } }, 'Gravity Network'),
    ),
  )
}

function stat(label: string, value: string, color?: string) {
  return h('div', { style: { display: 'flex', flexDirection: 'column', backgroundColor: B.card, border: `1px solid ${B.border}`, borderRadius: '12px', padding: '16px 24px', gap: '4px' } },
    h('span', { style: { fontSize: '14px', color: B.muted } }, label),
    h('span', { style: { fontSize: '24px', fontWeight: 700, color: color || B.text } }, value),
  )
}

function progressBar(pct: number) {
  const p = Math.min(100, Math.max(0, pct))
  return h('div', { style: { display: 'flex', width: '100%', height: '16px', backgroundColor: B.card, borderRadius: '8px', overflow: 'hidden', border: `1px solid ${B.border}` } },
    h('div', { style: { width: `${p}%`, height: '100%', background: `linear-gradient(90deg, ${B.accent}, ${B.glow})`, borderRadius: '8px' } }),
  )
}

function imgOrPlaceholder(src: string | undefined | null, w: number, ht: number, radius: string, placeholder: string) {
  if (src) {
    return h('img', { src, width: w, height: ht, style: { borderRadius: radius, objectFit: 'cover', border: `2px solid ${B.border}` } })
  }
  return h('div', { style: { width: w, height: ht, borderRadius: radius, backgroundColor: B.card, border: `2px solid ${B.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '48px', color: B.muted } }, placeholder)
}

function nftCard(d: { name: string; collection: string; image?: string; price?: string }) {
  return layout(
    h('div', { style: { display: 'flex', gap: '40px', flex: 1, alignItems: 'center' } },
      imgOrPlaceholder(d.image, 380, 380, '20px', 'NFT'),
      h('div', { style: { display: 'flex', flexDirection: 'column', gap: '16px', flex: 1 } },
        h('span', { style: { fontSize: '18px', color: B.accent, textTransform: 'uppercase', letterSpacing: '2px' } }, d.collection),
        h('span', { style: { fontSize: '48px', fontWeight: 700, color: B.text } }, d.name),
        d.price ? h('span', { style: { fontSize: '32px', fontWeight: 700, color: B.glow } }, `${d.price} G`) : null,
      ),
    ), 'NFT Marketplace'
  )
}

function collCard(d: { name: string; image?: string; floor?: string; items?: number }) {
  return layout(
    h('div', { style: { display: 'flex', gap: '40px', flex: 1, alignItems: 'center' } },
      imgOrPlaceholder(d.image, 280, 280, '20px', '🖼'),
      h('div', { style: { display: 'flex', flexDirection: 'column', gap: '20px', flex: 1 } },
        h('span', { style: { fontSize: '16px', color: B.accent, textTransform: 'uppercase', letterSpacing: '2px' } }, 'COLLECTION'),
        h('span', { style: { fontSize: '44px', fontWeight: 700, color: B.text } }, d.name),
        h('div', { style: { display: 'flex', gap: '16px' } },
          d.floor ? stat('Floor', `${d.floor} G`, B.glow) : null,
          d.items ? stat('Items', `${d.items}`) : null,
        ),
      ),
    ), 'NFT Collection'
  )
}

function profileCard(d: { name: string; avatar?: string; nftCount?: number; bio?: string }) {
  const avatarEl = d.avatar
    ? h('img', { src: d.avatar, width: 240, height: 240, style: { borderRadius: '50%', objectFit: 'cover', border: `3px solid ${B.accent}` } })
    : h('div', { style: { width: 240, height: 240, borderRadius: '50%', backgroundColor: B.card, border: `3px solid ${B.accent}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '72px', color: B.accent } }, d.name.charAt(0).toUpperCase())

  return layout(
    h('div', { style: { display: 'flex', gap: '40px', flex: 1, alignItems: 'center' } },
      avatarEl,
      h('div', { style: { display: 'flex', flexDirection: 'column', gap: '16px', flex: 1 } },
        h('span', { style: { fontSize: '16px', color: B.accent, textTransform: 'uppercase', letterSpacing: '2px' } }, 'PROFILE'),
        h('span', { style: { fontSize: '48px', fontWeight: 700, color: B.text } }, d.name),
        d.bio ? h('span', { style: { fontSize: '20px', color: B.muted } }, d.bio) : null,
        d.nftCount ? stat('NFTs Owned', `${d.nftCount}`) : null,
      ),
    ), 'User Profile'
  )
}

function launchCard(d: { name: string; symbol: string; logo?: string; raised: number; hardCap: number; status: string; participants: number }) {
  const pct = d.hardCap > 0 ? (d.raised / d.hardCap) * 100 : 0
  const sc = d.status === 'active' ? B.green : d.status === 'upcoming' ? B.blue : B.muted

  return layout(
    h('div', { style: { display: 'flex', gap: '40px', flex: 1, alignItems: 'center' } },
      imgOrPlaceholder(d.logo, 200, 200, '24px', d.symbol.slice(0, 3)),
      h('div', { style: { display: 'flex', flexDirection: 'column', gap: '16px', flex: 1 } },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: '12px' } },
          h('span', { style: { fontSize: '16px', color: B.accent, textTransform: 'uppercase', letterSpacing: '2px' } }, 'LAUNCHPAD'),
          h('span', { style: { fontSize: '14px', color: sc, backgroundColor: `${sc}20`, padding: '4px 12px', borderRadius: '6px', textTransform: 'uppercase', fontWeight: 700 } }, d.status),
        ),
        h('span', { style: { fontSize: '42px', fontWeight: 700, color: B.text } }, `${d.name} ($${d.symbol})`),
        progressBar(pct),
        h('div', { style: { display: 'flex', justifyContent: 'space-between' } },
          h('span', { style: { fontSize: '16px', color: B.muted } }, `${d.raised.toLocaleString()} / ${d.hardCap.toLocaleString()} G`),
          h('span', { style: { fontSize: '16px', color: B.accent, fontWeight: 700 } }, `${pct.toFixed(1)}%`),
        ),
        h('div', { style: { display: 'flex', gap: '16px' } }, stat('Participants', `${d.participants}`)),
      ),
    ), 'Token Launchpad'
  )
}

function liveCard(d: { title: string; image?: string; price?: string; currency: string }) {
  return layout(
    h('div', { style: { display: 'flex', gap: '40px', flex: 1, alignItems: 'center' } },
      imgOrPlaceholder(d.image, 340, 340, '20px', '🎨'),
      h('div', { style: { display: 'flex', flexDirection: 'column', gap: '20px', flex: 1 } },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } },
          h('div', { style: { width: '12px', height: '12px', borderRadius: '50%', backgroundColor: B.green } }),
          h('span', { style: { fontSize: '16px', color: B.green, textTransform: 'uppercase', letterSpacing: '2px', fontWeight: 700 } }, 'LIVE MINT'),
        ),
        h('span', { style: { fontSize: '48px', fontWeight: 700, color: B.text } }, d.title),
        d.price ? h('span', { style: { fontSize: '32px', fontWeight: 700, color: B.glow } }, `${d.price} ${d.currency}`) : null,
      ),
    ), 'Live Minting'
  )
}

function genericCard(title: string, subtitle: string, emoji: string) {
  return layout(
    h('div', { style: { display: 'flex', flexDirection: 'column', flex: 1, alignItems: 'center', justifyContent: 'center', gap: '24px' } },
      h('span', { style: { fontSize: '80px' } }, emoji),
      h('span', { style: { fontSize: '56px', fontWeight: 700, color: B.text, textAlign: 'center' } }, title),
      h('span', { style: { fontSize: '24px', color: B.muted, textAlign: 'center' } }, subtitle),
    )
  )
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const url = new URL(req.url)
    const path = url.searchParams.get('path') || '/'
    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const parts = path.split('/').filter(Boolean)

    let el: any

    if (parts[0] === 'nft' && parts.length >= 3) {
      const addr = parts[1].toLowerCase(), tid = parseInt(parts[2])
      const [{ data: nft }, { data: coll }] = await Promise.all([
        supabase.from('nft_metadata').select('name, image_url, price, is_listed').eq('collection_address', addr).eq('token_id', tid).maybeSingle(),
        supabase.from('external_collection_settings').select('collection_name').eq('contract_address', addr).maybeSingle(),
      ])
      el = nftCard({ name: nft?.name || `#${tid}`, collection: coll?.collection_name || fmtAddr(addr), image: toIpfs(nft?.image_url), price: nft?.is_listed && nft?.price ? String(nft.price) : undefined })
    }
    else if (parts[0] === 'collection' && parts.length >= 2) {
      const addr = parts[1].toLowerCase()
      const [{ data: coll }, { data: floor }, { count }] = await Promise.all([
        supabase.from('external_collection_settings').select('collection_name, profile_image').eq('contract_address', addr).maybeSingle(),
        supabase.from('external_marketplace_items').select('price').eq('collection_address', addr).eq('is_active', true).gt('price', 0).order('price', { ascending: true }).limit(1).maybeSingle(),
        supabase.from('nft_metadata').select('*', { count: 'exact', head: true }).eq('collection_address', addr),
      ])
      el = collCard({ name: coll?.collection_name || fmtAddr(addr), image: toIpfs(coll?.profile_image), floor: floor?.price ? String(floor.price) : undefined, items: count || undefined })
    }
    else if (parts[0] === 'profile' && parts.length >= 2) {
      const w = parts[1].toLowerCase()
      const [{ data: user }, { count }] = await Promise.all([
        supabase.from('users').select('username, avatar_url, bio').eq('wallet_address', w).maybeSingle(),
        supabase.from('nft_metadata').select('*', { count: 'exact', head: true }).eq('owner_address', w),
      ])
      el = profileCard({ name: user?.username || fmtAddr(w), avatar: user?.avatar_url || undefined, nftCount: count || undefined, bio: user?.bio || undefined })
    }
    else if (parts[0] === 'launchpad' && parts[1] === 'project' && parts.length >= 3) {
      const { data: p } = await supabase.from('launchpad_projects').select('token_name, token_symbol, token_logo_url, raised_amount, hard_cap, status, participants_count').eq('id', parts[2]).maybeSingle()
      el = p ? launchCard({ name: p.token_name, symbol: p.token_symbol, logo: p.token_logo_url || undefined, raised: p.raised_amount || 0, hardCap: p.hard_cap || 0, status: p.status || 'upcoming', participants: p.participants_count || 0 })
        : genericCard('Launchpad Project', 'Token presale on Gravity Network', '🚀')
    }
    else if (parts[0] === 'live' && parts.length >= 2) {
      const { data: p } = await supabase.from('upcoming_projects').select('title, image_url, mint_price, currency').eq('contract_address', parts[1].toLowerCase()).maybeSingle()
      el = p ? liveCard({ title: p.title, image: p.image_url || undefined, price: p.mint_price ? String(p.mint_price) : undefined, currency: p.currency || 'G' })
        : genericCard('Live Mint', 'Mint NFTs on Gravity Network', '🎨')
    }
    else if (parts[0] === 'launchpad') { el = genericCard('Token Launchpad', 'Launch your token on Gravity Network', '🚀') }
    else if (parts[0] === 'swap') { el = genericCard('Swap', 'Trade tokens on Gravity Network', '🔄') }
    else if (parts[0] === 'rewards') { el = genericCard('Rewards', 'Earn LP points and unlock rewards', '🎁') }
    else if (parts[0] === 'guide') { el = genericCard('Guide', 'Learn how to use Lumio Marketplace', '📖') }
    else if (parts[0] === 'lumio-ai') { el = genericCard('Lumio AI', 'AI-powered tools on Gravity', '🤖') }
    else if (parts[0] === 'collections') { el = genericCard('Collections', 'Explore NFT collections on Gravity', '🖼') }
    else if (parts[0] === 'creators') { el = genericCard('Creators', 'Verified creators on Lumio', '✨') }
    else if (parts[0] === 'top-traders') { el = genericCard('Top Traders', 'Leaderboard of top NFT traders', '🏆') }
    else if (parts[0] === 'bootcamp') { el = genericCard('Bootcamp', 'Learn Web3 with Lumio Academy', '🎓') }
    else { el = genericCard('Lumio Marketplace', 'The NFT Marketplace on Gravity Network', '⚡') }

    const resp = new ImageResponse(el, { width: 1200, height: 630 })
    const headers = new Headers(resp.headers)
    headers.set('Access-Control-Allow-Origin', '*')
    headers.set('Cache-Control', 'public, max-age=86400, s-maxage=86400')
    return new Response(resp.body, { status: resp.status, headers })

  } catch (error) {
    console.error('OG Image Error:', error)
    try {
      const fb = new ImageResponse(genericCard('Lumio Marketplace', 'The NFT Marketplace on Gravity Network', '⚡'), { width: 1200, height: 630 })
      const headers = new Headers(fb.headers)
      headers.set('Access-Control-Allow-Origin', '*')
      return new Response(fb.body, { status: 200, headers })
    } catch {
      return new Response(
        new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,1,0,0,0,1,8,6,0,0,0,31,21,196,137,0,0,0,10,73,68,65,84,120,156,98,0,0,0,2,0,1,226,33,188,51,0,0,0,0,73,69,78,68,174,66,96,130]),
        { headers: { ...corsHeaders, 'Content-Type': 'image/png' } }
      )
    }
  }
})
