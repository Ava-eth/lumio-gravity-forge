/**
 * useAIActions — AI Market Agent Action System
 *
 * Converts structured AI intents into executable marketplace actions.
 * When an action requires payment/signing, the user's wallet pops up.
 *
 * Salvaged patterns from model 0.01:
 *   - Plugin-style action registry (each action = self-contained handler)
 *   - Knowledge base separation (actions described in edge function system prompt)
 *   - Safety limits (confirmation before high-value txns)
 *   - Structured command parsing (AI returns JSON action objects)
 */

import { useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAccount } from 'wagmi';
import { parseEther, formatEther } from 'viem';
import { supabase } from '@/integrations/supabase/client';

/* ═══════════ Action Types ═══════════ */

export type AIActionType =
  // Read-only / navigation
  | 'navigate'
  | 'search_collections'
  | 'check_balance'
  | 'check_nft_ownership'
  | 'view_collection'
  | 'view_nft'
  | 'view_profile'
  | 'check_floor_price'
  | 'check_listings'
  | 'query_database'
  // DeepSearch (read-only — data is fetched server-side, these are nav/display)
  | 'deep_search_wallet'
  | 'deep_search_transaction'
  | 'deep_search_tokens'
  | 'check_token_price'
  // Write — wallet popup required
  | 'list_nft'
  | 'delist_nft'
  | 'buy_nft'
  | 'make_offer'
  | 'accept_offer'
  | 'cancel_offer'
  | 'make_collection_offer'
  | 'create_collection'
  | 'deploy_collection'
  | 'mint_nft'
  | 'transfer_nft'
  | 'create_auction'
  | 'place_bid'
  | 'set_base_uri'
  // Launchpad
  | 'create_token'
  | 'create_presale'
  | 'contribute_presale'
  | 'claim_tokens'
  | 'request_refund'
  // DegenSwap (write — wallet popup required)
  | 'swap_tokens'
  | 'add_liquidity'
  | 'remove_liquidity'
  | 'create_pool'
  | 'place_limit_order'
  | 'cancel_limit_order'
  // Utility
  | 'show_gas_price'
  | 'explain_fees'
  // Support
  | 'open_support';

export type AIActionStatus = 'pending' | 'confirming' | 'executing' | 'success' | 'error' | 'cancelled';

export interface AIAction {
  id: string;
  type: AIActionType;
  label: string;
  description: string;
  params: Record<string, unknown>;
  requiresWallet: boolean;
  estimatedCost?: string; // in G tokens
  status: AIActionStatus;
  txHash?: string;
  error?: string;
  resultMessage?: string;
}

export interface AIActionResult {
  success: boolean;
  message: string;
  txHash?: string;
  data?: unknown;
  navigateTo?: string;
}

/* ═══════════ Action Registry ═══════════ */

interface ActionDefinition {
  requiresWallet: boolean;
  label: string;
  safetyThreshold?: number; // In G — ask confirmation above this value
}

