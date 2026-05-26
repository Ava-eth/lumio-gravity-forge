import { useQuery } from "@tanstack/react-query";
import { createPublicClient, http } from "viem";
import { getOpenMarketConfigForChain } from "@/config/contracts";
import { gravityChain, monadChain } from "@/config/chains";

// Debug mode - disabled in production
const DEBUG = import.meta.env.DEV && false;

export interface Auction {
  auctionId: number;
  seller: string;
  token: string;
  tokenId: string;
  payToken: string;
  minBid: string;
  reservePrice: string;
  highestBid: string;
  highestBidder: string;
  endTime: number;
  isERC1155: boolean;
  amount: string;
  reserveMet: boolean;
  isActive: boolean;
  hasEnded?: boolean;
  needsClaiming?: boolean;
  chainId: number;
  currency: 'G' | 'MON' | 'ETH';
  name?: string;
  image?: string;
  collectionName?: string;
  verified?: boolean;
}

// Dedicated per-chain RPC clients so auctions load regardless of wallet chain
const CHAIN_CLIENTS: Array<{ chainId: number; client: any; currency: 'G' | 'MON' | 'ETH' }> = [
  {
    chainId: gravityChain.id,
    client: createPublicClient({ chain: gravityChain, transport: http(gravityChain.rpcUrls.default.http[0]) }),
    currency: 'G',
  },
  {
    chainId: monadChain.id,
    client: createPublicClient({ chain: monadChain, transport: http(monadChain.rpcUrls.default.http[0]) }),
    currency: 'MON',
  },
];

async function fetchAuctionsForChain(
  client: ReturnType<typeof createPublicClient>,
  chainId: number,
  currency: 'G' | 'MON' | 'ETH'
): Promise<Auction[]> {
  const cfg = getOpenMarketConfigForChain(chainId);

  let nextAuctionId: bigint;
  try {
    nextAuctionId = (await client.readContract({
      address: cfg.address as `0x${string}`,
      abi: cfg.abi,
      functionName: 'nextAuctionId',
    } as any)) as bigint;
  } catch (err) {
    DEBUG && console.warn(`[auctions] nextAuctionId failed on chain ${chainId}`, err);
    return [];
  }

  const num = Number(nextAuctionId);
  if (num === 0) return [];

  const results = await Promise.all(
    Array.from({ length: num }, (_, i) =>
      client
        .readContract({
          address: cfg.address as `0x${string}`,
          abi: cfg.abi,
          functionName: 'auctions',
          args: [BigInt(i)],
        } as any)
        .catch(() => null)
    )
  );

  const now = Math.floor(Date.now() / 1000);
  const auctions: Auction[] = [];

  results.forEach((result: any, index) => {
    if (!result) return;
    const [
      seller, token, tokenId, payToken, minBid, reservePrice,
      highestBid, highestBidder, endTime, isERC1155, amount, reserveMet,
    ] = result;

    const exists = seller !== '0x0000000000000000000000000000000000000000';
    if (!exists) return;
    const hasEnded = Number(endTime) <= now;
    const needsClaiming = hasEnded && (highestBid as bigint) > 0n;
    if (hasEnded && !needsClaiming) return;

    auctions.push({
      auctionId: index,
      seller: seller as string,
      token: token as string,
      tokenId: tokenId.toString(),
      payToken: payToken as string,
      minBid: minBid.toString(),
      reservePrice: reservePrice.toString(),
      highestBid: highestBid.toString(),
      highestBidder: highestBidder as string,
      endTime: Number(endTime),
      isERC1155: isERC1155 as boolean,
      amount: amount.toString(),
      reserveMet: reserveMet as boolean,
      isActive: true,
      hasEnded,
      needsClaiming,
      chainId,
      currency,
    });
  });

  // Fetch metadata best-effort
  await Promise.all(
    auctions.map(async (auction) => {
      try {
        const tokenURI = (await client.readContract({
          address: auction.token as `0x${string}`,
          abi: [
            {
              inputs: [{ name: 'tokenId', type: 'uint256' }],
              name: 'tokenURI',
              outputs: [{ name: '', type: 'string' }],
              stateMutability: 'view',
              type: 'function',
            },
          ],
          functionName: 'tokenURI',
          args: [BigInt(auction.tokenId)],
        } as any)) as string;

        if (!tokenURI) return;
        const gw = 'https://gateway.pinata.cloud/ipfs/';
        const metadataUrl = tokenURI.startsWith('ipfs://') ? tokenURI.replace('ipfs://', gw) : tokenURI;
        const res = await fetch(metadataUrl);
        const meta = await res.json();
        let imageUrl: string = meta.image || '';
        if (imageUrl.startsWith('ipfs://')) imageUrl = imageUrl.replace('ipfs://', gw);
        auction.name = meta.name || `NFT #${auction.tokenId}`;
        auction.image = imageUrl;
      } catch {
        /* ignore */
      }
    })
  );

  return auctions;
}

/**
 * Hook to fetch all active auctions from Open Marketplace across every supported chain.
 * No longer depends on the wallet's connected chain.
 */
export function useOpenMarketAuctions() {
  const { data: auctions = [], isLoading: loading } = useQuery<Auction[]>({
    queryKey: ['openMarketAuctions', 'multichain'],
    queryFn: async (): Promise<Auction[]> => {
      const results: Auction[][] = await Promise.all(
        CHAIN_CLIENTS.map(({ client, chainId, currency }): Promise<Auction[]> =>
          fetchAuctionsForChain(client, chainId, currency).catch(() => [] as Auction[])
        )
      );
      return results.flat();
    },
    refetchInterval: 3600000,
    staleTime: 3500000,
  });

  return { auctions, loading };
}
