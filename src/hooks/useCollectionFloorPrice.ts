import { useEffect, useState } from "react";
import { createPublicClient, http, formatEther } from "viem";
import { MARKETPLACE_ABI, MARKETPLACE_CONTRACT_ADDRESS, getMarketplaceConfigForChain, MONAD_CONTRACTS } from "@/config/contracts";
import { supabase } from "@/integrations/supabase/client";
import { gravityChain, monadChain } from "@/config/chains";

/**
 * Get the correct marketplace contract + public client for a given chain
 */
function getMarketplaceForChain(chainId?: number) {
  const isMonad = chainId === monadChain.id;
  const chain = isMonad ? monadChain : gravityChain;
  const address = isMonad ? MONAD_CONTRACTS.MARKETPLACE : MARKETPLACE_CONTRACT_ADDRESS;
  const client = createPublicClient({
    chain: chain as any,
    transport: http(isMonad ? monadChain.rpcUrls.default.http[0] : undefined),
  });
  return { client, address, chain };
}

/**
 * Reusable hook to get the current floor price of a collection from the blockchain
 * Chain-aware: reads from the correct marketplace contract based on chainId
 */
export function useCollectionFloorPrice(collectionAddress: string | undefined, chainId?: number) {
  const [floorPrice, setFloorPrice] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!collectionAddress) {
      setFloorPrice(0);
      setLoading(false);
      return;
    }

    let isMounted = true;

    const fetchFloorPrice = async () => {
      try {
        setLoading(true);
        setError(null);

        const { data: allNFTs } = await supabase
          .from("nft_metadata")
          .select("token_id")
          .eq("collection_address", collectionAddress.toLowerCase());

        if (!allNFTs || allNFTs.length === 0) {
          if (isMounted) {
            setFloorPrice(0);
            setLoading(false);
          }
          return;
        }

        const { client: publicClient, address: marketplaceAddress } = getMarketplaceForChain(chainId);

        const listingPromises = allNFTs.map((nft) =>
          publicClient
            .readContract({
              address: marketplaceAddress as `0x${string}`,
              abi: MARKETPLACE_ABI,
              functionName: "listings",
              args: [collectionAddress as `0x${string}`, BigInt(nft.token_id)],
            } as any)
            .catch(() => null) as Promise<any>
        );

        const listings = await Promise.all(listingPromises);

        const activePrices: number[] = [];
        listings.forEach((listing: any) => {
          if (listing && listing[4]) {
            const price = Number(formatEther(listing[3]));
            if (price > 0) {
              activePrices.push(price);
            }
          }
        });

        if (isMounted) {
          const calculatedFloorPrice = activePrices.length > 0 ? Math.min(...activePrices) : 0;
          setFloorPrice(calculatedFloorPrice);
          setLoading(false);
        }
      } catch (err: any) {
        console.error(`Error fetching floor price for ${collectionAddress}:`, err);
        if (isMounted) {
          setError(err.message || "Failed to fetch floor price");
          setFloorPrice(0);
          setLoading(false);
        }
      }
    };

    fetchFloorPrice();

    return () => {
      isMounted = false;
    };
  }, [collectionAddress, chainId]);

  return { floorPrice, loading, error };
}

/**
 * Batch hook to get floor prices for multiple collections
 * More efficient than calling useCollectionFloorPrice multiple times
 */
export function useCollectionFloorPrices(collectionAddresses: string[]) {
  const [floorPrices, setFloorPrices] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!collectionAddresses || collectionAddresses.length === 0) {
      setFloorPrices({});
      setLoading(false);
      return;
    }

    let isMounted = true;

    const fetchFloorPrices = async () => {
      try {
        setLoading(true);
        setError(null);

        // Create clients for both chains
        const gravityClient = createPublicClient({
          chain: gravityChain,
          transport: http(),
        });
        
        const monadClient = createPublicClient({
          chain: monadChain as any,
          transport: http(monadChain.rpcUrls.default.http[0]),
        });

        const priceMap: Record<string, number> = {};

        // Fetch chain_id info from DB to know which marketplace to query
        const { data: chainData } = await supabase
          .from('nft_metadata')
          .select('collection_address, chain_id')
          .in('collection_address', collectionAddresses.map(a => a.toLowerCase()));

        const chainMap = new Map<string, number>();
        (chainData || []).forEach(item => {
          if (item.chain_id) chainMap.set(item.collection_address, item.chain_id);
        });

        await Promise.all(
          collectionAddresses.map(async (collectionAddress) => {
            try {
              const { data: allNFTs } = await supabase
                .from("nft_metadata")
                .select("token_id")
                .eq("collection_address", collectionAddress.toLowerCase());

              if (!allNFTs || allNFTs.length === 0) {
                priceMap[collectionAddress] = 0;
                return;
              }

              const collChainId = chainMap.get(collectionAddress.toLowerCase());
              const isMonad = collChainId === monadChain.id;
              const client = isMonad ? monadClient : gravityClient;
              const marketAddr = isMonad ? MONAD_CONTRACTS.MARKETPLACE : MARKETPLACE_CONTRACT_ADDRESS;

              const listingPromises = allNFTs.map((nft) =>
                client
                  .readContract({
                    address: marketAddr as `0x${string}`,
                    abi: MARKETPLACE_ABI,
                    functionName: "listings",
                    args: [collectionAddress as `0x${string}`, BigInt(nft.token_id)],
                  } as any)
                  .catch(() => null) as Promise<any>
              );

              const listings = await Promise.all(listingPromises);

              const activePrices: number[] = [];
              listings.forEach((listing: any) => {
                if (listing && listing[4]) {
                  const price = Number(formatEther(listing[3]));
                  if (price > 0) {
                    activePrices.push(price);
                  }
                }
              });

              priceMap[collectionAddress] = activePrices.length > 0 ? Math.min(...activePrices) : 0;
            } catch (err) {
              console.error(`Error fetching floor price for ${collectionAddress}:`, err);
              priceMap[collectionAddress] = 0;
            }
          })
        );

        if (isMounted) {
          setFloorPrices(priceMap);
          setLoading(false);
        }
      } catch (err: any) {
        console.error("Error fetching floor prices:", err);
        if (isMounted) {
          setError(err.message || "Failed to fetch floor prices");
          setFloorPrices({});
          setLoading(false);
        }
      }
    };

    fetchFloorPrices();

    return () => {
      isMounted = false;
    };
  }, [collectionAddresses.join(",")]);

  return { floorPrices, loading, error };
}
