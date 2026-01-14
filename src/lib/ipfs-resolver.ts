/**
 * Unified IPFS/Decentralized Storage URL Resolver
 * Handles conversion of IPFS URLs to HTTP gateway URLs with fallback support
 */

// Gateway configuration - dweb.link as primary, consistent with Profile and MetadataFolderUpload
export const IPFS_GATEWAYS = [
  'https://dweb.link/ipfs/',
  'https://gateway.pinata.cloud/ipfs/',
  'https://ipfs.io/ipfs/',
];

export const ARWEAVE_GATEWAYS = [
  'https://arweave.net/',
];

// Known IPFS gateway patterns for normalization
const KNOWN_GATEWAY_PATTERNS = [
  /https?:\/\/dweb\.link\/ipfs\/(.+)/,
  /https?:\/\/gateway\.pinata\.cloud\/ipfs\/(.+)/,
  /https?:\/\/ipfs\.io\/ipfs\/(.+)/,
  /https?:\/\/cloudflare-ipfs\.com\/ipfs\/(.+)/,
  /https?:\/\/nftstorage\.link\/ipfs\/(.+)/,
  /https?:\/\/[^/]+\/ipfs\/(.+)/, // Generic IPFS gateway pattern
];

// Domains that have CORS issues and need proxying through image CDN
const CORS_BLOCKED_DOMAINS = [
  'ipfs.fuglys.art',
];

// Use a CORS proxy or image CDN for blocked domains
// wsrv.nl is a free image CDN that handles CORS: https://wsrv.nl/docs/
const IMAGE_PROXY_URL = 'https://wsrv.nl/?url=';

// Image size presets for performance optimization
export type ImageSize = 'thumb' | 'small' | 'medium' | 'large' | 'full';

export const IMAGE_SIZES: Record<ImageSize, number> = {
  thumb: 150,   // Grid thumbnails, list items
  small: 300,   // Small cards
  medium: 600,  // Detail modals, featured items
  large: 1200,  // Hero images, banners
  full: 0,      // Original size
};

export interface ResolverOptions {
  preferredGateway?: string;
  skipFallback?: boolean;
  size?: ImageSize;
  format?: 'webp' | 'jpeg' | 'png';
  quality?: number; // 1-100
}

/**
 * Check if a URL is from a CORS-blocked domain
 */
export function isCorsBlockedUrl(url: string): boolean {
  if (!url) return false;
  try {
    // Add https:// if URL doesn't have protocol
    const urlWithProtocol = url.startsWith('http') ? url : `https://${url}`;
    const urlObj = new URL(urlWithProtocol);
    return CORS_BLOCKED_DOMAINS.some(domain => urlObj.hostname === domain);
  } catch {
    // Fallback: check if domain is in the URL string
    return CORS_BLOCKED_DOMAINS.some(domain => url.includes(domain));
  }
}

/**
 * Proxy a URL through an image CDN to bypass CORS and optimize image
 */
export function proxyImageUrl(
  url: string, 
  options?: { size?: ImageSize; format?: 'webp' | 'jpeg' | 'png'; quality?: number }
): string {
  if (!url) return url;
  
  // Add https:// if URL doesn't have protocol
  const urlWithProtocol = url.startsWith('http') ? url : `https://${url}`;
  
  if (isCorsBlockedUrl(urlWithProtocol)) {
    const params = new URLSearchParams();
    params.set('url', urlWithProtocol);
    
    // Add size optimization
    if (options?.size && options.size !== 'full') {
      const width = IMAGE_SIZES[options.size];
      if (width > 0) {
        params.set('w', width.toString());
        params.set('fit', 'cover');
      }
    }
    
    // Add format conversion (WebP by default for performance)
    const format = options?.format || 'webp';
    params.set('output', format);
    
    // Add quality
    if (options?.quality) {
      params.set('q', options.quality.toString());
    }
    
    return `https://wsrv.nl/?${params.toString()}`;
  }
  return urlWithProtocol;
}

/**
 * Extract CID and path from any IPFS URL format
 */
export function extractCID(url: string): { cid: string; path: string } | null {
  if (!url) return null;

  // Handle ipfs:// protocol
  if (url.startsWith('ipfs://')) {
    const parts = url.replace('ipfs://', '').split('/');
    return {
      cid: parts[0],
      path: parts.slice(1).join('/'),
    };
  }

  // Handle /ipfs/ path
  if (url.includes('/ipfs/')) {
    const match = url.match(/\/ipfs\/([^/]+)(\/.*)?/);
    if (match) {
      return {
        cid: match[1],
        path: match[2]?.substring(1) || '',
      };
    }
  }

  return null;
}

/**
 * Check if a URL is any form of IPFS URL
 */
