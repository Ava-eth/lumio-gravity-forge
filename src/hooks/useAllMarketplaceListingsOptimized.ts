import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { usePublicClient } from 'wagmi';
import { createPublicClient, http } from 'viem';
import { supabase } from '@/integrations/supabase/client';
import {
  MARKETPLACE_CONTRACT_ADDRESS,
  MARKETPLACE_ABI,
  MARKETPLACE_V1_CONTRACT_ADDRESS,
  MARKETPLACE_V1_ABI,
  MONAD_CONTRACTS,
} from '@/config/contracts';
import { gravityChain, monadChain } from '@/config/chains';
import { toast } from 'sonner';

const DEBUG = import.meta.env.DEV && false;

export interface AllMarketplaceListing {
  collection: string;
  tokenId: bigint;
  seller: string;
  price: bigint;
  isPrivate: boolean;
  allowedBuyer: string;
  marketplace: 'v1' | 'v2';
  chainId: number;
  currency: 'G' | 'MON' | 'ETH';
  metadata: {
    name: string;
    description: string;
    image: string;
    attributes: any[];
  };
}

export interface AllMarketplaceAuction {
  collection: string;
  tokenId: bigint;
  seller: string;
  startingPrice: bigint;
  highestBid: bigint;
  highestBidder: string;
  endTime: bigint;
  chainId: number;
  currency: 'G' | 'MON' | 'ETH';
  metadata: {
    name: string;
    description: string;
    image: string;
    attributes: any[];
  };
}

// Dedicated chain clients
const gravityClient = createPublicClient({ chain: gravityChain, transport: http(gravityChain.rpcUrls.default.http[0]) });
const monadClient = createPublicClient({ chain: monadChain, transport: http(monadChain.rpcUrls.default.http[0]) });

const MONAD_MARKETPLACE = MONAD_CONTRACTS.MARKETPLACE.toLowerCase();
const GRAVITY_V2_MARKETPLACE = MARKETPLACE_CONTRACT_ADDRESS.toLowerCase();
const GRAVITY_V1_MARKETPLACE = MARKETPLACE_V1_CONTRACT_ADDRESS.toLowerCase();

export const useAllMarketplaceListingsOptimized = () => {
  const publicClient = usePublicClient();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const { data, isLoading, refetch, error } = useQuery({
    queryKey: ['all-marketplace-listings-optimized'],
    queryFn: async () => {
      // Pull active listings directly from DB (multi-chain) — Monad, Gravity V2, Gravity V1
      const { data: items, error: itemsError } = await supabase
        .from('marketplace_items')
        .select('contract_address, token_id, seller_wallet_address, price, currency, chain_id, marketplace_contract, listing_type, is_active')
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(500);

      if (itemsError) {
        DEBUG && console.error('marketplace_items query error:', itemsError);
        return { listings: [], auctions: [] };
      }

      const fixed = (items || []).filter((i: any) => i.listing_type !== 'auction');
      const auctionRows = (items || []).filter((i: any) => i.listing_type === 'auction');

      // Batch fetch metadata
      const byCollection = new Map<string, number[]>();
      [...fixed, ...auctionRows].forEach((i: any) => {
        const addr = i.contract_address?.toLowerCase();
        const tid = Number(i.token_id);
        if (!addr || isNaN(tid)) return;
        if (!byCollection.has(addr)) byCollection.set(addr, []);
        byCollection.get(addr)!.push(tid);
      });

      const metaResults = await Promise.all(
        Array.from(byCollection.entries()).map(async ([addr, ids]) => {
          const { data } = await supabase
            .from('nft_metadata')
            .select('collection_address, token_id, name, description, image_url, attributes')
            .eq('collection_address', addr)
            .in('token_id', ids);
          return data || [];
        })
      );
      const metaMap = new Map<string, any>();
      metaResults.flat().forEach((m: any) => {
        metaMap.set(`${m.collection_address?.toLowerCase()}_${m.token_id}`, m);
      });

      const buildMeta = (collection: string, tokenId: number) => {
        const m = metaMap.get(`${collection.toLowerCase()}_${tokenId}`);
        return {
          name: m?.name || `Token #${tokenId}`,
          description: m?.description || '',
          image: m?.image_url || '',
          attributes: Array.isArray(m?.attributes) ? m.attributes : [],
        };
      };

      const currencyFor = (chainId: number, fallback?: string): 'G' | 'MON' | 'ETH' => {
        if (chainId === monadChain.id) return 'MON';
        if (chainId === 8453) return 'ETH';
        if (fallback === 'MON' || fallback === 'ETH' || fallback === 'G') return fallback as any;
        return 'G';
      };

      const listings: AllMarketplaceListing[] = fixed.map((i: any) => {
        const chainId = Number(i.chain_id) || gravityChain.id;
        const mc = (i.marketplace_contract || '').toLowerCase();
        const isV1 = mc === GRAVITY_V1_MARKETPLACE;
        const tokenId = Number(i.token_id);
        const priceWei = (() => {
          try { return BigInt(Math.round(Number(i.price) * 1e18)); } catch { return 0n; }
        })();
        return {
          collection: i.contract_address,
          tokenId: BigInt(tokenId),
          seller: i.seller_wallet_address || '0x0000000000000000000000000000000000000000',
          price: priceWei,
          isPrivate: false,
          allowedBuyer: '0x0000000000000000000000000000000000000000',
          marketplace: isV1 ? 'v1' : 'v2',
          chainId,
          currency: currencyFor(chainId, i.currency),
          metadata: buildMeta(i.contract_address, tokenId),
        };
      });

      const auctions: AllMarketplaceAuction[] = auctionRows.map((i: any) => {
        const chainId = Number(i.chain_id) || gravityChain.id;
        const tokenId = Number(i.token_id);
        const priceWei = (() => {
          try { return BigInt(Math.round(Number(i.price) * 1e18)); } catch { return 0n; }
        })();
        return {
          collection: i.contract_address,
          tokenId: BigInt(tokenId),
          seller: i.seller_wallet_address || '0x0000000000000000000000000000000000000000',
          startingPrice: priceWei,
          highestBid: 0n,
          highestBidder: '0x0000000000000000000000000000000000000000',
          endTime: 0n,
          chainId,
          currency: currencyFor(chainId, i.currency),
          metadata: buildMeta(i.contract_address, tokenId),
        };
      });

      DEBUG && console.log(`📦 listings=${listings.length} auctions=${auctions.length} (multi-chain)`);
      return { listings, auctions };
    },
    refetchInterval: 60_000,
    staleTime: 30_000,
  });

  const listings = data?.listings || [];
  const auctions = data?.auctions || [];

  if (error) console.error('Marketplace listings query error:', error);

  const refresh = async () => {
    setIsRefreshing(true);
    try {
      toast.info('Refreshing marketplace listings...');
      await refetch();
      toast.success('Marketplace updated');
    } finally {
      setIsRefreshing(false);
    }
  };

  return {
    listings,
    auctions,
    loading: isLoading,
    isRefreshing,
    refresh,
    totalListings: listings.length,
    totalAuctions: auctions.length,
  };
};
