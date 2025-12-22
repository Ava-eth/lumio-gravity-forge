/**
 * Centralized Debug Utility
 * 
 * Controls console logging across the application.
 * All logs are disabled in production by default.
 * 
 * Usage:
 *   import { debug } from '@/lib/debug';
 *   debug.log('NFTProfile', 'Loading NFT:', tokenId);
 *   debug.warn('Marketplace', 'Price is zero');
 *   debug.error('API', 'Failed to fetch:', error);
 * 
 * To enable specific namespaces in dev, set DEBUG_NAMESPACES:
 *   debug.setNamespaces(['NFTProfile', 'Marketplace']);
 * 
 * To enable all logs in dev:
 *   debug.enableAll();
 */

const IS_DEV = import.meta.env.DEV;

// Namespaces that are enabled for logging
let enabledNamespaces: Set<string> | 'all' | 'none' = 'none';

// Track logged messages to prevent duplicates within a time window
const loggedMessages = new Map<string, number>();
const DEDUP_WINDOW_MS = 1000; // Don't repeat same message within 1 second

function shouldLog(namespace: string): boolean {
  if (!IS_DEV) return false;
  if (enabledNamespaces === 'all') return true;
  if (enabledNamespaces === 'none') return false;
  return enabledNamespaces.has(namespace);
}

function isDuplicate(key: string): boolean {
  const now = Date.now();
  const lastLogged = loggedMessages.get(key);
  
  if (lastLogged && now - lastLogged < DEDUP_WINDOW_MS) {
    return true;
  }
  
  loggedMessages.set(key, now);
  
  // Clean old entries periodically
  if (loggedMessages.size > 100) {
    for (const [k, v] of loggedMessages) {
      if (now - v > DEDUP_WINDOW_MS * 10) {
        loggedMessages.delete(k);
      }
    }
  }
  
  return false;
}

function formatMessage(namespace: string, ...args: unknown[]): string {
  return `[${namespace}] ${args.map(a => 
    typeof a === 'object' ? JSON.stringify(a) : String(a)
  ).join(' ')}`;
}

export const debug = {
  /**
   * Log a debug message (only in dev, only if namespace enabled)
   */
  log(namespace: string, ...args: unknown[]): void {
    if (!shouldLog(namespace)) return;
    
    const key = formatMessage(namespace, ...args);
    if (isDuplicate(key)) return;
    
    console.log(`[${namespace}]`, ...args);
  },

  /**
   * Log a warning (only in dev, only if namespace enabled)
   */
  warn(namespace: string, ...args: unknown[]): void {
    if (!shouldLog(namespace)) return;
    
    const key = formatMessage(namespace, ...args);
    if (isDuplicate(key)) return;
    
    console.warn(`[${namespace}]`, ...args);
  },

  /**
   * Log an error (always logs in dev for debugging, deduped)
   */
  error(namespace: string, ...args: unknown[]): void {
    if (!IS_DEV) return;
    
    const key = formatMessage(namespace, ...args);
    if (isDuplicate(key)) return;
    
    console.error(`[${namespace}]`, ...args);
  },

  /**
   * Log once per session (useful for initialization messages)
   */
  once(namespace: string, key: string, ...args: unknown[]): void {
    if (!shouldLog(namespace)) return;
    
    const cacheKey = `once:${namespace}:${key}`;
    if (loggedMessages.has(cacheKey)) return;
    
    loggedMessages.set(cacheKey, Date.now());
    console.log(`[${namespace}]`, ...args);
  },

  /**
   * Enable specific namespaces for logging
   */
  setNamespaces(namespaces: string[]): void {
    enabledNamespaces = new Set(namespaces);
  },

  /**
   * Enable all namespaces (verbose mode)
   */
  enableAll(): void {
    enabledNamespaces = 'all';
  },

  /**
   * Disable all logging
   */
  disableAll(): void {
    enabledNamespaces = 'none';
  },

  /**
   * Check if a namespace is enabled
   */
  isEnabled(namespace: string): boolean {
    return shouldLog(namespace);
  },
};

// Default: disable all logs for clean console
// Developers can enable specific namespaces as needed:
// debug.setNamespaces(['NFTProfile', 'Marketplace']);
// Or enable all: debug.enableAll();
