import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { usePublicClient, PublicClient } from 'wagmi';
import { supabase } from '@/integrations/supabase/client';
import { 
  MARKETPLACE_CONTRACT_ADDRESS, 
  MARKETPLACE_ABI,
  MARKETPLACE_V1_CONTRACT_ADDRESS,
  MARKETPLACE_V1_ABI 
} from '@/config/contracts';
import { useWallet } from '@/hooks/useWallet';
import { toast } from 'sonner';
import { resolveUrl } from '@/lib/ipfs-resolver';

const DEBUG = import.meta.env.DEV && false;

// ERC721 ABI for tokenURI fallback
const ERC721_ABI = [
  {
    inputs: [{ name: 'tokenId', type: 'uint256' }],
    name: 'tokenURI',
    outputs: [{ name: '', type: 'string' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const;

/**
 * Fetch NFT metadata from blockchain (tokenURI) when database has empty image
 */
async function fetchMetadataFromBlockchain(
  publicClient: PublicClient,
  collectionAddress: string,
  tokenId: string
): Promise<{ name?: string; description?: string; image?: string; attributes?: any[] } | null> {
  try {
    DEBUG && console.log(`🔗 Fetching tokenURI for ${collectionAddress}/${tokenId} from blockchain...`);
    
    // Get tokenURI from blockchain
    const tokenURI = await publicClient.readContract({
      address: collectionAddress as `0x${string}`,
      abi: ERC721_ABI,
      functionName: 'tokenURI',
      args: [BigInt(tokenId)],
    }) as string;
    
    if (!tokenURI) {
      DEBUG && console.warn(`⚠️ No tokenURI returned for ${collectionAddress}/${tokenId}`);
      return null;
    }
    
    DEBUG && console.log(`📍 TokenURI: ${tokenURI}`);
    
    // Fetch metadata JSON from URI
    const metadataUrl = resolveUrl(tokenURI) || tokenURI;
    
    const response = await fetch(metadataUrl, {
      signal: AbortSignal.timeout(10000), // 10 second timeout
    });
    
    if (!response.ok) {
      DEBUG && console.warn(`⚠️ Metadata fetch failed: ${response.status} for ${metadataUrl}`);
      return null;
    }
    
    const metadata = await response.json();
    
    // Convert IPFS image URLs
    const imageUrl = resolveUrl(metadata.image) || '';
    
    DEBUG && console.log(`✅ Fetched metadata from blockchain for ${collectionAddress}/${tokenId}:`, {
      name: metadata.name,
      hasImage: !!imageUrl,
    });
    
    return {
      name: metadata.name,
      description: metadata.description,
      image: imageUrl,
      attributes: metadata.attributes,
    };
  } catch (error) {
    DEBUG && console.warn(`⚠️ Error fetching from blockchain for ${collectionAddress}/${tokenId}:`, error);
    return null;
  }
}

export interface AllMarketplaceListing {
  collection: string;
  tokenId: bigint;
  seller: string;
  price: bigint;
  isPrivate: boolean;
  allowedBuyer: string;
  marketplace: 'v1' | 'v2'; // Track which marketplace
  metadata: {
    name: string;
    description: string;
    image: string;
    attributes: any[];
  };
}

// V2 Marketplace Auction struct - simplified (no private auctions)
export interface AllMarketplaceAuction {
  collection: string;
  tokenId: bigint;
  seller: string;
  startingPrice: bigint;  // V2 renamed from minBid
  highestBid: bigint;
  highestBidder: string;
  endTime: bigint;
  metadata: {
    name: string;
    description: string;
    image: string;
    attributes: any[];
  };
}

export const useAllMarketplaceListingsOptimized = () => {
  const publicClient = usePublicClient();
  const { address: currentUserAddress } = useWallet();
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Fetch all active marketplace listings and auctions from blockchain with auto-refresh
  const { data, isLoading, refetch, error } = useQuery({
    queryKey: ['all-marketplace-listings-optimized'], // Removed currentUserAddress - marketplace data is public
    queryFn: async () => {
      // Get all NFTs owned by BOTH V1 and V2 marketplace contracts
      let v1MarketplaceNFTs: any[] = [];
      let v2MarketplaceNFTs: any[] = [];
      
      try {
        // Query NFTs in V2 marketplace escrow
        const { data: v2Data, error: v2Error } = await supabase
          .from('nft_metadata')
          .select('*')
          .eq('owner_address', MARKETPLACE_CONTRACT_ADDRESS.toLowerCase())
          .order('token_id', { ascending: true });
        
        if (v2Error) {
          DEBUG && console.error('Supabase V2 marketplace query error:', v2Error);
        } else {
          v2MarketplaceNFTs = v2Data || [];
        }

        // Query NFTs in V1 marketplace escrow (legacy listings)
        const { data: v1Data, error: v1Error } = await supabase
          .from('nft_metadata')
          .select('*')
          .eq('owner_address', MARKETPLACE_V1_CONTRACT_ADDRESS.toLowerCase())
          .order('token_id', { ascending: true });
        
        if (v1Error) {
          DEBUG && console.error('Supabase V1 marketplace query error:', v1Error);
        } else {
          v1MarketplaceNFTs = v1Data || [];
        }

        DEBUG && console.log(`📦 Marketplace NFTs: V1=${v1MarketplaceNFTs.length}, V2=${v2MarketplaceNFTs.length}`);
        
      } catch (e) {
        console.error('Supabase connection error:', e);
        return { listings: [], auctions: [] };
      }

      if (!publicClient) {
        console.warn('Missing publicClient');
        return { listings: [], auctions: [] };
      }

      const activeListings: AllMarketplaceListing[] = [];
      const activeAuctions: AllMarketplaceAuction[] = [];
      let successCount = 0;
      let errorCount = 0;

      // Process V2 marketplace NFTs
      for (const nft of v2MarketplaceNFTs) {
        try {
          // Check for listing
          let listingData;
          try {
            listingData = await publicClient.readContract({
              address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
              abi: MARKETPLACE_ABI,
              functionName: 'listings',
              args: [nft.collection_address as `0x${string}`, BigInt(nft.token_id)],
            } as any) as readonly [string, bigint, string, bigint, boolean, boolean, string];
          } catch (e) {
            console.debug(`Failed to read listing for ${nft.collection_address}/${nft.token_id}:`, e);
            errorCount++;
            continue;
          }

          const [, , seller, price, active, isPrivate, allowedBuyer] = listingData;

          if (active) {
            // Get image from database, fallback to blockchain if empty
            let imageUrl = resolveUrl(nft.image_url) || '';
            let name = nft.name || `Token #${nft.token_id}`;
            let description = nft.description || '';
            let attributes = Array.isArray(nft.attributes) ? nft.attributes : [];
            
            // If image is empty, try fetching from blockchain
            if (!imageUrl) {
              DEBUG && console.log(`🔄 Empty image for ${nft.collection_address}/${nft.token_id}, fetching from blockchain...`);
              const blockchainMetadata = await fetchMetadataFromBlockchain(publicClient, nft.collection_address, nft.token_id);
              if (blockchainMetadata) {
                imageUrl = blockchainMetadata.image || '';
                name = blockchainMetadata.name || name;
                description = blockchainMetadata.description || description;
                attributes = blockchainMetadata.attributes || attributes;
              }
            }
            
            activeListings.push({
              collection: nft.collection_address,
              tokenId: BigInt(nft.token_id),
              seller,
              price,
              isPrivate,
              allowedBuyer,
              marketplace: 'v2', // Mark as V2 listing
              metadata: {
                name,
                description,
                image: imageUrl,
                attributes,
              },
            });
            successCount++;
          }

          // Check for auction (V2 struct: collection, tokenId, seller, startingPrice, highestBid, highestBidder, endTime, active)
          let auctionData;
          try {
            auctionData = await publicClient.readContract({
              address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
              abi: MARKETPLACE_ABI,
              functionName: 'auctions',
              args: [nft.collection_address as `0x${string}`, BigInt(nft.token_id)],
            } as any) as readonly [string, bigint, string, bigint, bigint, string, bigint, boolean];
          } catch (e) {
            console.debug(`Failed to read auction for ${nft.collection_address}/${nft.token_id}:`, e);
            errorCount++;
            continue;
          }

          const [, , auctionSeller, startingPrice, highestBid, highestBidder, endTime, auctionActive] = auctionData;

          if (auctionActive) {
            // Get image from database, fallback to blockchain if empty
            let auctionImageUrl = resolveUrl(nft.image_url) || '';
            let auctionName = nft.name || `Token #${nft.token_id}`;
            let auctionDescription = nft.description || '';
            let auctionAttributes = Array.isArray(nft.attributes) ? nft.attributes : [];
            
            // If image is empty, try fetching from blockchain
            if (!auctionImageUrl) {
              DEBUG && console.log(`🔄 Empty auction image for ${nft.collection_address}/${nft.token_id}, fetching from blockchain...`);
              const blockchainMetadata = await fetchMetadataFromBlockchain(publicClient, nft.collection_address, nft.token_id);
              if (blockchainMetadata) {
                auctionImageUrl = blockchainMetadata.image || '';
                auctionName = blockchainMetadata.name || auctionName;
                auctionDescription = blockchainMetadata.description || auctionDescription;
                auctionAttributes = blockchainMetadata.attributes || auctionAttributes;
              }
            }
            
            activeAuctions.push({
              collection: nft.collection_address,
              tokenId: BigInt(nft.token_id),
              seller: auctionSeller,
              startingPrice,
              highestBid,
              highestBidder,
              endTime,
              metadata: {
                name: auctionName,
                description: auctionDescription,
                image: auctionImageUrl,
                attributes: auctionAttributes,
              },
            });
            successCount++;
          }
        } catch (err) {
          console.error(`Error checking V2 listing/auction for ${nft.collection_address}/${nft.token_id}:`, err);
          errorCount++;
        }
      }

      // Process V1 marketplace NFTs (legacy listings)
      for (const nft of v1MarketplaceNFTs) {
        try {
          // Check for listing on V1 marketplace
          let listingData;
          try {
            listingData = await publicClient.readContract({
              address: MARKETPLACE_V1_CONTRACT_ADDRESS as `0x${string}`,
              abi: MARKETPLACE_V1_ABI,
              functionName: 'listings',
              args: [nft.collection_address as `0x${string}`, BigInt(nft.token_id)],
            } as any) as readonly [string, bigint, string, bigint, boolean, boolean, string];
          } catch (e) {
            console.debug(`Failed to read V1 listing for ${nft.collection_address}/${nft.token_id}:`, e);
            errorCount++;
            continue;
          }

          const [, , seller, price, active, isPrivate, allowedBuyer] = listingData;

          if (active) {
            // Get image from database, fallback to blockchain if empty
            let v1ImageUrl = resolveUrl(nft.image_url) || '';
            let v1Name = nft.name || `Token #${nft.token_id}`;
            let v1Description = nft.description || '';
            let v1Attributes = Array.isArray(nft.attributes) ? nft.attributes : [];
            
            // If image is empty, try fetching from blockchain
            if (!v1ImageUrl) {
              DEBUG && console.log(`🔄 Empty V1 image for ${nft.collection_address}/${nft.token_id}, fetching from blockchain...`);
              const blockchainMetadata = await fetchMetadataFromBlockchain(publicClient, nft.collection_address, nft.token_id);
              if (blockchainMetadata) {
                v1ImageUrl = blockchainMetadata.image || '';
                v1Name = blockchainMetadata.name || v1Name;
                v1Description = blockchainMetadata.description || v1Description;
                v1Attributes = blockchainMetadata.attributes || v1Attributes;
              }
            }
            
            activeListings.push({
              collection: nft.collection_address,
              tokenId: BigInt(nft.token_id),
              seller,
              price,
              isPrivate,
              allowedBuyer,
              marketplace: 'v1', // Mark as V1 listing
              metadata: {
                name: v1Name,
                description: v1Description,
                image: v1ImageUrl,
                attributes: v1Attributes,
              },
            });
            successCount++;
          }
          // Note: V1 marketplace doesn't have auctions
        } catch (err) {
          console.error(`Error checking V1 listing for ${nft.collection_address}/${nft.token_id}:`, err);
          errorCount++;
        }
      }

      DEBUG && console.log(`Marketplace query completed: ${activeListings.length} listings (V1+V2), ${activeAuctions.length} auctions (V2 only), ${successCount} successes, ${errorCount} errors`);
      return { listings: activeListings, auctions: activeAuctions };
    },
    enabled: !!publicClient,
    refetchInterval: 3600000, // 1 hour
    staleTime: 3500000,
  });

  const listings = data?.listings || [];
  const auctions = data?.auctions || [];

  // Log query errors for debugging
  if (error) {
    console.error('Marketplace listings query error:', error);
  }

  // Refresh marketplace state
  const refresh = async () => {
    if (!publicClient) {
      toast.error('Not connected to network');
      return;
    }

    setIsRefreshing(true);
    toast.info('Syncing all marketplace listings...');

    try {
      const { data: contracts } = await supabase
        .from('user_contracts')
        .select('contract_address, contract_name, base_uri');

      if (!contracts) {
        toast.warning('No contracts found');
        setIsRefreshing(false);
        return;
      }

      let syncedCount = 0;

      // Sync marketplace ownership for all contracts
      for (const contract of contracts) {
        try {
          // Check marketplace balance
          const balance = await publicClient.readContract({
            address: contract.contract_address as `0x${string}`,
            abi: [
              {
                inputs: [{ name: 'owner', type: 'address' }],
                name: 'balanceOf',
                outputs: [{ name: '', type: 'uint256' }],
                stateMutability: 'view',
                type: 'function',
              },
              {
                inputs: [{ name: 'tokenId', type: 'uint256' }],
                name: 'ownerOf',
                outputs: [{ name: '', type: 'address' }],
                stateMutability: 'view',
                type: 'function',
              },
            ],
            functionName: 'balanceOf',
            args: [MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`],
          } as any) as bigint;

          if (balance > 0n) {
            // Scan for marketplace-owned tokens and update database
            for (let tokenId = 0; tokenId < 100; tokenId++) {
              try {
                const owner = await publicClient.readContract({
                  address: contract.contract_address as `0x${string}`,
                  abi: [
                    {
                      inputs: [{ name: 'tokenId', type: 'uint256' }],
                      name: 'ownerOf',
                      outputs: [{ name: '', type: 'address' }],
                      stateMutability: 'view',
                      type: 'function',
                    },
                  ],
                  functionName: 'ownerOf',
                  args: [BigInt(tokenId)],
                } as any) as string;

                if (owner.toLowerCase() === MARKETPLACE_CONTRACT_ADDRESS.toLowerCase()) {
                  await supabase
                    .from('nft_metadata')
                    .update({ 
                      owner_address: MARKETPLACE_CONTRACT_ADDRESS.toLowerCase(),
                      last_synced_at: new Date().toISOString(),
                    })
                    .eq('collection_address', contract.contract_address.toLowerCase())
                    .eq('token_id', tokenId);

                  syncedCount++;
                }
              } catch (e) {
                // Token doesn't exist
              }
            }
          }
        } catch (err) {
          console.error(`Error syncing ${contract.contract_address}:`, err);
        }
      }

      toast.success(`Synced ${syncedCount} marketplace NFTs`);
      await refetch();
    } catch (error) {
      console.error('Error refreshing marketplace:', error);
      toast.error('Failed to sync marketplace');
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
