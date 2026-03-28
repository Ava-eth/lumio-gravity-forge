import { useState, useEffect } from "react";
import { createPublicClient, http, parseAbiItem } from "viem";
import { OPEN_MARKET_CONFIG, OPEN_MARKET_V1_CONFIG, OPEN_MARKET_V2_CONFIG } from "@/config/contracts";
import { gravityChain } from "@/config/chains";

const DEBUG = import.meta.env.DEV && false;

// Dedicated Gravity client to prevent cross-chain contamination
// Open Market is Gravity-only — never query it on Monad RPC
const gravityClient = createPublicClient({
  chain: gravityChain,
  transport: http(gravityChain.rpcUrls.default.http[0]),
});

interface Listing {
  listId: number;
  seller: string;
  token: string;
  tokenId: string;
  payToken: string;
  pricePerUnit: string;
  quantity: number;
  expiresAt: number;
  verified: boolean;
  isPrivate: boolean;
  allowedBuyer: string;
  isActive: boolean;
  name?: string;
  image?: string;
  collectionName?: string;
  marketplaceContract?: string; // V1/V2 contract address for cancel/buy
}

const LISTED_EVENT = parseAbiItem(
  "event Listed(address indexed seller, address indexed token, uint256 indexed tokenId, address payToken, uint256 pricePerUnit, uint256 expiresAt, bool verified)"
);

const BOUGHT_EVENT = parseAbiItem(
  "event Bought(uint256 indexed listId, address indexed buyer, uint256 amount)"
);

const CANCELED_EVENT = parseAbiItem(
  "event Canceled(uint256 indexed listId)"
);

// Generic ERC721 ABI for metadata
const ERC721_ABI = [
  {
    inputs: [{ name: "tokenId", type: "uint256" }],
    name: "tokenURI",
    outputs: [{ name: "", type: "string" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "name",
    outputs: [{ name: "", type: "string" }],
    stateMutability: "view",
    type: "function",
  },
] as const;

export function useOpenMarketListings() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const publicClient = usePublicClient();

  useEffect(() => {
    if (!publicClient) return;

    let isMounted = true;

    async function fetchListings() {
      if (!publicClient) return;

      setLoading(true);
      setError(null);

      try {
        const currentBlock = await publicClient.getBlockNumber();
        const fromBlock = 0n; // Fetch all listings from contract deployment

        DEBUG && console.log("Fetching Open Market listings...");

        // Fetch all Listed events
        const listedEvents = await publicClient.getLogs({
          address: OPEN_MARKET_CONFIG.address as `0x${string}`,
          event: LISTED_EVENT,
          fromBlock,
          toBlock: currentBlock,
        });

        DEBUG && console.log("Found Listed events:", listedEvents.length);

        // Fetch all Bought events
        const boughtEvents = await publicClient.getLogs({
          address: OPEN_MARKET_CONFIG.address as `0x${string}`,
          event: BOUGHT_EVENT,
          fromBlock,
          toBlock: currentBlock,
        });

        DEBUG && console.log("Found Bought events:", boughtEvents.length);

        // Fetch all Canceled events
        const canceledEvents = await publicClient.getLogs({
          address: OPEN_MARKET_CONFIG.address as `0x${string}`,
          event: CANCELED_EVENT,
          fromBlock,
          toBlock: currentBlock,
        });

        DEBUG && console.log("Found Canceled events:", canceledEvents.length);

        // Create sets of sold/canceled listIds
        const soldListIds = new Set(boughtEvents.map(e => e.args.listId?.toString()));
        const canceledListIds = new Set(canceledEvents.map(e => e.args.listId?.toString()));

        // Get nextListId to know range
        const nextListId = await publicClient.readContract({
          address: OPEN_MARKET_CONFIG.address as `0x${string}`,
          abi: OPEN_MARKET_CONFIG.abi,
          functionName: "nextListId",
        } as any);
        
        DEBUG && console.log("Next list ID:", nextListId.toString());

        const allListings: Listing[] = [];
        const now = Date.now();

        // Read all listings from contract
        for (let i = 0; i < Number(nextListId); i++) {
          try {
            const listing = await publicClient.readContract({
              address: OPEN_MARKET_CONFIG.address as `0x${string}`,
              abi: OPEN_MARKET_CONFIG.abi,
              functionName: "listings",
              args: [BigInt(i)],
            } as any);
            
            // Skip if seller is zero address (never listed)
            if (listing[0] === "0x0000000000000000000000000000000000000000") {
              continue;
            }

            const expiresAt = Number(listing[6]) * 1000; // Convert to milliseconds
            const isExpired = expiresAt < now;
            const isSold = soldListIds.has(i.toString());
            const isCanceled = canceledListIds.has(i.toString());
            const isActive = !isExpired && !isSold && !isCanceled;

            // Fetch metadata
            let name = undefined;
            let image = undefined;
            let collectionName = undefined;

            try {
              collectionName = await publicClient.readContract({
                address: listing[1] as `0x${string}`,
                abi: ERC721_ABI,
                functionName: "name",
              } as any);
              
              try {
                const tokenURI = await publicClient.readContract({
                  address: listing[1] as `0x${string}`,
                  abi: ERC721_ABI,
                  functionName: "tokenURI",
                  args: [listing[2]],
                } as any);
                const metadata = await fetchMetadata(tokenURI as string);
                name = metadata?.name;
                image = metadata?.image;
              } catch (e) {
                DEBUG && console.log("Failed to get token metadata:", e);
              }
            } catch (e) {
              DEBUG && console.log("Failed to get collection name:", e);
            }

            allListings.push({
              listId: i,
              seller: listing[0],
              token: listing[1],
              tokenId: listing[2].toString(),
              payToken: listing[3],
              pricePerUnit: listing[4].toString(),
              quantity: Number(listing[5]),
              expiresAt,
              verified: listing[7],
              isPrivate: listing[8],
              allowedBuyer: listing[9],
              isActive,
              name,
              image,
              collectionName,
              marketplaceContract: OPEN_MARKET_CONFIG.address, // Current config (V2)
            });
          } catch (e) {
            DEBUG && console.log(`Error reading listing ${i}:`, e);
          }
        }

        DEBUG && console.log("Total listings fetched:", allListings.length);
        DEBUG && console.log("Active listings:", allListings.filter(l => l.isActive).length);

        if (isMounted) {
          setListings(allListings);
          setLoading(false);
        }
      } catch (err) {
        DEBUG && console.error("Error fetching listings:", err);
        if (isMounted) {
          setError(err instanceof Error ? err.message : "Failed to fetch listings");
          setLoading(false);
        }
      }
    }

    fetchListings();

    return () => {
      isMounted = false;
    };
  }, [publicClient]);

  return { listings, loading, error };
}

async function fetchMetadata(uri: string): Promise<{ name?: string; image?: string } | null> {
  try {
    let fetchUrl = uri;
    if (uri.startsWith("ipfs://")) {
      fetchUrl = uri.replace("ipfs://", "https://ipfs.io/ipfs/");
    }

    const response = await fetch(fetchUrl);
    if (!response.ok) return null;

    const metadata = await response.json();
    
    let image = metadata.image;
    if (image && image.startsWith("ipfs://")) {
      image = image.replace("ipfs://", "https://ipfs.io/ipfs/");
    }

    return {
      name: metadata.name,
      image,
    };
  } catch (e) {
    return null;
  }
}
