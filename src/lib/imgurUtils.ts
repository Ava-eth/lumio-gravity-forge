/**
 * Utility functions for handling Imgur URLs
 * Converts imgur.com URLs to i.imgur.com format to avoid CORS issues
 */

/**
 * Convert imgur.com URL to i.imgur.com direct image URL
 * @param url - The original image URL (possibly imgur.com)
 * @returns Converted URL (i.imgur.com) or original URL if not an Imgur link
 * 
 * @example
 * convertImgurUrl('https://imgur.com/jRPTsWn') 
 * // Returns: 'https://i.imgur.com/jRPTsWn.png'
 * 
 * convertImgurUrl('https://imgur.com/jRPTsWn.png')
 * // Returns: 'https://i.imgur.com/jRPTsWn.png'
 * 
 * convertImgurUrl('https://i.imgur.com/jRPTsWn.png')
 * // Returns: 'https://i.imgur.com/jRPTsWn.png' (unchanged)
 */
export function convertImgurUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  
  // If it's already i.imgur.com, return as is
  if (url.includes('i.imgur.com')) return url;
  
  // Convert imgur.com/XXXXX to i.imgur.com/XXXXX.png
  const imgurMatch = url.match(/imgur\.com\/([a-zA-Z0-9]+)/);
  if (imgurMatch) {
    const imageId = imgurMatch[1];
    // If the URL already has an extension, use it; otherwise default to .png
    const extensionMatch = url.match(/\.(png|jpg|jpeg|gif|webp)$/i);
    return extensionMatch 
      ? `https://i.imgur.com/${imageId}${extensionMatch[0]}` 
      : `https://i.imgur.com/${imageId}.png`;
  }
  
  return url;
}

/**
 * Batch convert multiple Imgur URLs
 * @param urls - Array of image URLs
 * @returns Array of converted URLs
 */
export function convertImgurUrls(urls: (string | null | undefined)[]): (string | null)[] {
  return urls.map(convertImgurUrl);
}
