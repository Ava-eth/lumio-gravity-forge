/**
 * Generate shareable links with OG meta tags for social media previews
 * These links use the og-meta edge function to serve proper meta tags to crawlers
 */

const SUPABASE_PROJECT_ID = 'qgpfqigfgnlexepgkncd';
const OG_META_URL = `https://${SUPABASE_PROJECT_ID}.supabase.co/functions/v1/og-meta`;

export type ShareLinkType = 'nft' | 'collection' | 'profile' | 'live';

interface ShareLinkOptions {
  type: ShareLinkType;
  collectionAddress?: string;
  tokenId?: string | number;
  walletAddress?: string;
  contractAddress?: string;
}

/**
 * Generate a shareable link that shows rich previews on Discord/Twitter/etc.
 */
export function generateShareLink(options: ShareLinkOptions): string {
  let path = '/';
  
  switch (options.type) {
    case 'nft':
      if (options.collectionAddress && options.tokenId !== undefined) {
        path = `/nft/${options.collectionAddress.toLowerCase()}/${options.tokenId}`;
      }
      break;
    case 'collection':
      if (options.collectionAddress) {
        path = `/collection/${options.collectionAddress.toLowerCase()}`;
      }
      break;
    case 'profile':
      if (options.walletAddress) {
        path = `/profile/${options.walletAddress.toLowerCase()}`;
      }
      break;
    case 'live':
      if (options.contractAddress) {
        path = `/live/${options.contractAddress.toLowerCase()}`;
      }
      break;
  }
  
  return `${OG_META_URL}?path=${encodeURIComponent(path)}`;
}

/**
 * Copy a shareable link to clipboard with toast notification
 */
export async function copyShareLink(
  options: ShareLinkOptions,
  toast: (options: { title: string; description: string }) => void
): Promise<void> {
  const shareUrl = generateShareLink(options);
  
  try {
    await navigator.clipboard.writeText(shareUrl);
    toast({
      title: "Share link copied!",
      description: "Link with preview copied to clipboard",
    });
  } catch (error) {
    console.error('Failed to copy share link:', error);
    toast({
      title: "Failed to copy",
      description: "Could not copy link to clipboard",
    });
  }
}

/**
 * Share using native share API or fallback to clipboard
 */
export async function shareWithPreview(
  options: ShareLinkOptions & { title?: string; description?: string },
  toast: (options: { title: string; description: string }) => void
): Promise<void> {
  const shareUrl = generateShareLink(options);
  
  // Try native share API first (mainly for mobile)
  if (navigator.share) {
    try {
      await navigator.share({
        title: options.title || 'Lumio NFT Marketplace',
        text: options.description || 'Check this out on Lumio Marketplace',
        url: shareUrl,
      });
      return;
    } catch (error) {
      // User cancelled or share failed, fall through to clipboard
      if ((error as Error).name === 'AbortError') {
        return; // User cancelled, don't show any toast
      }
    }
  }
  
  // Fallback to clipboard
  await copyShareLink(options, toast);
}
