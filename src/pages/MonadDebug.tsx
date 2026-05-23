/**
 * Monad Listing Debug Page
 * Temporary page to check on-chain state of Monad listings
 * 
 * Access at: /monad-debug
 */

import { MonadListingDebug } from '@/components/MonadListingDebug';
import { Navbar } from '@/components/layout/navbar';
import { Footer } from '@/components/layout/footer';

export default function MonadDebug() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 container mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold mb-6">Monad Marketplace Debug</h1>
        <p className="text-muted-foreground mb-6">
          This page checks if NFTs marked as "listed" in the database are actually listed on-chain in the Monad marketplace contract.
        </p>
        <MonadListingDebug />
      </main>
      <Footer />
    </div>
  );
}
