/**
 * Professional Cache System for LUMIO Marketplace
 * 
 * Features:
 * - Versioned cache (auto-invalidates on app updates)
 * - Per-item-type TTL configuration
 * - Size limits with LRU eviction
 * - Automatic cleanup
 * - Type-safe access
 */

const CACHE_VERSION = '1.0.0';
const CACHE_KEY_PREFIX = 'lumio-cache';

export enum CacheNamespace {
  NFT_METADATA = 'nft-metadata',
  COLLECTION_STATS = 'collection-stats',
  USER_PORTFOLIO = 'user-portfolio',
  MARKETPLACE_LISTINGS = 'marketplace-listings',
}

export interface CacheConfig {
  ttl: number; // milliseconds
  maxSize?: number; // max items
  autoCleanup?: boolean;
}

const DEFAULT_CONFIG: Record<CacheNamespace, CacheConfig> = {
  [CacheNamespace.NFT_METADATA]: {
    ttl: 60 * 60 * 1000, // 1 hour (metadata is immutable)
    maxSize: 500,
    autoCleanup: true,
  },
  [CacheNamespace.COLLECTION_STATS]: {
    ttl: 5 * 60 * 1000, // 5 minutes (stats change frequently)
    maxSize: 100,
    autoCleanup: true,
  },
  [CacheNamespace.USER_PORTFOLIO]: {
    ttl: 2 * 60 * 1000, // 2 minutes (user data changes)
    maxSize: 50,
    autoCleanup: true,
  },
  [CacheNamespace.MARKETPLACE_LISTINGS]: {
    ttl: 1 * 60 * 1000, // 1 minute (listings change frequently)
    maxSize: 200,
    autoCleanup: true,
  },
};

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  version: string;
  hits: number; // Track access frequency for LRU
}

interface CacheStorage {
  [key: string]: CacheEntry<any>;
}

class CacheManager {
  private getStorageKey(namespace: CacheNamespace): string {
    return `${CACHE_KEY_PREFIX}-${namespace}`;
  }

  private getStorage(namespace: CacheNamespace): CacheStorage {
    try {
      const key = this.getStorageKey(namespace);
      const data = localStorage.getItem(key);
      if (!data) return {};
      
      const parsed = JSON.parse(data);
      
      // Auto-invalidate if version mismatch
      if (parsed._version !== CACHE_VERSION) {
        this.clearNamespace(namespace);
        return {};
      }
      
      return parsed;
    } catch {
      return {};
    }
  }

  private setStorage(namespace: CacheNamespace, storage: CacheStorage): void {
    try {
      const key = this.getStorageKey(namespace);
      const data = {
        ...storage,
        _version: CACHE_VERSION,
      };
      localStorage.setItem(key, JSON.stringify(data));
    } catch (error) {
      // If localStorage is full, clear oldest entries
      this.evictOldest(namespace, 10);
      try {
        const key = this.getStorageKey(namespace);
        const data = {
          ...storage,
          _version: CACHE_VERSION,
        };
        localStorage.setItem(key, JSON.stringify(data));
      } catch {
        console.warn('[Cache] Failed to write to localStorage');
      }
    }
  }

  /**
   * Get item from cache
   */
  get<T>(namespace: CacheNamespace, key: string): T | null {
    const storage = this.getStorage(namespace);
    const entry = storage[key] as CacheEntry<T> | undefined;
    
    if (!entry) return null;
    
    // Check if expired
    const config = DEFAULT_CONFIG[namespace];
    const now = Date.now();
    if (now - entry.timestamp > config.ttl) {
      this.delete(namespace, key);
      return null;
    }
    
    // Update hit count for LRU
    entry.hits = (entry.hits || 0) + 1;
    storage[key] = entry;
    this.setStorage(namespace, storage);
    
    return entry.data;
  }

  /**
   * Set item in cache
   */
  set<T>(namespace: CacheNamespace, key: string, data: T): void {
    const storage = this.getStorage(namespace);
    const config = DEFAULT_CONFIG[namespace];
    
    // Check size limit
    if (config.maxSize) {
      const keys = Object.keys(storage).filter(k => k !== '_version');
      if (keys.length >= config.maxSize) {
        this.evictOldest(namespace, 1);
      }
    }
    
    storage[key] = {
      data,
      timestamp: Date.now(),
      version: CACHE_VERSION,
      hits: 0,
    };
    
    this.setStorage(namespace, storage);
  }

  /**
   * Check if item exists and is valid
   */
  has(namespace: CacheNamespace, key: string): boolean {
    return this.get(namespace, key) !== null;
  }

  /**
   * Delete specific item
   */
  delete(namespace: CacheNamespace, key: string): void {
    const storage = this.getStorage(namespace);
    delete storage[key];
    this.setStorage(namespace, storage);
  }

