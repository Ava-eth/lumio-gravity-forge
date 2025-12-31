# Open Graph Meta Tags Implementation Guide

## Overview

Implement rich link previews (like OpenSea) when Lumio links are shared on Discord, Twitter, Telegram, etc.

**Domain:** `https://lumio.markets`

**Goal:** When a user shares `https://lumio.markets/nft/0x.../123` on Discord, it should show:
- NFT image
- NFT name
- Collection name
- Description

---

## How It Works

Social media crawlers (Discord, Twitter, etc.) don't execute JavaScript. They only read HTML meta tags. Since Lumio is a React SPA, we need a Cloudflare Worker to intercept crawler requests and return custom HTML with OG tags.

```
User shares link → Discord bot fetches URL → Worker detects crawler → Returns OG HTML
                                           → Normal user → Proxy to lumio.markets
```

---

## Crawler Detection

Detect crawlers by User-Agent:

```javascript
const CRAWLER_USER_AGENTS = [
  'discordbot',
  'twitterbot', 
  'facebookexternalhit',
  'linkedinbot',
  'slackbot',
  'telegrambot',
  'whatsapp',
  'pinterest',
  'redditbot'
];

function isCrawler(userAgent) {
  return CRAWLER_USER_AGENTS.some(bot => 
    userAgent.toLowerCase().includes(bot)
  );
}
```

---

## Routes to Handle

### 1. NFT Page: `/nft/{collection}/{tokenId}`

**URL Pattern:** `https://lumio.markets/nft/0x74316de712d9db0eb8c2f247ff7689154def6c7b/33`

**Data Source:** `nft_metadata` table + `user_contracts` table

**Query:**
```sql
-- Get NFT data
SELECT name, description, image_url, collection_address
FROM nft_metadata
WHERE collection_address = '{collection}' AND token_id = {tokenId}
LIMIT 1;

-- Get collection name
SELECT contract_name
FROM user_contracts
WHERE contract_address = '{collection}'
LIMIT 1;

-- If not in user_contracts, check external_collections
SELECT name as contract_name
FROM external_collections
WHERE contract_address = '{collection}'
LIMIT 1;
```

**OG Tags to Generate:**
```html
<meta property="og:title" content="{nft.name} - {collection.name} | Lumio" />
<meta property="og:description" content="{nft.description}" />
<meta property="og:image" content="{nft.image_url}" />
<meta property="og:url" content="https://lumio.markets/nft/{collection}/{tokenId}" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="Lumio Marketplace" />

<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="{nft.name}" />
<meta name="twitter:description" content="{nft.description}" />
<meta name="twitter:image" content="{nft.image_url}" />

<meta name="theme-color" content="#F97316" />
```

---

### 2. Collection Page: `/collection/{address}`

**URL Pattern:** `https://lumio.markets/collection/0x74316de712d9db0eb8c2f247ff7689154def6c7b`

**Data Source:** `user_contracts` table OR `external_collections` table

**Query:**
```sql
-- Try factory collections first
SELECT contract_name, display_image, total_minted, max_supply
FROM user_contracts
WHERE contract_address = '{address}'
LIMIT 1;

-- If not found, try external collections
SELECT name as contract_name, image_url as display_image, total_supply as total_minted
FROM external_collections
WHERE contract_address = '{address}'
LIMIT 1;
```

**OG Tags to Generate:**
```html
<meta property="og:title" content="{collection.contract_name} | Lumio Marketplace" />
<meta property="og:description" content="{total_minted} NFTs • View collection on Lumio Marketplace" />
<meta property="og:image" content="{collection.display_image}" />
<meta property="og:url" content="https://lumio.markets/collection/{address}" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="Lumio Marketplace" />

<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="{collection.contract_name}" />
<meta name="twitter:description" content="{total_minted} NFTs • View collection on Lumio Marketplace" />
<meta name="twitter:image" content="{collection.display_image}" />

<meta name="theme-color" content="#F97316" />
```

