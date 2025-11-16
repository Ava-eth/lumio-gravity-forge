import { ReactNode } from 'react';

interface PageBackgroundProps {
  children: ReactNode;
  className?: string;
}

// Unified background image URL - update here to change it everywhere
const BG_IMAGE_URL = 'https://imgur.com/2EkoEgp.png';

/**
 * Unified Page Background Component
 * 
 * Applies a consistent background image to all pages.
 * To update the background image across the entire app,
 * simply change the BG_IMAGE_URL constant above.
 * 
 * Usage:
 * <PageBackground>
 *   <YourPageContent />
 * </PageBackground>
 */
export function PageBackground({ children, className = '' }: PageBackgroundProps) {
  return (
    <div
      className={`min-h-screen flex flex-col
                   bg-[url('${BG_IMAGE_URL}')]
                   bg-cover bg-center bg-fixed bg-no-repeat
                   ${className}`}
    >
      {children}
    </div>
  );
}
