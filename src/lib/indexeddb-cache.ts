/**
 * IndexedDB Cache Layer for NFT Data
 * 
 * This provides a fast, local-first cache that:
 * - Stores NFT metadata with timestamps
 * - Supports TTL (time-to-live) for automatic invalidation
 * - Works offline
 * - Faster than network requests to Supabase
 * - Separate from React Query cache (additional layer)
 */

interface CachedNFT {
  // Cache metadata
  cacheKey: string; // wallet_address:collection_address:token_id
  cachedAt: number; // timestamp
  expiresAt: number; // timestamp
  
  // NFT data
  collection_address: string;
  token_id: number;
  owner_address: string;
  name: string | null;
  description: string | null;
  image_url: string | null;
  metadata_url: string | null;
  is_listed: boolean;
  price: number | null;
  created_at: string;
  last_synced_at: string;
}

interface WalletCacheEntry {
  wallet_address: string;
  nfts: CachedNFT[];
  cachedAt: number;
  expiresAt: number;
}

const DB_NAME = 'lumio-nft-cache';
const DB_VERSION = 1;
const NFT_STORE = 'nfts';
const WALLET_STORE = 'wallet-nfts';

// Cache TTL: 30 seconds (configurable)
const DEFAULT_TTL = 30 * 1000;

class IndexedDBCache {
  private db: IDBDatabase | null = null;
  private initPromise: Promise<void> | null = null;

