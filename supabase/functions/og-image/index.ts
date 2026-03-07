import React from 'https://esm.sh/react@18.2.0'
import { ImageResponse } from 'https://deno.land/x/og_edge@0.0.6/mod.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const BRAND = {
  bg: '#0b0a09',
  card: '#1c1917',
  border: '#292524',
  accent: '#f59e0b',
  accentGlow: '#fbbf24',
  text: '#fafaf9',
  muted: '#a8a29e',
  green: '#22c55e',
  red: '#ef4444',
  blue: '#3b82f6',
}

function formatAddr(a: string): string {
  return a ? `${a.slice(0, 6)}...${a.slice(-4)}` : ''
}

function ipfs(url: string | null): string | undefined {
  if (!url) return undefined
  if (url.startsWith('ipfs://')) return url.replace('ipfs://', 'https://ipfs.io/ipfs/')
  return url
}

// Shared layout wrapper
function Layout({ children, subtitle }: { children: any; subtitle?: string }) {
  return (
    <div style={{
      width: '100%', height: '100%', display: 'flex', flexDirection: 'column',
      backgroundColor: BRAND.bg, padding: '48px', fontFamily: 'Inter, sans-serif',
      position: 'relative',
    }}>
      {/* Accent glow */}
      <div style={{
        position: 'absolute', top: '-200px', right: '-200px',
        width: '600px', height: '600px', borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(245,158,11,0.08), transparent 70%)',
      }} />
      {/* Content */}
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, zIndex: 1 }}>
        {children}
      </div>
      {/* Footer */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', zIndex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span style={{ fontSize: '24px', fontWeight: 700, color: BRAND.accent, letterSpacing: '2px' }}>LUMIO</span>
          <span style={{ fontSize: '16px', color: BRAND.muted }}>{subtitle || 'lumio.markets'}</span>
        </div>
        <span style={{ fontSize: '14px', color: BRAND.muted }}>Gravity Network</span>
      </div>
    </div>
  )
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column',
      backgroundColor: BRAND.card, border: `1px solid ${BRAND.border}`,
      borderRadius: '12px', padding: '16px 24px', gap: '4px',
    }}>
      <span style={{ fontSize: '14px', color: BRAND.muted }}>{label}</span>
      <span style={{ fontSize: '24px', fontWeight: 700, color: color || BRAND.text }}>{value}</span>
    </div>
  )
}

function ProgressBar({ percent }: { percent: number }) {
  const p = Math.min(100, Math.max(0, percent))
  return (
    <div style={{
      display: 'flex', width: '100%', height: '16px',
      backgroundColor: BRAND.card, borderRadius: '8px', overflow: 'hidden',
      border: `1px solid ${BRAND.border}`,
    }}>
      <div style={{
        width: `${p}%`, height: '100%',
        background: `linear-gradient(90deg, ${BRAND.accent}, ${BRAND.accentGlow})`,
        borderRadius: '8px',
      }} />
    </div>
  )
}

