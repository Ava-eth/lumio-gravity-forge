import { useState, useEffect } from "react";
import { usePublicClient, useAccount } from "wagmi";
import { parseAbiItem } from "viem";
import { getOpenMarketConfigForChain } from "@/config/contracts";

const DEBUG = import.meta.env.DEV && false;

interface MarketItem {
  listId: number;
  seller: string;
  token: string;
  tokenId: string;
  payToken: string;
  pricePerUnit: string;
  quantity: number;
  expiresAt: number;
  verified: boolean;
  status: "active" | "sold" | "expired" | "cancelled";
  transactionHash?: string;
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

export function useOpenMarketAllItems() {
  const [items, setItems] = useState<MarketItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const publicClient = usePublicClient();
  const { chain } = useAccount();
  const activeOpenMarket = getOpenMarketConfigForChain(chain?.id);

  useEffect(() => {
    if (!publicClient) return;

    let isMounted = true;

    async function fetchAllItems() {
      if (!publicClient) return;

      setLoading(true);
      setError(null);

      try {
        const currentBlock = await publicClient.getBlockNumber();
        const fromBlock = 0n;

        DEBUG && console.log("Fetching all Open Market items...");

        // Fetch all events
        const [listedEvents, boughtEvents, canceledEvents] = await Promise.all([
          publicClient.getLogs({
            address: OPEN_MARKET_CONFIG.address as `0x${string}`,
            event: LISTED_EVENT,
            fromBlock,
            toBlock: currentBlock,
          }),
          publicClient.getLogs({
            address: OPEN_MARKET_CONFIG.address as `0x${string}`,
            event: BOUGHT_EVENT,
            fromBlock,
            toBlock: currentBlock,
          }),
          publicClient.getLogs({
            address: OPEN_MARKET_CONFIG.address as `0x${string}`,
            event: CANCELED_EVENT,
            fromBlock,
            toBlock: currentBlock,
          }),
        ]);

        DEBUG && console.log("Listed events:", listedEvents.length);
        DEBUG && console.log("Bought events:", boughtEvents.length);
        DEBUG && console.log("Canceled events:", canceledEvents.length);

        // Create maps for status tracking
        const boughtMap = new Map(
          boughtEvents.map(e => [e.args.listId?.toString(), e.transactionHash])
        );
        const canceledMap = new Map(
          canceledEvents.map(e => [e.args.listId?.toString(), e.transactionHash])
        );

        // Get nextListId to know range
        const nextListId = await publicClient.readContract({
          address: OPEN_MARKET_CONFIG.address as `0x${string}`,
          abi: OPEN_MARKET_CONFIG.abi,
          functionName: "nextListId",
        } as any);
        
        DEBUG && console.log("Next list ID:", nextListId.toString());

        const allItems: MarketItem[] = [];
        const now = Date.now();

        // Read all listings
        for (let i = 0; i < Number(nextListId); i++) {
          try {
            const listing = await publicClient.readContract({
              address: OPEN_MARKET_CONFIG.address as `0x${string}`,
              abi: OPEN_MARKET_CONFIG.abi,
              functionName: "listings",
              args: [BigInt(i)],
            } as any);
            
            // Skip if never listed (seller is zero address)
            if (listing[0] === "0x0000000000000000000000000000000000000000") {
              continue;
            }

            const expiresAt = Number(listing[6]) * 1000;
            const isExpired = expiresAt < now;
            const listIdStr = i.toString();

            let status: "active" | "sold" | "expired" | "cancelled" = "active";
            let transactionHash: string | undefined;

            if (boughtMap.has(listIdStr)) {
              status = "sold";
              transactionHash = boughtMap.get(listIdStr);
            } else if (canceledMap.has(listIdStr)) {
              status = "cancelled";
              transactionHash = canceledMap.get(listIdStr);
            } else if (isExpired) {
              status = "expired";
            }

            allItems.push({
              listId: i,
              seller: listing[0],
              token: listing[1],
              tokenId: listing[2].toString(),
              payToken: listing[3],
              pricePerUnit: listing[4].toString(),
              quantity: Number(listing[5]),
              expiresAt,
              verified: listing[7],
              status,
              transactionHash,
            });
          } catch (e) {
            DEBUG && console.log(`Error reading listing ${i}:`, e);
          }
        }

        // Sort by listId descending (newest first)
        allItems.sort((a, b) => b.listId - a.listId);

        DEBUG && console.log("Total items:", allItems.length);
        DEBUG && console.log("Active:", allItems.filter(i => i.status === "active").length);
        DEBUG && console.log("Sold:", allItems.filter(i => i.status === "sold").length);
        DEBUG && console.log("Expired:", allItems.filter(i => i.status === "expired").length);
        DEBUG && console.log("Cancelled:", allItems.filter(i => i.status === "cancelled").length);

        if (isMounted) {
          setItems(allItems);
          setLoading(false);
        }
      } catch (err) {
        DEBUG && console.error("Error fetching marketplace items:", err);
        if (isMounted) {
          setError(err instanceof Error ? err.message : "Failed to fetch marketplace items");
          setLoading(false);
        }
      }
    }

    fetchAllItems();

    return () => {
      isMounted = false;
    };
  }, [publicClient]);

  return { items, loading, error };
}