export function isIpfsUrl(url: string): boolean {
  if (!url) return false;
  return (
    url.startsWith('ipfs://') ||
    url.includes('/ipfs/') ||
    KNOWN_GATEWAY_PATTERNS.some((pattern) => pattern.test(url))
  );
}

/**
 * Optimize any image URL through wsrv.nl CDN
 * Resizes, converts format, and compresses images for faster loading
 */
export function optimizeImageUrl(
  url: string,
  options?: { size?: ImageSize; format?: 'webp' | 'jpeg' | 'png'; quality?: number }
): string {
  if (!url) return url;
  
  const params = new URLSearchParams();
  params.set('url', url);
  
  // Add size optimization
  if (options?.size && options.size !== 'full') {
    const width = IMAGE_SIZES[options.size];
    if (width > 0) {
      params.set('w', width.toString());
      params.set('fit', 'cover');
    }
  }
  
  // Add format conversion (WebP by default for 25-35% size reduction)
  const format = options?.format || 'webp';
  params.set('output', format);
  
  // Add quality (default 85 for good balance)
  const quality = options?.quality || 85;
  params.set('q', quality.toString());
  
  return `https://wsrv.nl/?${params.toString()}`;
}

/**
 * Resolve any IPFS/decentralized storage URL to HTTP gateway URL
 * Uses dweb.link as primary gateway for consistency
 * Optionally optimizes images via wsrv.nl CDN
 */
export function resolveUrl(
  url: string | null | undefined,
  options?: ResolverOptions
): string | null {
  if (!url) return null;

  // Handle data URIs - passthrough
  if (url.startsWith('data:')) return url;

  // Check for CORS-blocked domains first and proxy them
  if (isCorsBlockedUrl(url)) {
    return proxyImageUrl(url, options);
  }

  // Handle regular HTTP/HTTPS URLs that aren't IPFS gateways
  if ((url.startsWith('http://') || url.startsWith('https://')) && !isIpfsUrl(url)) {
    // Only optimize if it's from R2 or specific domains that need it
    const shouldOptimize = url.includes('r2.dev') || url.includes('supabase');
    if (shouldOptimize && (options?.size || options?.format)) {
      return optimizeImageUrl(url, options);
    }
    return url;
  }

  const preferredGateway = options?.preferredGateway || IPFS_GATEWAYS[0];

  // Handle ipfs:// protocol
  if (url.startsWith('ipfs://')) {
    const cidData = extractCID(url);
    if (cidData) {
      const fullPath = cidData.path ? `${cidData.cid}/${cidData.path}` : cidData.cid;
      const resolvedUrl = `${preferredGateway}${fullPath}`;
      
      // Optimize IPFS images if options provided
      if (options?.size || options?.format) {
        return optimizeImageUrl(resolvedUrl, options);
      }
      return resolvedUrl;
    }
  }

  // Handle /ipfs/ path
  if (url.startsWith('/ipfs/')) {
    const resolvedUrl = `https://dweb.link${url}`;
    if (options?.size || options?.format) {
      return optimizeImageUrl(resolvedUrl, options);
    }
    return resolvedUrl;
  }

  // Handle ar:// Arweave protocol
  if (url.startsWith('ar://')) {
    const txId = url.replace('ar://', '');
    return `${ARWEAVE_GATEWAYS[0]}${txId}`;
  }

  // Normalize existing IPFS gateway URLs to preferred gateway
  const cidData = extractCID(url);
  if (cidData) {
    const fullPath = cidData.path ? `${cidData.cid}/${cidData.path}` : cidData.cid;
    const resolvedUrl = `${preferredGateway}${fullPath}`;
    
    // Optimize IPFS images if options provided
    if (options?.size || options?.format) {
      return optimizeImageUrl(resolvedUrl, options);
    }
    return resolvedUrl;
  }

  // Return as-is for other URLs
  return url;
}

/**
 * Try multiple gateways with fallback (useful for critical metadata fetches)
 */
export async function resolveWithFallback(
  url: string,
  timeout: number = 5000
): Promise<string> {
  const cidData = extractCID(url);
  if (!cidData) {
    return url;
  }

  const fullPath = cidData.path ? `${cidData.cid}/${cidData.path}` : cidData.cid;

  for (const gateway of IPFS_GATEWAYS) {
    const gatewayUrl = `${gateway}${fullPath}`;
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);

      const response = await fetch(gatewayUrl, {
        method: 'HEAD',
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        return gatewayUrl;
      }
    } catch (error) {
      // Continue to next gateway
      continue;
    }
  }

  // If all gateways fail, return the first one
  return `${IPFS_GATEWAYS[0]}${fullPath}`;
}