  /**
   * Clear entire namespace
   */
  clearNamespace(namespace: CacheNamespace): void {
    try {
      const key = this.getStorageKey(namespace);
      localStorage.removeItem(key);
    } catch {
      console.warn('[Cache] Failed to clear namespace');
    }
  }

  /**
   * Clear all caches
   */
  clearAll(): void {
    Object.values(CacheNamespace).forEach(ns => {
      this.clearNamespace(ns);
    });
  }

  /**
   * Evict oldest/least-used entries (LRU)
   */
  private evictOldest(namespace: CacheNamespace, count: number): void {
    const storage = this.getStorage(namespace);
    const entries = Object.entries(storage)
      .filter(([k]) => k !== '_version')
      .map(([key, entry]) => ({ key, entry: entry as CacheEntry<any> }))
      .sort((a, b) => {
        // Sort by hits first (LRU), then by age
        if (a.entry.hits !== b.entry.hits) {
          return a.entry.hits - b.entry.hits;
        }
        return a.entry.timestamp - b.entry.timestamp;
      });
    
    // Remove oldest/least-used entries
    for (let i = 0; i < count && i < entries.length; i++) {
      delete storage[entries[i].key];
    }
    
    this.setStorage(namespace, storage);
  }

  /**
   * Cleanup expired entries across all namespaces
   */
  cleanup(): void {
    Object.values(CacheNamespace).forEach(namespace => {
      const storage = this.getStorage(namespace);
      const config = DEFAULT_CONFIG[namespace];
      const now = Date.now();
      
      let cleaned = false;
      Object.entries(storage).forEach(([key, entry]) => {
        if (key === '_version') return;
        
        const typedEntry = entry as CacheEntry<any>;
        if (now - typedEntry.timestamp > config.ttl) {
          delete storage[key];
          cleaned = true;
        }
      });
      
      if (cleaned) {
        this.setStorage(namespace, storage);
      }
    });
  }

  /**
   * Get cache statistics
   */
  getStats(namespace?: CacheNamespace) {
    const namespaces = namespace ? [namespace] : Object.values(CacheNamespace);
    
    return namespaces.map(ns => {
      const storage = this.getStorage(ns);
      const entries = Object.entries(storage).filter(([k]) => k !== '_version');
      const config = DEFAULT_CONFIG[ns];
      const now = Date.now();
      
      const expired = entries.filter(([_, entry]) => 
        now - (entry as CacheEntry<any>).timestamp > config.ttl
      ).length;
      
      return {
        namespace: ns,
        totalItems: entries.length,
        expiredItems: expired,
        maxSize: config.maxSize || Infinity,
        ttl: config.ttl,
        utilizationPercent: config.maxSize 
          ? Math.round((entries.length / config.maxSize) * 100)
          : 0,
      };
    });
  }
}

// Singleton instance
export const cache = new CacheManager();

// Auto-cleanup on initialization
if (typeof window !== 'undefined') {
  // Run cleanup once on load
  cache.cleanup();
  
  // Schedule periodic cleanup every 5 minutes
  setInterval(() => {
    cache.cleanup();
  }, 5 * 60 * 1000);
}

// Helper functions for common use cases
export const CacheHelpers = {
  /**
   * Get or fetch pattern with automatic caching
   */
  async getOrFetch<T>(
    namespace: CacheNamespace,
    key: string,
    fetcher: () => Promise<T>
  ): Promise<T> {
    // Check cache first
    const cached = cache.get<T>(namespace, key);
    if (cached !== null) {
      return cached;
    }
    
    // Fetch and cache
    const data = await fetcher();
    cache.set(namespace, key, data);
    return data;
  },

  /**
   * Batch get with fallback to individual fetches
   */
  async batchGetOrFetch<T>(
    namespace: CacheNamespace,
    keys: string[],
    fetcher: (missingKeys: string[]) => Promise<Record<string, T>>
  ): Promise<Record<string, T>> {
    const result: Record<string, T> = {};
    const missingKeys: string[] = [];
    
    // Check cache for each key
    keys.forEach(key => {
      const cached = cache.get<T>(namespace, key);
      if (cached !== null) {
        result[key] = cached;
      } else {
        missingKeys.push(key);
      }
    });
    
    // Fetch missing items
    if (missingKeys.length > 0) {
      const fetched = await fetcher(missingKeys);
      
      // Cache and add to result
      Object.entries(fetched).forEach(([key, data]) => {
        cache.set(namespace, key, data);
        result[key] = data;
      });
    }
    
    return result;
  },

  /**
   * Invalidate cache for specific pattern
   */
  invalidatePattern(namespace: CacheNamespace, pattern: RegExp): number {
    const storage = cache['getStorage'](namespace);
    let count = 0;
    
    Object.keys(storage).forEach(key => {
      if (key !== '_version' && pattern.test(key)) {
        cache.delete(namespace, key);
        count++;
      }
    });
    
    return count;
  },
};

export default cache;