const ACTION_REGISTRY: Record<AIActionType, ActionDefinition> = {
  // Read-only
  navigate:               { requiresWallet: false, label: 'Navigate' },
  search_collections:     { requiresWallet: false, label: 'Search Collections' },
  check_balance:          { requiresWallet: false, label: 'Check Balance' },
  check_nft_ownership:    { requiresWallet: false, label: 'Check NFT Ownership' },
  view_collection:        { requiresWallet: false, label: 'View Collection' },
  view_nft:               { requiresWallet: false, label: 'View NFT' },
  view_profile:           { requiresWallet: false, label: 'View Profile' },
  check_floor_price:      { requiresWallet: false, label: 'Check Floor Price' },
  check_listings:         { requiresWallet: false, label: 'Check Listings' },
  query_database:         { requiresWallet: false, label: 'Query Database' },
  // DeepSearch (read-only — data already fetched by edge function)
  deep_search_wallet:     { requiresWallet: false, label: 'Wallet Intelligence' },
  deep_search_transaction:{ requiresWallet: false, label: 'Transaction Lookup' },
  deep_search_tokens:     { requiresWallet: false, label: 'Token Holdings' },
  check_token_price:      { requiresWallet: false, label: 'Token Price' },
  show_gas_price:         { requiresWallet: false, label: 'Gas Price' },
  explain_fees:           { requiresWallet: false, label: 'Fee Breakdown' },
  // Write
  list_nft:               { requiresWallet: true, label: 'List NFT', safetyThreshold: 100 },
  delist_nft:             { requiresWallet: true, label: 'Delist NFT' },
  buy_nft:                { requiresWallet: true, label: 'Buy NFT', safetyThreshold: 50 },
  make_offer:             { requiresWallet: true, label: 'Make Offer', safetyThreshold: 50 },
  accept_offer:           { requiresWallet: true, label: 'Accept Offer' },
  cancel_offer:           { requiresWallet: true, label: 'Cancel Offer' },
  make_collection_offer:  { requiresWallet: true, label: 'Collection Offer', safetyThreshold: 50 },
  create_collection:      { requiresWallet: true, label: 'Create Collection', safetyThreshold: 1500 },
  deploy_collection:      { requiresWallet: true, label: 'Deploy Collection', safetyThreshold: 1500 },
  set_base_uri:           { requiresWallet: true, label: 'Set Base URI' },
  mint_nft:               { requiresWallet: true, label: 'Mint NFT', safetyThreshold: 10 },
  transfer_nft:           { requiresWallet: true, label: 'Transfer NFT' },
  create_auction:         { requiresWallet: true, label: 'Create Auction' },
  place_bid:              { requiresWallet: true, label: 'Place Bid', safetyThreshold: 50 },
  create_token:           { requiresWallet: true, label: 'Create Token', safetyThreshold: 2000 },
  create_presale:         { requiresWallet: true, label: 'Create Presale', safetyThreshold: 4000 },
  contribute_presale:     { requiresWallet: true, label: 'Contribute to Presale', safetyThreshold: 100 },
  claim_tokens:           { requiresWallet: true, label: 'Claim Presale Tokens' },
  request_refund:         { requiresWallet: true, label: 'Request Presale Refund' },
  // DegenSwap (write)
  swap_tokens:            { requiresWallet: true, label: 'Swap Tokens', safetyThreshold: 50 },
  add_liquidity:          { requiresWallet: true, label: 'Add Liquidity', safetyThreshold: 100 },
  remove_liquidity:       { requiresWallet: true, label: 'Remove Liquidity' },
  create_pool:            { requiresWallet: true, label: 'Create Pool', safetyThreshold: 100 },
  place_limit_order:      { requiresWallet: true, label: 'Place Limit Order', safetyThreshold: 50 },
  cancel_limit_order:     { requiresWallet: true, label: 'Cancel Limit Order' },
  // Support
  open_support:           { requiresWallet: false, label: 'Open Support' },
};

/* ═══════════ Parse AI response for actions ═══════════ */

/**
 * Extracts action blocks from AI reply text.
 * The edge function returns actions as JSON in a fenced code block:
 * ```action
 * { "type": "list_nft", "params": { ... } }
 * ```
 */
export function parseActionsFromReply(reply: string): AIAction[] {
  const actions: AIAction[] = [];
  const actionBlockRegex = /```action\s*\n([\s\S]*?)```/g;
  let match: RegExpExecArray | null;

  while ((match = actionBlockRegex.exec(reply)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      const actionType = parsed.type as AIActionType;
      const def = ACTION_REGISTRY[actionType];

      if (!def) continue;

      actions.push({
        id: crypto.randomUUID(),
        type: actionType,
        label: parsed.label || def.label,
        description: parsed.description || '',
        params: parsed.params || {},
        requiresWallet: def.requiresWallet,
        estimatedCost: parsed.estimatedCost || parsed.params?.price || undefined,
        status: 'pending',
      });
    } catch {
      // Malformed action block — skip silently
    }
  }

  return actions;
}

/**
 * Strips action code blocks from the reply text so the chat only shows
 * the natural language portion.
 */
