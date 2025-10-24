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
      // Get all user contracts to scan
      const { data: contracts } = await supabase
        .from('user_contracts')
        .select('contract_address, contract_name, base_uri')
        .order('deployed_at', { ascending: false });

      if (!contracts || contracts.length === 0) {
        setLoading(false);
        return;
      }

      const foundListings: MarketplaceListing[] = [];
      const foundAuctions: MarketplaceAuction[] = [];

      for (const contract of contracts) {
        try {
          // Scan token IDs for listings (0-99 range)
          for (let tokenId = 0; tokenId < 100; tokenId++) {
            try {
              // Check if listing exists
              const listingData = await publicClient.readContract({
                address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
                abi: MARKETPLACE_ABI,
                functionName: 'listings',
                args: [contract.contract_address as `0x${string}`, BigInt(tokenId)],
              } as any);

              if (listingData) {
                const [collection, tokenIdBN, seller, price, active, isPrivate, allowedBuyer] = listingData as any[];
                
                // Check if this listing belongs to the user
                if (seller.toLowerCase() === walletAddress.toLowerCase() && active) {
                  console.log(`✅ Found listing: ${contract.contract_name} #${tokenId}`);
                  
                  // Fetch metadata
                  let metadata: any = null;
                  try {
                    const tokenURI = await publicClient.readContract({
                      address: contract.contract_address as `0x${string}`,
                      abi: ERC721_ABI,
                      functionName: 'tokenURI',
                      args: [BigInt(tokenId)],
                    } as any) as string;

                    const httpUrl = tokenURI.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/');
                    const response = await fetch(httpUrl);
                    if (response.ok) {
                      metadata = await response.json();
                      if (metadata.image) {
                        metadata.image = metadata.image.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/');
                      }
                    }
                  } catch (metaError) {
                    console.error('Failed to fetch metadata:', metaError);
                  }

                  const listing: MarketplaceListing = {
                    collection: contract.contract_address,
                    tokenId: BigInt(tokenId),
                    seller,
                    price: BigInt(price),
                    active,
                    isPrivate,
                    metadata,
                  };

                  foundListings.push(listing);

                  // Auto-sync to database
                  await syncListingToDatabase(listing, contract.contract_name);
                }
              }

              // Check if auction exists
              const auctionData = await publicClient.readContract({
                address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
                abi: MARKETPLACE_ABI,
                functionName: 'auctions',
                args: [contract.contract_address as `0x${string}`, BigInt(tokenId)],
              } as any);

              if (auctionData) {
                const [collection, tokenIdBN, seller, minBid, highestBid, highestBidder, endTime, active, isPrivate, allowedBidder] = auctionData as any[];
                
                if (seller.toLowerCase() === walletAddress.toLowerCase() && active) {
                  console.log(`✅ Found auction: ${contract.contract_name} #${tokenId}`);
                  
                  // Fetch metadata
                  let metadata: any = null;
                  try {
                    const tokenURI = await publicClient.readContract({
                      address: contract.contract_address as `0x${string}`,
                      abi: ERC721_ABI,
                      functionName: 'tokenURI',
                      args: [BigInt(tokenId)],
                    } as any) as string;

                    const httpUrl = tokenURI.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/');
                    const response = await fetch(httpUrl);
                    if (response.ok) {
                      metadata = await response.json();
                      if (metadata.image) {
                        metadata.image = metadata.image.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/');
                      }
                    }
                  } catch (metaError) {
                    console.error('Failed to fetch metadata:', metaError);
                  }

                  const auction: MarketplaceAuction = {
                    collection: contract.contract_address,
                    tokenId: BigInt(tokenId),
                    seller,
                    minBid: BigInt(minBid),
                    highestBid: BigInt(highestBid),
                    highestBidder,
                    endTime: BigInt(endTime),
                    active,
                    isPrivate,
                    metadata,
                  };

                  foundAuctions.push(auction);
                }
              }
            } catch (tokenError) {
              // Token doesn't have listing/auction, continue
            }
          }
        } catch (contractError) {
          console.error(`Error scanning contract ${contract.contract_address}:`, contractError);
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

// Helper to sync listing to database
async function syncListingToDatabase(listing: MarketplaceListing, contractName: string) {
  try {
    // Update nft_metadata table
    await supabase
      .from('nft_metadata')
      .upsert({
        collection_address: listing.collection.toLowerCase(),
        token_id: Number(listing.tokenId),
        owner_address: listing.seller.toLowerCase(),
        name: listing.metadata?.name || `${contractName} #${listing.tokenId}`,
        description: listing.metadata?.description || '',
        image_url: listing.metadata?.image || '',
        attributes: listing.metadata?.attributes || [],
        is_listed: true,
        price: Number(listing.price) / 1e18,
        last_synced_at: new Date().toISOString(),
      }, {
        onConflict: 'collection_address,token_id',
      });
  } catch (error) {
    console.error('Failed to sync listing to database:', error);
  }
}
