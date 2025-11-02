import { useEffect, useState } from "react";
import { createPublicClient, http, formatEther } from "viem";
import { MARKETPLACE_ABI, MARKETPLACE_CONTRACT_ADDRESS } from "@/config/contracts";
import { supabase } from "@/integrations/supabase/client";
import { gravityChain } from "@/config/wagmi";

/**
 * Reusable hook to get the current floor price of a collection from the blockchain
 * Reads directly from the marketplace contract for accurate real-time data
 */
export function useCollectionFloorPrice(collectionAddress: string | undefined) {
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

        // Get all NFTs for this collection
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

        const publicClient = createPublicClient({
          chain: gravityChain,
          transport: http(),
        });

        // Check marketplace listings for each NFT
        const listingPromises = allNFTs.map((nft) =>
          publicClient
            .readContract({
              address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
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
            // active = index 4
            const price = Number(formatEther(listing[3])); // price = index 3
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
  }, [collectionAddress]);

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

        const publicClient = createPublicClient({
          chain: gravityChain,
          transport: http(),
        });

        const priceMap: Record<string, number> = {};

        // Fetch floor price for each collection
        await Promise.all(
          collectionAddresses.map(async (collectionAddress) => {
            try {
              // Get all NFTs for this collection
              const { data: allNFTs } = await supabase
                .from("nft_metadata")
                .select("token_id")
                .eq("collection_address", collectionAddress.toLowerCase());

              if (!allNFTs || allNFTs.length === 0) {
                priceMap[collectionAddress] = 0;
                return;
              }

              // Check marketplace listings for each NFT
              const listingPromises = allNFTs.map((nft) =>
                publicClient
                  .readContract({
                    address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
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
                  // active = index 4
                  const price = Number(formatEther(listing[3])); // price = index 3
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
  }, [collectionAddresses.join(",")]); // Use join to create stable dependency

  return { floorPrices, loading, error };
}
