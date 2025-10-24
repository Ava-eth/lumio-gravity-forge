import { useState, useEffect } from 'react';
import { usePublicClient, useReadContract } from 'wagmi';
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI, NFT_COLLECTION_FACTORY_CONFIG, NFT_COLLECTION_ABI } from '@/config/contracts';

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

  // Get all collections from factory (same as Collections page)
  const { data: collections } = useReadContract({
    address: NFT_COLLECTION_FACTORY_CONFIG.address as `0x${string}`,
    abi: NFT_COLLECTION_FACTORY_CONFIG.abi,
    functionName: 'getDeployedCollections',
  });

  const fetchListings = async () => {
    if (!walletAddress || !publicClient || !collections || !(collections as string[]).length) {
      setListings([]);
      setAuctions([]);
      return;
    }

    setLoading(true);
    console.log(`📋 Fetching marketplace listings for ${walletAddress}`);

    const foundListings: MarketplaceListing[] = [];
    const foundAuctions: MarketplaceAuction[] = [];

    try {
      // Same approach as Collections page - iterate through all collections
      for (const collection of collections as string[]) {
        // Get token counter
        let tokenCounter = 0n;
        try {
          // @ts-ignore
          const result = await publicClient.readContract({
            address: collection as `0x${string}`,
            abi: NFT_COLLECTION_ABI,
            functionName: 'tokenCounter',
          });
          tokenCounter = result as bigint;
        } catch (err) {
          continue;
        }

        // Check each token for user's active listing/auction
        for (let tokenId = 0n; tokenId < tokenCounter; tokenId++) {
          try {
            // Verify NFT is in marketplace escrow
            // @ts-ignore
            const nftOwner = await publicClient.readContract({
              address: collection as `0x${string}`,
              abi: NFT_COLLECTION_ABI,
              functionName: 'ownerOf',
              args: [tokenId],
            }) as string;

            if (nftOwner.toLowerCase() !== MARKETPLACE_CONTRACT_ADDRESS.toLowerCase()) {
              continue;
            }

            // Check listing
            // @ts-ignore
            const listingData = await publicClient.readContract({
              address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
              abi: MARKETPLACE_ABI,
              functionName: 'listings',
              args: [collection as `0x${string}`, tokenId],
            });

            const [, , seller, price, active, isPrivate, allowedBuyer] = listingData as readonly [string, bigint, string, bigint, boolean, boolean, string];

            // Fetch metadata once
            let metadata = undefined;
            try {
              // @ts-ignore
              const tokenURIResult = await publicClient.readContract({
                address: collection as `0x${string}`,
                abi: NFT_COLLECTION_ABI,
                functionName: 'tokenURI',
                args: [tokenId],
              });
              let tokenURI = tokenURIResult as string;
              
              if (tokenURI.startsWith('ipfs://')) {
                tokenURI = tokenURI.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/');
              }

              let response = await fetch(tokenURI);
              
              if (response.status === 404 && !tokenURI.endsWith('.json')) {
                response = await fetch(`${tokenURI}.json`);
              }
              
              if (response.ok) {
                metadata = await response.json();
                if (metadata.image?.startsWith('ipfs://')) {
                  metadata.image = metadata.image.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/');
                }
              }
            } catch (metaErr) {
              console.error(`Failed to fetch metadata for ${collection}/${tokenId}:`, metaErr);
            }

            // Add listing if active and belongs to user
            if (active && seller.toLowerCase() === walletAddress.toLowerCase()) {
              foundListings.push({
                collection,
                tokenId,
                seller,
                price,
                active,
                isPrivate,
                metadata,
              });
            }

            // Check auction
            try {
              // @ts-ignore
              const auctionData = await publicClient.readContract({
                address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
                abi: MARKETPLACE_ABI,
                functionName: 'auctions',
                args: [collection as `0x${string}`, tokenId],
              });

              const [, , auctionSeller, minBid, highestBid, highestBidder, endTime, auctionActive, auctionIsPrivate, allowedBidder] = auctionData as readonly [string, bigint, string, bigint, bigint, string, bigint, boolean, boolean, string];

              if (auctionActive && auctionSeller.toLowerCase() === walletAddress.toLowerCase()) {
                foundAuctions.push({
                  collection,
                  tokenId,
                  seller: auctionSeller,
                  minBid,
                  highestBid,
                  highestBidder,
                  endTime,
                  active: auctionActive,
                  isPrivate: auctionIsPrivate,
                  metadata,
                });
              }
            } catch (auctionErr) {
              // Auction doesn't exist, continue
            }
          } catch (err) {
            console.error(`Error checking token ${tokenId} in ${collection}:`, err);
            continue;
          }
        }
      }

      console.log(`✅ Found ${foundListings.length} user listings and ${foundAuctions.length} user auctions`);
      setListings(foundListings);
      setAuctions(foundAuctions);
    } catch (error) {
      console.error('Error fetching user marketplace listings:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchListings();
  }, [walletAddress, publicClient, collections]);

  return {
    listings,
    auctions,
    loading,
    refetch: fetchListings,
  };
};