// Page templates
function NFTImage({ name, collection, image, price }: any) {
  return (
    <Layout subtitle="NFT Marketplace">
      <div style={{ display: 'flex', gap: '40px', flex: 1, alignItems: 'center' }}>
        {image ? (
          <img src={image} width={380} height={380} style={{ borderRadius: '20px', objectFit: 'cover', border: `2px solid ${BRAND.border}` }} />
        ) : (
          <div style={{ width: 380, height: 380, borderRadius: '20px', backgroundColor: BRAND.card, border: `2px solid ${BRAND.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '48px', color: BRAND.muted }}>NFT</div>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', flex: 1 }}>
          <span style={{ fontSize: '18px', color: BRAND.accent, textTransform: 'uppercase', letterSpacing: '2px' }}>{collection}</span>
          <span style={{ fontSize: '48px', fontWeight: 700, color: BRAND.text }}>{name}</span>
          {price && <span style={{ fontSize: '32px', fontWeight: 700, color: BRAND.accentGlow }}>{price} G</span>}
        </div>
      </div>
    </Layout>
  )
}

function CollectionImage({ name, image, floor, items }: any) {
  return (
    <Layout subtitle="NFT Collection">
      <div style={{ display: 'flex', gap: '40px', flex: 1, alignItems: 'center' }}>
        {image ? (
          <img src={image} width={280} height={280} style={{ borderRadius: '20px', objectFit: 'cover', border: `2px solid ${BRAND.border}` }} />
        ) : (
          <div style={{ width: 280, height: 280, borderRadius: '20px', backgroundColor: BRAND.card, border: `2px solid ${BRAND.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '64px', color: BRAND.muted }}>🖼</div>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', flex: 1 }}>
          <span style={{ fontSize: '16px', color: BRAND.accent, textTransform: 'uppercase', letterSpacing: '2px' }}>COLLECTION</span>
          <span style={{ fontSize: '44px', fontWeight: 700, color: BRAND.text }}>{name}</span>
          <div style={{ display: 'flex', gap: '16px' }}>
            {floor && <Stat label="Floor" value={`${floor} G`} color={BRAND.accentGlow} />}
            {items && <Stat label="Items" value={`${items}`} />}
          </div>
        </div>
      </div>
    </Layout>
  )
}

function ProfileImage({ name, avatar, nftCount, bio }: any) {
  return (
    <Layout subtitle="User Profile">
      <div style={{ display: 'flex', gap: '40px', flex: 1, alignItems: 'center' }}>
        {avatar ? (
          <img src={avatar} width={240} height={240} style={{ borderRadius: '50%', objectFit: 'cover', border: `3px solid ${BRAND.accent}` }} />
        ) : (
          <div style={{ width: 240, height: 240, borderRadius: '50%', backgroundColor: BRAND.card, border: `3px solid ${BRAND.accent}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '72px', color: BRAND.accent }}>{name.charAt(0).toUpperCase()}</div>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', flex: 1 }}>
          <span style={{ fontSize: '16px', color: BRAND.accent, textTransform: 'uppercase', letterSpacing: '2px' }}>PROFILE</span>
          <span style={{ fontSize: '48px', fontWeight: 700, color: BRAND.text }}>{name}</span>
          {bio && <span style={{ fontSize: '20px', color: BRAND.muted }}>{bio}</span>}
          {nftCount && <Stat label="NFTs Owned" value={`${nftCount}`} />}
        </div>
      </div>
    </Layout>
  )
}

function LaunchpadImage({ name, symbol, logo, raised, hardCap, status, participants }: any) {
  const pct = hardCap > 0 ? (raised / hardCap) * 100 : 0
  const statusColor = status === 'active' ? BRAND.green : status === 'upcoming' ? BRAND.blue : BRAND.muted
  return (
    <Layout subtitle="Token Launchpad">
      <div style={{ display: 'flex', gap: '40px', flex: 1, alignItems: 'center' }}>
        {logo ? (
          <img src={logo} width={200} height={200} style={{ borderRadius: '24px', objectFit: 'cover', border: `2px solid ${BRAND.border}` }} />
        ) : (
          <div style={{ width: 200, height: 200, borderRadius: '24px', backgroundColor: BRAND.card, border: `2px solid ${BRAND.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '48px', fontWeight: 700, color: BRAND.accent }}>{symbol.slice(0, 3)}</div>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '16px', color: BRAND.accent, textTransform: 'uppercase', letterSpacing: '2px' }}>LAUNCHPAD</span>
            <span style={{ fontSize: '14px', color: statusColor, backgroundColor: `${statusColor}20`, padding: '4px 12px', borderRadius: '6px', textTransform: 'uppercase', fontWeight: 700 }}>{status}</span>
          </div>
          <span style={{ fontSize: '42px', fontWeight: 700, color: BRAND.text }}>{name} (${symbol})</span>
          <ProgressBar percent={pct} />
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '16px', color: BRAND.muted }}>{raised.toLocaleString()} / {hardCap.toLocaleString()} G</span>
            <span style={{ fontSize: '16px', color: BRAND.accent, fontWeight: 700 }}>{pct.toFixed(1)}%</span>
          </div>
          <div style={{ display: 'flex', gap: '16px' }}>
            <Stat label="Participants" value={`${participants}`} />
          </div>
        </div>
      </div>
    </Layout>
  )
}

function LiveMintImage({ title, image, price, currency }: any) {
  return (
    <Layout subtitle="Live Minting">
      <div style={{ display: 'flex', gap: '40px', flex: 1, alignItems: 'center' }}>
        {image ? (
          <img src={image} width={340} height={340} style={{ borderRadius: '20px', objectFit: 'cover', border: `2px solid ${BRAND.border}` }} />
        ) : (
          <div style={{ width: 340, height: 340, borderRadius: '20px', backgroundColor: BRAND.card, border: `2px solid ${BRAND.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '64px', color: BRAND.muted }}>🎨</div>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: BRAND.green }} />
            <span style={{ fontSize: '16px', color: BRAND.green, textTransform: 'uppercase', letterSpacing: '2px', fontWeight: 700 }}>LIVE MINT</span>
          </div>
          <span style={{ fontSize: '48px', fontWeight: 700, color: BRAND.text }}>{title}</span>
          {price && <span style={{ fontSize: '32px', fontWeight: 700, color: BRAND.accentGlow }}>{price} {currency}</span>}
        </div>
      </div>
    </Layout>
  )
}

function GenericImage({ title, subtitle, emoji }: { title: string; subtitle: string; emoji: string }) {
  return (
    <Layout>
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, alignItems: 'center', justifyContent: 'center', gap: '24px' }}>
        <span style={{ fontSize: '80px' }}>{emoji}</span>
        <span style={{ fontSize: '56px', fontWeight: 700, color: BRAND.text, textAlign: 'center' }}>{title}</span>
        <span style={{ fontSize: '24px', color: BRAND.muted, textAlign: 'center' }}>{subtitle}</span>
      </div>
    </Layout>
  )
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

    const parts = path.split('/').filter(Boolean)
    let element: any

    // NFT: /nft/:collection/:tokenId
    if (parts[0] === 'nft' && parts.length >= 3) {
      const addr = parts[1].toLowerCase()
      const tid = parseInt(parts[2])
      const [{ data: nft }, { data: coll }] = await Promise.all([
        supabase.from('nft_metadata').select('name, image_url, price, is_listed').eq('collection_address', addr).eq('token_id', tid).maybeSingle(),
        supabase.from('external_collection_settings').select('collection_name').eq('contract_address', addr).maybeSingle(),
      ])
      element = <NFTImage name={nft?.name || `#${tid}`} collection={coll?.collection_name || formatAddr(addr)} image={ipfs(nft?.image_url)} price={nft?.is_listed && nft?.price ? String(nft.price) : null} />
    }
    // Collection: /collection/:address
    else if (parts[0] === 'collection' && parts.length >= 2) {
      const addr = parts[1].toLowerCase()
      const [{ data: coll }, { data: floor }, { count }] = await Promise.all([
        supabase.from('external_collection_settings').select('collection_name, profile_image').eq('contract_address', addr).maybeSingle(),
        supabase.from('external_marketplace_items').select('price').eq('collection_address', addr).eq('is_active', true).gt('price', 0).order('price', { ascending: true }).limit(1).maybeSingle(),
        supabase.from('nft_metadata').select('*', { count: 'exact', head: true }).eq('collection_address', addr),
      ])
      element = <CollectionImage name={coll?.collection_name || formatAddr(addr)} image={ipfs(coll?.profile_image)} floor={floor?.price ? String(floor.price) : null} items={count || null} />
    }
    // Profile: /profile/:address
    else if (parts[0] === 'profile' && parts.length >= 2) {
      const wallet = parts[1].toLowerCase()
      const [{ data: user }, { count }] = await Promise.all([
        supabase.from('users').select('username, avatar_url, bio').eq('wallet_address', wallet).maybeSingle(),
        supabase.from('nft_metadata').select('*', { count: 'exact', head: true }).eq('owner_address', wallet),
      ])
      element = <ProfileImage name={user?.username || formatAddr(wallet)} avatar={user?.avatar_url || null} nftCount={count || null} bio={user?.bio || null} />
    }
    // Launchpad project: /launchpad/project/:id
    else if (parts[0] === 'launchpad' && parts[1] === 'project' && parts.length >= 3) {
      const { data: proj } = await supabase.from('launchpad_projects').select('token_name, token_symbol, token_logo_url, raised_amount, hard_cap, status, participants_count').eq('id', parts[2]).maybeSingle()
      if (proj) {
        element = <LaunchpadImage name={proj.token_name} symbol={proj.token_symbol} logo={proj.token_logo_url} raised={proj.raised_amount || 0} hardCap={proj.hard_cap || 0} status={proj.status || 'upcoming'} participants={proj.participants_count || 0} />
      } else {
        element = <GenericImage title="Launchpad Project" subtitle="Token presale on Gravity Network" emoji="🚀" />
      }
    }
    // Live: /live/:address
    else if (parts[0] === 'live' && parts.length >= 2) {
      const { data: proj } = await supabase.from('upcoming_projects').select('title, image_url, mint_price, currency').eq('contract_address', parts[1].toLowerCase()).maybeSingle()
      if (proj) {
        element = <LiveMintImage title={proj.title} image={proj.image_url} price={proj.mint_price ? String(proj.mint_price) : null} currency={proj.currency || 'G'} />
      } else {
        element = <GenericImage title="Live Mint" subtitle="Mint NFTs on Gravity Network" emoji="🎨" />
      }
    }
    // Generic pages
    else if (parts[0] === 'launchpad') { element = <GenericImage title="Token Launchpad" subtitle="Launch your token on Gravity Network" emoji="🚀" /> }
    else if (parts[0] === 'swap') { element = <GenericImage title="Swap" subtitle="Trade tokens on Gravity Network" emoji="🔄" /> }
    else if (parts[0] === 'rewards') { element = <GenericImage title="Rewards" subtitle="Earn LP points and unlock rewards" emoji="🎁" /> }
    else if (parts[0] === 'guide') { element = <GenericImage title="Guide" subtitle="Learn how to use Lumio Marketplace" emoji="📖" /> }
    else if (parts[0] === 'lumio-ai') { element = <GenericImage title="Lumio AI" subtitle="AI-powered tools on Gravity" emoji="🤖" /> }
    else if (parts[0] === 'collections') { element = <GenericImage title="Collections" subtitle="Explore NFT collections on Gravity" emoji="🖼" /> }
    else if (parts[0] === 'creators') { element = <GenericImage title="Creators" subtitle="Verified creators on Lumio" emoji="✨" /> }
    else if (parts[0] === 'top-traders') { element = <GenericImage title="Top Traders" subtitle="Leaderboard of top NFT traders" emoji="🏆" /> }
    else if (parts[0] === 'bootcamp') { element = <GenericImage title="Bootcamp" subtitle="Learn Web3 with Lumio Academy" emoji="🎓" /> }
    else { element = <GenericImage title="Lumio Marketplace" subtitle="The NFT Marketplace on Gravity Network" emoji="⚡" /> }

    const response = new ImageResponse(element, {
      width: 1200,
      height: 630,
    })

    // Add CORS and cache headers
    const headers = new Headers(response.headers)
    headers.set('Access-Control-Allow-Origin', '*')
    headers.set('Cache-Control', 'public, max-age=86400, s-maxage=86400')

    return new Response(response.body, {
      status: response.status,
      headers,
    })
  } catch (error) {
    console.error('OG Image Error:', error)

    // Fallback: return a simple generic image
    try {
      const fallback = new ImageResponse(
        <GenericImage title="Lumio Marketplace" subtitle="The NFT Marketplace on Gravity Network" emoji="⚡" />,
        { width: 1200, height: 630 }
      )
      const headers = new Headers(fallback.headers)
      headers.set('Access-Control-Allow-Origin', '*')
      return new Response(fallback.body, { status: 200, headers })
    } catch {
      // Ultimate fallback: 1x1 transparent pixel
      return new Response(
        new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,1,0,0,0,1,8,6,0,0,0,31,21,196,137,0,0,0,10,73,68,65,84,120,156,98,0,0,0,2,0,1,226,33,188,51,0,0,0,0,73,69,78,68,174,66,96,130]),
        { headers: { ...corsHeaders, 'Content-Type': 'image/png' } }
      )
    }
  }
})