  /**
   * Initialize IndexedDB
   */
  private async init(): Promise<void> {
    if (this.db) return;
    
    if (this.initPromise) {
      await this.initPromise;
      return;
    }

    this.initPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => {
        console.error('IndexedDB failed to open:', request.error);
        reject(request.error);
      };

      request.onsuccess = () => {
        this.db = request.result;
        console.log('✅ IndexedDB cache initialized');
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // Store individual NFTs
        if (!db.objectStoreNames.contains(NFT_STORE)) {
          const nftStore = db.createObjectStore(NFT_STORE, { keyPath: 'cacheKey' });
          nftStore.createIndex('owner_address', 'owner_address', { unique: false });
          nftStore.createIndex('collection_address', 'collection_address', { unique: false });
          nftStore.createIndex('expiresAt', 'expiresAt', { unique: false });
          console.log('Created NFT object store');
        }

        // Store wallet NFT lists
        if (!db.objectStoreNames.contains(WALLET_STORE)) {
          const walletStore = db.createObjectStore(WALLET_STORE, { keyPath: 'wallet_address' });
          walletStore.createIndex('expiresAt', 'expiresAt', { unique: false });
          console.log('Created wallet object store');
        }
      };
    });

    await this.initPromise;
  }

  /**
   * Generate cache key for individual NFT
   */
  private getCacheKey(collectionAddress: string, tokenId: number): string {
    return `${collectionAddress.toLowerCase()}:${tokenId}`;
  }

  /**
   * Get wallet NFTs from cache
   */
  async getWalletNFTs(walletAddress: string): Promise<CachedNFT[] | null> {
    try {
      await this.init();
      if (!this.db) return null;

      return new Promise((resolve, reject) => {
        const transaction = this.db!.transaction([WALLET_STORE], 'readonly');
        const store = transaction.objectStore(WALLET_STORE);
        const request = store.get(walletAddress.toLowerCase());

        request.onsuccess = () => {
          const entry: WalletCacheEntry | undefined = request.result;
          
          if (!entry) {
            resolve(null);
            return;
          }

          // Check if expired
          if (Date.now() > entry.expiresAt) {
            console.log('🕒 Cache expired for wallet:', walletAddress);
            resolve(null);
            return;
          }

          console.log(`✅ Cache HIT for wallet ${walletAddress} (${entry.nfts.length} NFTs, age: ${Math.round((Date.now() - entry.cachedAt) / 1000)}s)`);
          resolve(entry.nfts);
        };

        request.onerror = () => {
          console.error('Failed to get wallet NFTs from cache:', request.error);
          reject(request.error);
        };
      });
    } catch (error) {
      console.error('IndexedDB getWalletNFTs error:', error);
      return null;
    }
  }

  /**
   * Store wallet NFTs in cache
   */
  async setWalletNFTs(walletAddress: string, nfts: any[], ttl: number = DEFAULT_TTL): Promise<void> {
    try {
      await this.init();
      if (!this.db) return;

      const now = Date.now();
      const entry: WalletCacheEntry = {
        wallet_address: walletAddress.toLowerCase(),
        nfts: nfts.map(nft => ({
          ...nft,
          cacheKey: this.getCacheKey(nft.collection_address, nft.token_id),
          cachedAt: now,
          expiresAt: now + ttl,
        })),
        cachedAt: now,
        expiresAt: now + ttl,
      };

      return new Promise((resolve, reject) => {
        const transaction = this.db!.transaction([WALLET_STORE], 'readwrite');
        const store = transaction.objectStore(WALLET_STORE);
        const request = store.put(entry);

        request.onsuccess = () => {
          console.log(`💾 Cached ${nfts.length} NFTs for wallet ${walletAddress} (TTL: ${ttl / 1000}s)`);
          resolve();
        };

        request.onerror = () => {
          console.error('Failed to cache wallet NFTs:', request.error);
          reject(request.error);
        };
      });
    } catch (error) {
      console.error('IndexedDB setWalletNFTs error:', error);
    }
  }

  /**
   * Invalidate wallet cache (e.g., after listing/delisting)
   */
  async invalidateWallet(walletAddress: string): Promise<void> {
    try {
      await this.init();
      if (!this.db) return;

      return new Promise((resolve, reject) => {
        const transaction = this.db!.transaction([WALLET_STORE], 'readwrite');
        const store = transaction.objectStore(WALLET_STORE);
        const request = store.delete(walletAddress.toLowerCase());

        request.onsuccess = () => {
          console.log(`🗑️ Invalidated cache for wallet ${walletAddress}`);
          resolve();
        };

        request.onerror = () => {
          console.error('Failed to invalidate wallet cache:', request.error);
          reject(request.error);
        };
      });
    } catch (error) {
      console.error('IndexedDB invalidateWallet error:', error);
    }
  }

  /**
   * Get individual NFT from cache
   */
  async getNFT(collectionAddress: string, tokenId: number): Promise<CachedNFT | null> {
    try {
      await this.init();
      if (!this.db) return null;

      const cacheKey = this.getCacheKey(collectionAddress, tokenId);

      return new Promise((resolve, reject) => {
        const transaction = this.db!.transaction([NFT_STORE], 'readonly');
        const store = transaction.objectStore(NFT_STORE);
        const request = store.get(cacheKey);

        request.onsuccess = () => {
          const nft: CachedNFT | undefined = request.result;
          
          if (!nft) {
            resolve(null);
            return;
          }

          // Check if expired
          if (Date.now() > nft.expiresAt) {
            console.log('🕒 Cache expired for NFT:', cacheKey);
            resolve(null);
            return;
          }

          resolve(nft);
        };

        request.onerror = () => {
          console.error('Failed to get NFT from cache:', request.error);
          reject(request.error);
        };
      });
    } catch (error) {
      console.error('IndexedDB getNFT error:', error);
      return null;
    }
  }

  /**
   * Store individual NFT in cache
   */
  async setNFT(nft: any, ttl: number = DEFAULT_TTL): Promise<void> {
    try {
      await this.init();
      if (!this.db) return;

      const now = Date.now();
      const cached: CachedNFT = {
        ...nft,
        cacheKey: this.getCacheKey(nft.collection_address, nft.token_id),
        cachedAt: now,
        expiresAt: now + ttl,
      };

      return new Promise((resolve, reject) => {
        const transaction = this.db!.transaction([NFT_STORE], 'readwrite');
        const store = transaction.objectStore(NFT_STORE);
        const request = store.put(cached);

        request.onsuccess = () => {
          resolve();
        };

        request.onerror = () => {
          console.error('Failed to cache NFT:', request.error);
          reject(request.error);
        };
      });
    } catch (error) {
      console.error('IndexedDB setNFT error:', error);
    }
  }

  /**
   * Clean up expired entries
   */
  async cleanupExpired(): Promise<void> {
    try {
      await this.init();
      if (!this.db) return;

      const now = Date.now();

      // Clean wallet store
      const walletTransaction = this.db.transaction([WALLET_STORE], 'readwrite');
      const walletStore = walletTransaction.objectStore(WALLET_STORE);
      const walletIndex = walletStore.index('expiresAt');
      const walletRange = IDBKeyRange.upperBound(now);
      const walletRequest = walletIndex.openCursor(walletRange);

      let walletDeleted = 0;
      walletRequest.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest).result;
        if (cursor) {
          cursor.delete();
          walletDeleted++;
          cursor.continue();
        } else if (walletDeleted > 0) {
          console.log(`🧹 Cleaned up ${walletDeleted} expired wallet caches`);
        }
      };

      // Clean NFT store
      const nftTransaction = this.db.transaction([NFT_STORE], 'readwrite');
      const nftStore = nftTransaction.objectStore(NFT_STORE);
      const nftIndex = nftStore.index('expiresAt');
      const nftRange = IDBKeyRange.upperBound(now);
      const nftRequest = nftIndex.openCursor(nftRange);

      let nftDeleted = 0;
      nftRequest.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest).result;
        if (cursor) {
          cursor.delete();
          nftDeleted++;
          cursor.continue();
        } else if (nftDeleted > 0) {
          console.log(`🧹 Cleaned up ${nftDeleted} expired NFT caches`);
        }
      };
    } catch (error) {
      console.error('IndexedDB cleanup error:', error);
    }
  }

  /**
   * Clear all cache
   */
  async clearAll(): Promise<void> {
    try {
      await this.init();
      if (!this.db) return;

      const transaction = this.db.transaction([NFT_STORE, WALLET_STORE], 'readwrite');
      
      transaction.objectStore(NFT_STORE).clear();
      transaction.objectStore(WALLET_STORE).clear();

      console.log('🗑️ Cleared all IndexedDB cache');
    } catch (error) {
      console.error('IndexedDB clearAll error:', error);
    }
  }

  /**
   * Get cache statistics
   */
  async getStats(): Promise<{ nftCount: number; walletCount: number }> {
    try {
      await this.init();
      if (!this.db) return { nftCount: 0, walletCount: 0 };

      const nftCount = await new Promise<number>((resolve) => {
        const transaction = this.db!.transaction([NFT_STORE], 'readonly');
        const store = transaction.objectStore(NFT_STORE);
        const request = store.count();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve(0);
      });

      const walletCount = await new Promise<number>((resolve) => {
        const transaction = this.db!.transaction([WALLET_STORE], 'readonly');
        const store = transaction.objectStore(WALLET_STORE);
        const request = store.count();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve(0);
      });

      return { nftCount, walletCount };
    } catch (error) {
      console.error('IndexedDB getStats error:', error);
      return { nftCount: 0, walletCount: 0 };
    }
  }
}

// Export singleton instance
export const nftCache = new IndexedDBCache();

// Cleanup expired entries every 5 minutes
if (typeof window !== 'undefined') {
  setInterval(() => {
    nftCache.cleanupExpired();
  }, 5 * 60 * 1000);
}
