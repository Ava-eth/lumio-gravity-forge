import { useMemo } from "react";
import { Layers } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useReadContract } from "wagmi";
import { formatEther } from "viem";
import { formatGAmount } from "@/hooks/useGTokenPrice";
import { formatDistanceToNow } from "date-fns";
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI, OPEN_MARKET_CONFIG } from "@/config/contracts";
import { useCollectionOffers } from "@/hooks/useCollectionOffers";
import { useOpenMarketCollectionOffers } from "@/hooks/useOpenMarketCollectionOffers";

interface NFTOrdersTabProps {
  collectionAddress: string;
  tokenId: string;
  isLumioCollection: boolean;
  openMarketListId?: bigint;
  isOwner?: boolean;
}

function formatAddress(address?: string): string {
  if (!address) return "—";
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

function formatExpiry(expiryTimestamp: bigint | number): string {
  const expiryMs = typeof expiryTimestamp === 'bigint' 
    ? Number(expiryTimestamp) * 1000 
    : expiryTimestamp * 1000;
  
  if (expiryMs < Date.now()) return "Expired";
  
  return formatDistanceToNow(new Date(expiryMs), { addSuffix: false });
}

export function NFTOrdersTab({
  collectionAddress,
  tokenId,
  isLumioCollection,
  openMarketListId,
  isOwner,
}: NFTOrdersTabProps) {
  // Fetch item offers from Main Marketplace
  const { data: itemOffers } = useReadContract({
    address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
    abi: MARKETPLACE_ABI,
    functionName: 'getOffers',
    args: collectionAddress && tokenId ? [collectionAddress as `0x${string}`, BigInt(tokenId)] : undefined,
    query: {
      enabled: !!collectionAddress && !!tokenId,
    }
  });

  // Fetch collection offers
  const { offers: lumioCollectionOffers } = useCollectionOffers(
    isLumioCollection ? collectionAddress : undefined
  );
  
  const { offers: openMarketCollectionOffers } = useOpenMarketCollectionOffers(
    !isLumioCollection ? collectionAddress : undefined
  );

  // Combine and format all offers
  const allOrders = useMemo(() => {
    const orders: Array<{
      type: "Collection Offer" | "Item Offer";
      price: number;
      quantity: number;
      from: string;
      expiry: string;
      isExpired: boolean;
    }> = [];

    // Add item offers
    if (itemOffers && Array.isArray(itemOffers)) {
      (itemOffers as any[]).forEach((offer) => {
        if (!offer.active) return;
        const expiryMs = Number(offer.expiry) * 1000;
        orders.push({
          type: "Item Offer",
          price: Number(formatEther(offer.offerPrice)),
          quantity: 1,
          from: offer.buyer,
          expiry: formatExpiry(offer.expiry),
          isExpired: expiryMs < Date.now(),
        });
      });
    }

    // Add Lumio collection offers
    if (lumioCollectionOffers && Array.isArray(lumioCollectionOffers)) {
      lumioCollectionOffers.forEach((offer: any) => {
        if (!offer.active || offer.quantity === 0n) return;
        const expiryMs = Number(offer.expiry) * 1000;
        orders.push({
          type: "Collection Offer",
          price: Number(formatEther(offer.pricePerItem)),
          quantity: Number(offer.quantity),
          from: offer.buyer,
          expiry: formatExpiry(offer.expiry),
          isExpired: expiryMs < Date.now(),
        });
      });
    }

    // Add Open Market collection offers
    if (openMarketCollectionOffers && Array.isArray(openMarketCollectionOffers)) {
      openMarketCollectionOffers.forEach((offer: any) => {
        if (!offer.active) return;
        const expiryMs = Number(offer.expiry) * 1000;
        orders.push({
          type: "Collection Offer",
          price: Number(formatEther(offer.offerPrice)),
          quantity: Number(offer.quantity || 1),
          from: offer.buyer,
          expiry: formatExpiry(offer.expiry),
          isExpired: expiryMs < Date.now(),
        });
      });
    }

    // Sort by price descending (highest first)
    return orders
      .filter(o => !o.isExpired)
      .sort((a, b) => b.price - a.price);
  }, [itemOffers, lumioCollectionOffers, openMarketCollectionOffers]);

  if (allOrders.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <Layers className="w-10 h-10 mx-auto mb-3 opacity-50" />
        <p>No active orders for this NFT</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="text-left p-3 font-medium text-muted-foreground text-xs uppercase">Type</th>
              <th className="text-left p-3 font-medium text-muted-foreground text-xs uppercase">Price</th>
              <th className="text-center p-3 font-medium text-muted-foreground text-xs uppercase">Qty</th>
              <th className="text-left p-3 font-medium text-muted-foreground text-xs uppercase">From</th>
              <th className="text-right p-3 font-medium text-muted-foreground text-xs uppercase">Expiry</th>
            </tr>
          </thead>
          <tbody>
            {allOrders.map((order, idx) => (
              <tr key={idx} className="border-t border-border hover:bg-muted/30 transition-colors">
                <td className="p-3">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-muted-foreground" />
                    <span>{order.type}</span>
                  </div>
                </td>
                <td className="p-3">
                  <span className="font-medium">{formatGAmount(order.price)}</span>
                </td>
                <td className="p-3 text-center">
                  {order.quantity}
                </td>
                <td className="p-3">
                  <span className="font-mono text-xs">{formatAddress(order.from)}</span>
                </td>
                <td className="p-3 text-right text-muted-foreground">
                  {order.expiry}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