---

### 3. User Profile: `/profile/{address}`

**URL Pattern:** `https://lumio.markets/profile/0xb38d03ec41c4381aa8df782903901ef1146dada7`

**Data Source:** `users` table

**Query:**
```sql
SELECT username, bio, avatar_url
FROM users
WHERE wallet_address = '{address}'
LIMIT 1;
```

**OG Tags to Generate:**
```html
<meta property="og:title" content="{username || truncatedAddress} | Lumio" />
<meta property="og:description" content="{bio || 'View profile on Lumio Marketplace'}" />
<meta property="og:image" content="{avatar_url || default_avatar}" />
<meta property="og:url" content="https://lumio.markets/profile/{address}" />
```

---

## Full Worker Code Example

```typescript
import { createClient } from '@supabase/supabase-js';

interface Env {
  SUPABASE_URL: string;
  SUPABASE_SERVICE_KEY: string;
}

const CRAWLER_REGEX = /discordbot|twitterbot|facebookexternalhit|linkedinbot|slackbot|telegrambot|whatsapp|pinterest|redditbot/i;

const DEFAULT_IMAGE = 'https://lumio.markets/og-default.png';
const THEME_COLOR = '#F97316';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const userAgent = request.headers.get('user-agent') || '';
    
    // Only intercept for crawlers
    if (!CRAWLER_REGEX.test(userAgent)) {
      // Proxy to origin for normal users
      return fetch(request);
    }
    
    const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_KEY);
    const path = url.pathname;
    
    // NFT page: /nft/{collection}/{tokenId}
    const nftMatch = path.match(/^\/nft\/([^/]+)\/(\d+)$/);
    if (nftMatch) {
      const [, collection, tokenId] = nftMatch;
      return generateNFTPage(supabase, collection.toLowerCase(), tokenId);
    }
    
    // Collection page: /collection/{address}
    const collectionMatch = path.match(/^\/collection\/([^/]+)$/);
    if (collectionMatch) {
      const [, address] = collectionMatch;
      return generateCollectionPage(supabase, address.toLowerCase());
    }
    
    // Profile page: /profile/{address}
    const profileMatch = path.match(/^\/profile\/([^/]+)$/);
    if (profileMatch) {
      const [, address] = profileMatch;
      return generateProfilePage(supabase, address.toLowerCase());
    }
    
    // Default - proxy to origin
    return fetch(request);
  }
};

async function generateNFTPage(supabase: any, collection: string, tokenId: string) {
  // Fetch NFT metadata
  const { data: nft } = await supabase
    .from('nft_metadata')
    .select('name, description, image_url')
    .eq('collection_address', collection)
    .eq('token_id', parseInt(tokenId))
    .maybeSingle();
  
  // Fetch collection name (try factory first, then external)
  let collectionName = 'Lumio Collection';
  
  const { data: factoryCollection } = await supabase
    .from('user_contracts')
    .select('contract_name')
    .eq('contract_address', collection)
    .maybeSingle();
  
  if (factoryCollection?.contract_name) {
    collectionName = factoryCollection.contract_name;
  } else {
    const { data: externalCollection } = await supabase
      .from('external_collections')
      .select('name')
      .eq('contract_address', collection)
      .maybeSingle();
    
    if (externalCollection?.name) {
      collectionName = externalCollection.name;
    }
  }
  
  const title = nft?.name || `NFT #${tokenId}`;
  const description = truncate(nft?.description || `View this NFT on Lumio Marketplace`, 200);
  const image = nft?.image_url || DEFAULT_IMAGE;
  const pageUrl = `https://lumio.markets/nft/${collection}/${tokenId}`;
  
  return new Response(generateHTML({
    title: `${title} - ${collectionName} | Lumio`,
    description,
    image,
    url: pageUrl,
    redirectUrl: pageUrl
  }), {
    headers: { 'Content-Type': 'text/html; charset=utf-8' }
  });
}