export function stripActionBlocks(reply: string): string {
  return reply.replace(/```action\s*\n[\s\S]*?```/g, '').trim();
}

/* ═══════════ Hook ═══════════ */

export function useAIActions() {
  const navigate = useNavigate();
  const { address, isConnected } = useAccount();
  const [pendingActions, setPendingActions] = useState<AIAction[]>([]);
  const executingRef = useRef(false);

  const addActions = useCallback((actions: AIAction[]) => {
    setPendingActions(prev => [...prev, ...actions]);
  }, []);

  const clearActions = useCallback(() => {
    setPendingActions([]);
  }, []);

  const updateAction = useCallback((actionId: string, updates: Partial<AIAction>) => {
    setPendingActions(prev =>
      prev.map(a => a.id === actionId ? { ...a, ...updates } : a)
    );
  }, []);

  /**
   * Execute a read-only action (no wallet needed).
   * Returns a result the chat can display.
   */
  const executeReadAction = useCallback(async (action: AIAction): Promise<AIActionResult> => {
    const { type, params } = action;

    switch (type) {
      case 'navigate': {
        const path = params.path as string;
        if (path) navigate(path);
        return { success: true, message: `Navigating to ${path}`, navigateTo: path };
      }

      case 'view_collection': {
        const addr = params.collection_address as string;
        if (addr) navigate(`/collection/${addr}`);
        return { success: true, message: `Opening collection`, navigateTo: `/collection/${addr}` };
      }

      case 'view_nft': {
        const collection = params.collection_address as string;
        const tokenId = params.token_id as string;
        if (collection && tokenId) navigate(`/nft/${collection}/${tokenId}`);
        return { success: true, message: `Opening NFT #${tokenId}`, navigateTo: `/nft/${collection}/${tokenId}` };
      }

      case 'view_profile': {
        const addr = (params.address as string) || address;
        if (addr) navigate(`/profile/${addr}`);
        return { success: true, message: `Opening profile`, navigateTo: `/profile/${addr}` };
      }

      case 'search_collections': {
        const query = params.query as string;
        navigate(`/collections${query ? `?search=${encodeURIComponent(query)}` : ''}`);
        return { success: true, message: `Searching collections`, navigateTo: '/collections' };
      }

      case 'check_floor_price': {
        const addr = params.collection_address as string;
        if (!addr) return { success: false, message: 'Collection address required' };
        try {
          const { data } = await (supabase as any)
            .from('marketplace_collections')
            .select('floor_price, name')
            .eq('contract_address', addr.toLowerCase())
            .maybeSingle();
          if (data) {
            const floor = data.floor_price ? formatEther(BigInt(data.floor_price)) : 'No listings';
            return { success: true, message: `${data.name || 'Collection'} floor price: ${floor} G`, data };
          }
          return { success: false, message: 'Collection not found in database' };
        } catch (e) {
          return { success: false, message: 'Failed to fetch floor price' };
        }
      }

      case 'check_listings': {
        const addr = params.collection_address as string;
        if (!addr) return { success: false, message: 'Collection address required' };
        try {
          const { data, count } = await (supabase as any)
            .from('marketplace_items')
            .select('*', { count: 'exact', head: true })
            .eq('collection_address', addr.toLowerCase())
            .eq('is_active', true);
          return { success: true, message: `${count || 0} active listings found`, data: { count } };
        } catch {
          return { success: false, message: 'Failed to check listings' };
        }
      }

      case 'check_nft_ownership': {
        const walletAddr = (params.wallet_address as string) || address;
        const collection = params.collection_address as string;
        if (!walletAddr) return { success: false, message: 'Wallet address required' };
        try {
          const query = (supabase as any)
            .from('nft_metadata')
            .select('token_id, name', { count: 'exact' })
            .eq('owner_address', walletAddr.toLowerCase());
          if (collection) query.eq('collection_address', collection.toLowerCase());
          const { count } = await query;
          return { success: true, message: `Wallet owns ${count || 0} NFTs${collection ? ' in this collection' : ''}`, data: { count } };
        } catch {
          return { success: false, message: 'Failed to check ownership' };
        }
      }

      case 'check_balance': {
        // This is informational — tell user to check their wallet
        return { success: true, message: 'Your G token balance is shown in your connected wallet. Check the top of the page or your wallet extension.' };
      }

      case 'show_gas_price': {
        try {
          const res = await fetch('https://rpc.gravity.xyz', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ jsonrpc: '2.0', method: 'eth_gasPrice', params: [], id: 1 }),
          });
          const data = await res.json();
          const gasPriceGwei = parseInt(data.result, 16) / 1e9;
          return { success: true, message: `Current Gravity Chain gas price: ${gasPriceGwei.toFixed(4)} Gwei`, data: { gasPriceGwei } };
        } catch {
          return { success: false, message: 'Failed to fetch gas price' };
        }
      }

      case 'explain_fees': {
        return {
          success: true,
          message: [
            '**Lumio Platform Fees:**',
            '- Collection deployment: **1,500 G**',
            '- Token creation (Launchpad): **2,000 G**',
            '- Presale creation: **4,000 G** total',
            '- Marketplace listing: **Free** (Lumio Factory) / **2 G** (Open Market)',
            '- Sale royalty: Set by creator (0-10%)',
            '- Platform commission: **2.5%** on sales',
            '- Presale platform fee: **10%** of contributions',
          ].join('\n'),
        };
      }

      case 'query_database': {
        const table = params.table as string;
        const filters = params.filters as Record<string, unknown> || {};
        const selectFields = (params.select as string) || '*';
        const limit = (params.limit as number) || 10;
        const allowedTables = ['nft_metadata', 'user_contracts', 'marketplace_items', 'external_marketplace_items', 'marketplace_collections', 'activities'];
        if (!table || !allowedTables.includes(table)) {
          return { success: false, message: `Cannot query table "${table}". Allowed: ${allowedTables.join(', ')}` };
        }
        try {
          let query = (supabase as any).from(table).select(selectFields, { count: 'exact' }).limit(limit);
          for (const [key, value] of Object.entries(filters)) {
            if (typeof value === 'string') {
              query = query.eq(key, value.toLowerCase());
            } else {
              query = query.eq(key, value);
            }
          }
          const { data, count, error } = await query;
          if (error) return { success: false, message: `Query error: ${error.message}` };
          const summary = `Found ${count ?? data?.length ?? 0} results from ${table}`;
          return { success: true, message: summary, data: { results: data, count } };
        } catch (e: any) {
          return { success: false, message: `Database query failed: ${e.message || 'Unknown error'}` };
        }
      }

      // DeepSearch actions — data already fetched by edge function, these are display/nav shortcuts
      case 'deep_search_wallet': {
        const addr = (params.address as string) || address;
        if (addr) navigate(`/profile/${addr}`);
        return { success: true, message: `DeepSearch results for wallet are shown above. Opening profile.`, navigateTo: `/profile/${addr}` };
      }

      case 'deep_search_transaction': {
        const txHash = params.tx_hash as string;
        if (txHash) {
          return { success: true, message: `Transaction details shown above. View on explorer: https://explorer.gravity.xyz/tx/${txHash}` };
        }
        return { success: false, message: 'Transaction hash required' };
      }

      case 'deep_search_tokens': {
        const addr = (params.address as string) || address;
        if (addr) navigate(`/profile/${addr}`);
        return { success: true, message: `Token holdings shown above.`, navigateTo: `/profile/${addr}` };
      }

      case 'check_token_price': {
        return { success: true, message: `Token price data shown above. Visit /launchpad for live DegenSwap prices.` };
      }

      default:
        return { success: false, message: `Unknown read action: ${type}` };
    }
  }, [navigate, address]);

  /**
   * Execute a write action. This prepares the params and returns
   * an execution descriptor that the calling component will use
   * to call the appropriate marketplace hook (since hooks can only
   * be called inside React components).
   */
  const prepareWriteAction = useCallback((action: AIAction): {
    hookName: string;
    hookParams: Record<string, unknown>;
    confirmMessage: string;
  } | null => {
    if (!isConnected) return null;

    const { type, params } = action;
    const def = ACTION_REGISTRY[type];
    if (!def?.requiresWallet) return null;

    // Safety check
    const cost = parseFloat(action.estimatedCost || '0');
    const threshold = def.safetyThreshold || Infinity;

    const confirmMessage = cost > threshold
      ? `This action costs ~${cost} G which exceeds the safety threshold of ${threshold} G. Are you sure?`
      : `Execute: ${action.label}${action.description ? ` — ${action.description}` : ''}`;

    switch (type) {
      case 'list_nft':
        return {
          hookName: 'marketplace.listNFT',
          hookParams: {
            collectionAddress: params.collection_address,
            tokenId: params.token_id,
            price: params.price,
          },
          confirmMessage,
        };

      case 'delist_nft':
        return {
          hookName: 'marketplace.delistNFT',
          hookParams: {
            collectionAddress: params.collection_address,
            tokenId: params.token_id,
          },
          confirmMessage,
        };

      case 'buy_nft':
        return {
          hookName: 'marketplace.buyNFT',
          hookParams: {
            collectionAddress: params.collection_address,
            tokenId: params.token_id,
            price: params.price,
          },
          confirmMessage,
        };

      case 'make_offer':
        return {
          hookName: 'marketplace.makeOffer',
          hookParams: {
            collectionAddress: params.collection_address,
            tokenId: params.token_id,
            price: params.price,
            duration: params.duration || 7,
          },
          confirmMessage,
        };

      case 'accept_offer':
        return {
          hookName: 'marketplace.acceptOffer',
          hookParams: {
            collectionAddress: params.collection_address,
            tokenId: params.token_id,
            offerIndex: params.offer_index,
          },
          confirmMessage,
        };

      case 'cancel_offer':
        return {
          hookName: 'marketplace.cancelOffer',
          hookParams: {
            collectionAddress: params.collection_address,
            tokenId: params.token_id,
            offerIndex: params.offer_index,
          },
          confirmMessage,
        };

      case 'make_collection_offer':
        return {
          hookName: 'marketplace.makeCollectionOffer',
          hookParams: {
            collectionAddress: params.collection_address,
            quantity: params.quantity || 1,
            price: params.price,
            duration: params.duration || 7,
          },
          confirmMessage,
        };

      case 'mint_nft':
        return {
          hookName: 'nft.mint',
          hookParams: {
            collectionAddress: params.collection_address,
            amount: params.amount || 1,
            price: params.price,
            phaseId: params.phase_id,
          },
          confirmMessage,
        };

      case 'transfer_nft':
        return {
          hookName: 'nft.transfer',
          hookParams: {
            collectionAddress: params.collection_address,
            tokenId: params.token_id,
            toAddress: params.to_address,
          },
          confirmMessage,
        };

      case 'create_collection':
      case 'deploy_collection':
        return {
          hookName: 'factory.createCollection',
          hookParams: {
            name: params.name,
            symbol: params.symbol,
            maxSupply: params.max_supply,
            mintPrice: params.mint_price,
            royaltyFee: params.royalty_fee,
            baseUri: params.base_uri || '',
            description: params.description,
          },
          confirmMessage: `Deploy new collection "${params.name}" — Platform fee: 1,500 G`,
        };

      case 'set_base_uri':
        return {
          hookName: 'collection.setBaseURI',
          hookParams: {
            collectionAddress: params.collection_address,
            baseUri: params.base_uri,
          },
          confirmMessage: `Set base URI for ${params.collection_address} to ${params.base_uri}`,
        };

      case 'create_auction':
        return {
          hookName: 'marketplace.createAuction',
          hookParams: {
            collectionAddress: params.collection_address,
            tokenId: params.token_id,
            startingPrice: params.starting_price,
            duration: params.duration,
          },
          confirmMessage,
        };

      case 'place_bid':
        return {
          hookName: 'marketplace.placeBid',
          hookParams: {
            collectionAddress: params.collection_address,
            tokenId: params.token_id,
            bidAmount: params.bid_amount,
          },
          confirmMessage,
        };

      case 'create_token':
        return {
          hookName: 'launchpad.createToken',
          hookParams: {
            name: params.name,
            symbol: params.symbol,
            initialSupply: params.initial_supply,
            maxSupply: params.max_supply,
            features: params.features,
          },
          confirmMessage: `Deploy token "${params.name}" ($${params.symbol}) — Cost: 2,000 G`,
        };

      case 'create_presale':
        return {
          hookName: 'launchpad.createPresale',
          hookParams: {
            projectId: params.project_id,
            softCap: params.soft_cap,
            hardCap: params.hard_cap,
            minContribution: params.min_contribution,
            maxContribution: params.max_contribution,
            duration: params.duration,
          },
          confirmMessage: `Create presale — Cost: 4,000 G total`,
        };

      case 'contribute_presale':
        return {
          hookName: 'launchpad.contribute',
          hookParams: {
            projectId: params.project_id,
            amount: params.amount,
          },
          confirmMessage,
        };

      case 'claim_tokens':
        return {
          hookName: 'launchpad.claimTokens',
          hookParams: {
            projectId: params.project_id,
          },
          confirmMessage: `Claim your tokens from presale #${params.project_id}`,
        };

      case 'request_refund':
        return {
          hookName: 'launchpad.requestRefund',
          hookParams: {
            projectId: params.project_id,
          },
          confirmMessage: `Request refund from presale #${params.project_id}`,
        };

      // DegenSwap write actions
      case 'swap_tokens':
        return {
          hookName: 'degenSwap.swap',
          hookParams: {
            tokenAddress: params.token_address,
            amountIn: params.amount_in,
            direction: params.direction || 'buy', // 'buy' = G→Token, 'sell' = Token→G
            slippage: params.slippage || 0.5,
          },
          confirmMessage: `Swap ${params.amount_in} ${params.direction === 'sell' ? 'tokens for G' : 'G for tokens'}`,
        };

      case 'add_liquidity':
        return {
          hookName: 'degenSwap.addLiquidity',
          hookParams: {
            tokenAddress: params.token_address,
            amountToken: params.amount_token,
            amountG: params.amount_g,
          },
          confirmMessage: `Add liquidity: ${params.amount_token} tokens + ${params.amount_g} G`,
        };

      case 'remove_liquidity':
        return {
          hookName: 'degenSwap.removeLiquidity',
          hookParams: {
            tokenAddress: params.token_address,
            lpShares: params.lp_shares,
            percentage: params.percentage || 100,
          },
          confirmMessage: `Remove ${params.percentage || 100}% of liquidity`,
        };

      case 'create_pool':
        return {
          hookName: 'degenSwap.createPool',
          hookParams: {
            tokenAddress: params.token_address,
            initialTokenAmount: params.initial_token_amount,
            initialGAmount: params.initial_g_amount,
          },
          confirmMessage: `Create new pool with ${params.initial_token_amount} tokens + ${params.initial_g_amount} G`,
        };

      case 'place_limit_order':
        return {
          hookName: 'degenSwap.placeLimitOrder',
          hookParams: {
            tokenAddress: params.token_address,
            orderType: params.order_type || 'buy',
            amount: params.amount,
            targetPrice: params.target_price,
          },
          confirmMessage: `Place ${params.order_type || 'buy'} limit order: ${params.amount} @ ${params.target_price} G`,
        };

      case 'cancel_limit_order':
        return {
          hookName: 'degenSwap.cancelLimitOrder',
          hookParams: {
            orderId: params.order_id,
            tokenAddress: params.token_address,
          },
          confirmMessage: `Cancel limit order #${params.order_id}`,
        };

      default:
        return null;
    }
  }, [isConnected]);

  return {
    pendingActions,
    addActions,
    clearActions,
    updateAction,
    executeReadAction,
    prepareWriteAction,
    ACTION_REGISTRY,
  };
}
