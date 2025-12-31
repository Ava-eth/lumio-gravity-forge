import { useState, useEffect } from "react";
import { ImageOff } from "lucide-react";

interface NFTImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  fallbackClassName?: string;
}

/**
 * NFT Image component with proper loading states and dark-themed fallback.
 * - Shows a loading shimmer while image loads
 * - Shows a dark placeholder on error (no white placeholder.svg)
 * - Prevents flash of placeholder when image is valid
 */
export function NFTImage({ src, alt, className = "", fallbackClassName = "" }: NFTImageProps) {
  const [imageState, setImageState] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [currentSrc, setCurrentSrc] = useState<string | null>(null);

  // Reset state when src changes
  useEffect(() => {
    if (src && src.trim() !== '') {
      setImageState('loading');
      setCurrentSrc(src);
    } else {
      setImageState('error');
      setCurrentSrc(null);
    }
  }, [src]);

  const handleLoad = () => {
    setImageState('loaded');
  };

  const handleError = () => {
    setImageState('error');
  };

  // Show dark placeholder for error state or empty src
  if (imageState === 'error' || !currentSrc) {
    return (
      <div className={`bg-gradient-to-br from-lumio-surface via-background to-lumio-surface/80 flex items-center justify-center ${fallbackClassName || className}`}>
        <div className="flex flex-col items-center gap-2 text-muted-foreground/50">
          <ImageOff className="w-8 h-8" />
          <span className="text-xs font-medium">NFT</span>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Loading shimmer */}
      {imageState === 'loading' && (
        <div className={`absolute inset-0 bg-gradient-to-br from-lumio-surface via-background to-lumio-surface/80 animate-pulse ${className}`} />
      )}
      
      {/* Actual image */}
      <img
        src={currentSrc}
        alt={alt}
        className={`${className} ${imageState === 'loading' ? 'opacity-0' : 'opacity-100'} transition-opacity duration-300`}
        onLoad={handleLoad}
        onError={handleError}
      />
    </>
  );
}

/**
 * Simple dark NFT placeholder - use this instead of placeholder.svg
 */
export function NFTPlaceholder({ className = "" }: { className?: string }) {
  return (
    <div className={`bg-gradient-to-br from-lumio-surface via-background to-lumio-surface/80 flex items-center justify-center ${className}`}>
      <div className="flex flex-col items-center gap-2 text-muted-foreground/50">
        <ImageOff className="w-8 h-8" />
        <span className="text-xs font-medium">NFT</span>
      </div>
    </div>
  );
}