async function generateCollectionPage(supabase: any, address: string) {
  // Try factory collection first
  let collection: any = null;
  
  const { data: factoryCollection } = await supabase
    .from('user_contracts')
    .select('contract_name, display_image, total_minted, max_supply')
    .eq('contract_address', address)
    .maybeSingle();
  
  if (factoryCollection) {
    collection = {
      name: factoryCollection.contract_name,
      image: factoryCollection.display_image,
      stats: `${factoryCollection.total_minted || 0}${factoryCollection.max_supply ? `/${factoryCollection.max_supply}` : ''} minted`
    };
  } else {
    const { data: externalCollection } = await supabase
      .from('external_collections')
      .select('name, image_url, total_supply')
      .eq('contract_address', address)
      .maybeSingle();
    
    if (externalCollection) {
      collection = {
        name: externalCollection.name,
        image: externalCollection.image_url,
        stats: `${externalCollection.total_supply || '?'} NFTs`
      };
    }
  }
  
  const title = collection?.name || 'Collection';
  const description = `${collection?.stats || ''} • View collection on Lumio Marketplace`;
  const image = collection?.image || DEFAULT_IMAGE;
  const pageUrl = `https://lumio.markets/collection/${address}`;
  
  return new Response(generateHTML({
    title: `${title} | Lumio Marketplace`,
    description,
    image,
    url: pageUrl,
    redirectUrl: pageUrl
  }), {
    headers: { 'Content-Type': 'text/html; charset=utf-8' }
  });
}

async function generateProfilePage(supabase: any, address: string) {
  const { data: user } = await supabase
    .from('users')
    .select('username, bio, avatar_url')
    .eq('wallet_address', address)
    .maybeSingle();
  
  const displayName = user?.username || `${address.slice(0, 6)}...${address.slice(-4)}`;
  const description = user?.bio || 'View profile on Lumio Marketplace';
  const image = user?.avatar_url || DEFAULT_IMAGE;
  const pageUrl = `https://lumio.markets/profile/${address}`;
  
  return new Response(generateHTML({
    title: `${displayName} | Lumio`,
    description,
    image,
    url: pageUrl,
    redirectUrl: pageUrl
  }), {
    headers: { 'Content-Type': 'text/html; charset=utf-8' }
  });
}

function generateHTML(meta: {
  title: string;
  description: string;
  image: string;
  url: string;
  redirectUrl: string;
}) {
  // Escape HTML entities
  const escape = (str: string) => str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
  
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${escape(meta.title)}</title>
  
  <!-- Open Graph -->
  <meta property="og:title" content="${escape(meta.title)}" />
  <meta property="og:description" content="${escape(meta.description)}" />
  <meta property="og:image" content="${escape(meta.image)}" />
  <meta property="og:url" content="${escape(meta.url)}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Lumio Marketplace" />
  
  <!-- Twitter Card -->
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escape(meta.title)}" />
  <meta name="twitter:description" content="${escape(meta.description)}" />
  <meta name="twitter:image" content="${escape(meta.image)}" />
  
  <!-- Theme -->
  <meta name="theme-color" content="${THEME_COLOR}" />
  
  <!-- Redirect for browsers -->
  <meta http-equiv="refresh" content="0;url=${escape(meta.redirectUrl)}" />
</head>
<body>
  <p>Redirecting to <a href="${escape(meta.redirectUrl)}">${escape(meta.redirectUrl)}</a></p>
  <script>window.location.href = "${meta.redirectUrl}";</script>
</body>
</html>`;
}

function truncate(str: string, maxLength: number): string {
  if (str.length <= maxLength) return str;
  return str.slice(0, maxLength - 3) + '...';
}
```

---

## Environment Variables Required

