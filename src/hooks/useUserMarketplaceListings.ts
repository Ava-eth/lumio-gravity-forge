import { useState, useEffect } from 'react';
import { usePublicClient } from 'wagmi';
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from '@/config/wagmi';
import { supabase } from '@/integrations/supabase/client';

const ERC721_ABI = [
  {
    inputs: [{ name: 'tokenId', type: 'uint256' }],
    name: 'tokenURI',
    outputs: [{ name: '', type: 'string' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const;

export interface MarketplaceListing {
  collection: string;
  tokenId: bigint;
  seller: string;
  price: bigint;
  active: boolean;
  isPrivate: boolean;
  metadata?: any;
}

export interface MarketplaceAuction {
  collection: string;
  tokenId: bigint;
  seller: string;
  minBid: bigint;
  highestBid: bigint;
  highestBidder: string;
  endTime: bigint;
  active: boolean;
  isPrivate: boolean;
  metadata?: any;
}

export const useUserMarketplaceListings = (walletAddress?: string) => {
  const publicClient = usePublicClient();
  const [listings, setListings] = useState<MarketplaceListing[]>([]);
  const [auctions, setAuctions] = useState<MarketplaceAuction[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchListings = async () => {
    if (!walletAddress || !publicClient) {
      setListings([]);
      setAuctions([]);
      return;
    }

    setLoading(true);
    console.log(`📋 Fetching marketplace listings for ${walletAddress}`);

    try {
      // FIXED: Query NFTs owned by marketplace from database first
      const { data: marketplaceNFTs } = await supabase
        .from('nft_metadata')
        .select('*')
        .eq('owner_address', MARKETPLACE_CONTRACT_ADDRESS.toLowerCase());

      if (!marketplaceNFTs || marketplaceNFTs.length === 0) {
        setListings([]);
        setAuctions([]);
        setLoading(false);
        return;
      }

      const foundListings: MarketplaceListing[] = [];
      const foundAuctions: MarketplaceAuction[] = [];

      // Check each escrowed NFT for active listing/auction owned by this user
      for (const nft of marketplaceNFTs) {
        try {
          // Check if listing exists for this NFT
          const listingData = await publicClient.readContract({
            address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
            abi: MARKETPLACE_ABI,
            functionName: 'listings',
            args: [nft.collection_address as `0x${string}`, BigInt(nft.token_id)],
          } as any);

          if (listingData) {
            const [collection, tokenIdBN, seller, price, active, isPrivate, allowedBuyer] = listingData as any[];
            
            // Check if this listing belongs to the user
            if (seller.toLowerCase() === walletAddress.toLowerCase() && active) {
              console.log(`✅ Found user listing: ${nft.name || 'NFT'} #${nft.token_id}`);

              const listing: MarketplaceListing = {
                collection: nft.collection_address,
                tokenId: BigInt(nft.token_id),
                seller,
                price: BigInt(price),
                active,
                isPrivate,
                metadata: {
                  name: nft.name || `Token #${nft.token_id}`,
                  description: nft.description || '',
                  image: nft.image_url || '',
                  attributes: Array.isArray(nft.attributes) ? nft.attributes : [],
                },
              };

              foundListings.push(listing);
            }
          }

          // Check if auction exists for this NFT
          const auctionData = await publicClient.readContract({
            address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
            abi: MARKETPLACE_ABI,
            functionName: 'auctions',
            args: [nft.collection_address as `0x${string}`, BigInt(nft.token_id)],
          } as any);

          if (auctionData) {
            const [collection, tokenIdBN, seller, minBid, highestBid, highestBidder, endTime, active, isPrivate, allowedBidder] = auctionData as any[];
            
            if (seller.toLowerCase() === walletAddress.toLowerCase() && active) {
              console.log(`✅ Found user auction: ${nft.name || 'NFT'} #${nft.token_id}`);

              const auction: MarketplaceAuction = {
                collection: nft.collection_address,
                tokenId: BigInt(nft.token_id),
                seller,
                minBid: BigInt(minBid),
                highestBid: BigInt(highestBid),
                highestBidder,
                endTime: BigInt(endTime),
                active,
                isPrivate,
                metadata: {
                  name: nft.name || `Token #${nft.token_id}`,
                  description: nft.description || '',
                  image: nft.image_url || '',
                  attributes: Array.isArray(nft.attributes) ? nft.attributes : [],
                },
              };

              foundAuctions.push(auction);
            }
          }
        } catch (nftError) {
          console.error(`Error checking NFT ${nft.collection_address}/${nft.token_id}:`, nftError);
        }
      }

      console.log(`✅ Found ${foundListings.length} listings and ${foundAuctions.length} auctions`);
      setListings(foundListings);
      setAuctions(foundAuctions);
    } catch (error) {
      console.error('Error fetching marketplace listings:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchListings();
  }, [walletAddress, publicClient]);

  return {
    listings,
    auctions,
    loading,
    refetch: fetchListings,
  };
};