| Variable | Description | Value |
|----------|-------------|-------|
| `SUPABASE_URL` | Supabase project URL | `https://qgpfqigfgnlexepgkncd.supabase.co` |
| `SUPABASE_SERVICE_KEY` | Service role key (NOT anon key) | Get from Supabase Dashboard → Settings → API → `service_role` key |

**Important:** Use the **service_role** key, NOT the anon key. The service_role key bypasses Row Level Security (RLS) which is needed for the Worker to query all data.

**Where to find service_role key:**
1. Go to https://supabase.com/dashboard/project/qgpfqigfgnlexepgkncd
2. Settings → API
3. Copy the `service_role` key (under "Project API keys")

**Note:** Never expose the service_role key in frontend code. It's safe in Cloudflare Worker secrets.

---

## Database Tables Reference

### `nft_metadata`
| Column | Type | Description |
|--------|------|-------------|
| `collection_address` | text | NFT contract address (lowercase) |
| `token_id` | integer | Token ID |
| `name` | text | NFT name |
| `description` | text | NFT description |
| `image_url` | text | Image URL (IPFS, R2, etc.) |

### `user_contracts` (Factory Collections)
| Column | Type | Description |
|--------|------|-------------|
| `contract_address` | text | Collection contract address (lowercase) |
| `contract_name` | text | Collection name |
| `display_image` | text | Collection banner/image |
| `total_minted` | integer | Number of NFTs minted |
| `max_supply` | integer | Maximum supply |

### `external_collections` (Imported Collections)
| Column | Type | Description |
|--------|------|-------------|
| `contract_address` | text | Collection contract address (lowercase) |
| `name` | text | Collection name |
| `image_url` | text | Collection image |
| `total_supply` | integer | Total supply |

### `users`
| Column | Type | Description |
|--------|------|-------------|
| `wallet_address` | text | User wallet address (lowercase) |
| `username` | text | Display name |
| `bio` | text | User bio |
| `avatar_url` | text | Profile picture URL |

---

## Deployment Steps

1. Add this code to existing Worker or create new Worker
2. Add environment secrets in Cloudflare dashboard:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_KEY`
3. **Route Configuration**: The Worker must sit in front of `lumio.markets`:
   - In Cloudflare dashboard → Workers → Your Worker → Triggers → Add Route
   - Route: `lumio.markets/*` 
   - Zone: `lumio.markets`
   - This makes ALL traffic to `lumio.markets` pass through the Worker first
4. For non-crawler requests, the Worker proxies to the origin (your actual site)
5. For crawler requests, the Worker returns custom OG HTML

**Note:** The Worker is a middleware/proxy, NOT a separate API. It intercepts requests to `lumio.markets`, checks if it's a crawler, and either returns OG HTML or passes the request through to your actual site.

---

## Testing

### Test with curl (simulating Discord bot):
```bash
# NFT page
curl -H "User-Agent: Discordbot/2.0" "https://lumio.markets/nft/0x74316de712d9db0eb8c2f247ff7689154def6c7b/33"

# Collection page
curl -H "User-Agent: Discordbot/2.0" "https://lumio.markets/collection/0x74316de712d9db0eb8c2f247ff7689154def6c7b"

# Profile page
curl -H "User-Agent: Discordbot/2.0" "https://lumio.markets/profile/0xb38d03ec41c4381aa8df782903901ef1146dada7"
```

### Validate OG tags:
- https://www.opengraph.xyz/
- https://cards-dev.twitter.com/validator
- https://developers.facebook.com/tools/debug/

---

## Default Fallback Image

Create a default OG image at `https://lumio.markets/og-default.png`:
- Size: 1200x630px (recommended for social media)
- Content: Lumio logo + "Lumio Marketplace" text
- Background: Dark with orange accent (#F97316)

---

## Notes

- All addresses should be **lowercase** when querying database
- Image URLs must be **absolute URLs** (not relative paths)
- Description should be **truncated to ~200 chars** for best display
- HTML entities must be **escaped** to prevent XSS
- Cache responses for 5-10 minutes to reduce DB load
