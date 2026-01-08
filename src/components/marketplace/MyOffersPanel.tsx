/**
 * Component to display all offers made by the current user
 * Allows canceling offers (especially expired ones to get refund)
 * Supports both Main Marketplace and Open Market offers
 * 
 * NOTE: Main Marketplace offers can be canceled anytime
 * NOTE: Open Market offers - expired funds go to pendingWithdrawals, call withdraw() to claim
 */

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useUserOffers, UserOffer } from '@/hooks/useUserOffers';
import { useMarketplace } from '@/hooks/useMarketplace';
import { useOpenMarketplace } from '@/hooks/useOpenMarketplace';
import { useWallet } from '@/hooks/useWallet';
import { useReadContract } from 'wagmi';
import { OPEN_MARKET_CONFIG } from '@/config/contracts';
import { formatEther } from 'viem';
import { Clock, AlertCircle, XCircle, ExternalLink, Loader2, DollarSign, CheckCircle, Store, Lock, Wallet } from 'lucide-react';
import { formatDistanceToNow, format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

export function MyOffersPanel() {
  const { address } = useWallet();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: offers, isLoading, refetch } = useUserOffers(address);
  const { cancelOffer: cancelMainOffer, cancelCollectionOffer, isPending: mainPending } = useMarketplace();
  const { withdraw: withdrawOpenMarket, isPending: openPending } = useOpenMarketplace();
  const [cancelingIndex, setCancelingIndex] = useState<string | null>(null);
  const [isWithdrawing, setIsWithdrawing] = useState(false);

  // Get pending withdrawals from Open Market
  const { data: pendingWithdrawals, refetch: refetchPending } = useReadContract({
    address: OPEN_MARKET_CONFIG.address as `0x${string}`,
    abi: OPEN_MARKET_CONFIG.abi,
    functionName: 'pendingWithdrawals',
    args: address ? [address as `0x${string}`] : undefined,
    query: { enabled: !!address },
  });

  const pendingAmount = pendingWithdrawals ? BigInt(pendingWithdrawals as bigint) : BigInt(0);
  const hasPendingWithdrawals = pendingAmount > BigInt(0);

  const handleCancelOffer = async (offer: UserOffer) => {
    // Only Main Marketplace offers can be canceled
    if (offer.marketplace !== 'main') {
      return;
    }
    
    const key = `${offer.marketplace}-${offer.collection}-${offer.tokenId}-${offer.offerIndex}`;
    setCancelingIndex(key);
    try {
      if (offer.isCollectionOffer) {
        // Cancel collection offer
        await cancelCollectionOffer(offer.collection, BigInt(offer.offerIndex));
      } else {
        await cancelMainOffer(offer.collection, offer.tokenId, BigInt(offer.offerIndex));
      }
      // Refetch after cancel
      setTimeout(() => {
        refetch();
        queryClient.invalidateQueries({ queryKey: ['user-offers'] });
      }, 2000);
    } finally {
      setCancelingIndex(null);
    }
  };

  const handleWithdrawOpenMarket = async () => {
    setIsWithdrawing(true);
    try {
      await withdrawOpenMarket();
      // Refetch pending withdrawals after success
      setTimeout(() => {
        refetchPending();
        refetch();
      }, 2000);
    } finally {
      setIsWithdrawing(false);
    }
  };

  const isPending = mainPending || openPending;

  if (isLoading) {
    return (
      <Card className="bg-card/50 border-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <DollarSign className="w-5 h-5" />
            My Offers
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {[1, 2, 3].map(i => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  if (!offers || offers.length === 0) {
    return (
      <Card className="bg-card/50 border-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <DollarSign className="w-5 h-5" />
            My Offers
          </CardTitle>
          <CardDescription>No offers made yet</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground text-center py-4">
            You haven't made any offers on NFTs. Browse the marketplace to make offers!
          </p>
        </CardContent>
      </Card>
    );
  }

  // Separate offers into categories
  const withdrawableOffers = offers.filter(o => o.canWithdraw);
  const activeOffers = offers.filter(o => o.active && !o.isExpired);
  const inactiveOffers = offers.filter(o => !o.active);

  return (
    <Card className="bg-card/50 border-border">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <DollarSign className="w-5 h-5" />
          My Offers ({offers.length})
        </CardTitle>
        <CardDescription>
          Track and manage your offers across all NFTs
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Open Market Pending Withdrawals - From expired offers */}
        {hasPendingWithdrawals && (
          <div className="p-4 rounded-lg border border-green-500/50 bg-green-500/10 space-y-3">
            <div className="flex items-center gap-2 text-green-500">
              <Wallet className="w-4 h-4" />
              <span className="font-medium">Open Market Funds Available</span>
            </div>
            <p className="text-sm text-muted-foreground">
              You have funds from expired offers on external collections ready to withdraw.
            </p>
            <div className="flex justify-between items-center">
              <p className="text-xl font-bold bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
                {parseFloat(formatEther(pendingAmount)).toFixed(4)} G
              </p>
              <Button
                onClick={handleWithdrawOpenMarket}
                className="bg-green-600 hover:bg-green-700"
                disabled={isWithdrawing || openPending}
              >
                {isWithdrawing ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Withdrawing...
                  </>
                ) : (
                  <>
                    <DollarSign className="w-4 h-4 mr-2" />
                    Withdraw All
                  </>
                )}
              </Button>
            </div>
          </div>
        )}

        {/* Withdrawable Offers - Need Action */}
        {withdrawableOffers.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-orange-500">
              <AlertCircle className="w-4 h-4" />
              <span className="font-medium">Expired - Withdraw Available ({withdrawableOffers.length})</span>
            </div>
            <p className="text-xs text-muted-foreground mb-2">
              These offers have expired. Cancel them to get your G refunded.
            </p>
            {withdrawableOffers.map((offer) => {
              const key = `${offer.marketplace}-${offer.collection}-${offer.tokenId}-${offer.offerIndex}`;
              const priceInG = formatEther(offer.offerPrice);
              const canWithdraw = offer.marketplace === 'main';
              
              return (
                <div
                  key={key}
                  className="p-4 rounded-lg border border-orange-500/50 bg-orange-500/10 space-y-3"
                >
                  <div className="flex justify-between items-start">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => offer.isCollectionOffer 
                            ? navigate(`/collection/${offer.collection}`)
                            : navigate(`/nft/${offer.collection}/${offer.tokenId}`)
                          }
                          className="text-sm font-mono hover:text-primary transition-colors flex items-center gap-1"
                        >
                          {offer.collection.slice(0, 6)}...{offer.collection.slice(-4)}
                          {offer.isCollectionOffer ? ' (Collection)' : ` #${offer.tokenId?.toString() || '?'}`}
                          <ExternalLink className="w-3 h-3" />
                        </button>
                        <Badge variant="outline" className="text-xs">
                          {offer.marketplace === 'main' ? 'Main' : 'Open'}
                        </Badge>
                        {offer.isCollectionOffer && (
                          <Badge variant="secondary" className="text-xs">Collection Offer</Badge>
                        )}
                      </div>
                      <p className="text-xl font-bold bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
                        {parseFloat(priceInG).toFixed(4)} G
                        {offer.isCollectionOffer && offer.quantity && (
                          <span className="text-sm font-normal text-muted-foreground ml-2">
                            × {offer.quantity?.toString() || '?'} items
                          </span>
                        )}
                      </p>
                    </div>
                    <Badge variant="destructive" className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Expired
                    </Badge>
                  </div>
                  {canWithdraw ? (
                    <Button
                      onClick={() => handleCancelOffer(offer)}
                      className="w-full"
                      variant="default"
                      disabled={cancelingIndex === key || isPending}
                    >
                      {cancelingIndex === key ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Withdrawing...
                        </>
                      ) : (
                        <>
                          <DollarSign className="w-4 h-4 mr-2" />
                          Withdraw {parseFloat(priceInG).toFixed(4)} G
                        </>
                      )}
                    </Button>
                  ) : (
                    <div className="flex items-center justify-center gap-2 p-2 rounded-md bg-muted/50 text-muted-foreground text-sm">
                      <AlertCircle className="w-4 h-4" />
                      <span>Open Market - funds may be auto-refunded</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Active Offers */}
        {activeOffers.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-green-500">
              <CheckCircle className="w-4 h-4" />
              <span className="font-medium">Active Offers ({activeOffers.length})</span>
            </div>
            {activeOffers.map((offer) => {
              const key = `${offer.marketplace}-${offer.collection}-${offer.tokenId}-${offer.offerIndex}`;
              const priceInG = formatEther(offer.offerPrice);
              const expiresAt = new Date(Number(offer.expiryTime) * 1000);
              const expiresIn = formatDistanceToNow(expiresAt, { addSuffix: true });
              const canCancel = offer.marketplace === 'main';

              return (
                <div
                  key={key}
                  className="p-4 rounded-lg border border-border bg-background/50 space-y-3"
                >
                  <div className="flex justify-between items-start">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => offer.isCollectionOffer 
                            ? navigate(`/collection/${offer.collection}`)
                            : navigate(`/nft/${offer.collection}/${offer.tokenId}`)
                          }
                          className="text-sm font-mono hover:text-primary transition-colors flex items-center gap-1"
                        >
                          {offer.collection.slice(0, 6)}...{offer.collection.slice(-4)}
                          {offer.isCollectionOffer ? ' (Collection)' : ` #${offer.tokenId?.toString() || '?'}`}
                          <ExternalLink className="w-3 h-3" />
                        </button>
                        <Badge variant="outline" className="text-xs">
                          {offer.marketplace === 'main' ? 'Main' : 'Open'}
                        </Badge>
                        {offer.isCollectionOffer && (
                          <Badge variant="secondary" className="text-xs">Collection Offer</Badge>
                        )}
                      </div>
                      <p className="text-xl font-bold bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
                        {parseFloat(priceInG).toFixed(4)} G
                        {offer.isCollectionOffer && offer.quantity && (
                          <span className="text-sm font-normal text-muted-foreground ml-2">
                            × {offer.quantity?.toString() || '?'} items
                          </span>
                        )}
                      </p>
                    </div>
                    <Badge variant="secondary" className="flex items-center gap-1 text-xs">
                      <Clock className="w-3 h-3" />
                      Expires {expiresIn}
                    </Badge>
                  </div>
                  {canCancel ? (
                    <Button
                      onClick={() => handleCancelOffer(offer)}
                      variant="outline"
                      className="w-full"
                      size="sm"
                      disabled={cancelingIndex === key || isPending}
                    >
                      {cancelingIndex === key ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Canceling...
                        </>
                      ) : (
                        <>
                          <XCircle className="w-4 h-4 mr-2" />
                          Cancel Offer
                        </>
                      )}
                    </Button>
                  ) : (
                    <div className="flex items-center justify-center gap-2 p-2 rounded-md bg-muted/50 text-muted-foreground text-sm">
                      <Lock className="w-4 h-4" />
                      <span>Locked until expiry or acceptance</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Inactive/Completed Offers */}
        {inactiveOffers.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Clock className="w-4 h-4" />
              <span className="font-medium">Completed/Cancelled ({inactiveOffers.length})</span>
            </div>
            {inactiveOffers.slice(0, 5).map((offer) => {
              const key = `${offer.marketplace}-${offer.collection}-${offer.tokenId}-${offer.offerIndex}`;
              const priceInG = formatEther(offer.offerPrice);

              return (
                <div
                  key={key}
                  className="p-3 rounded-lg border border-border/50 bg-background/30 opacity-60"
                >
                  <div className="flex justify-between items-center">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => navigate(`/nft/${offer.collection}/${offer.tokenId}`)}
                          className="text-sm font-mono hover:text-primary transition-colors flex items-center gap-1"
                        >
                          {offer.collection.slice(0, 6)}...{offer.collection.slice(-4)} #{offer.tokenId?.toString() || '?'}
                          <ExternalLink className="w-3 h-3" />
                        </button>
                        <Badge variant="outline" className="text-xs opacity-60">
                          {offer.marketplace === 'main' ? 'Main' : 'Open'}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {parseFloat(priceInG).toFixed(4)} G
                      </p>
                    </div>
                    <Badge variant="outline" className="text-xs">
                      Inactive
                    </Badge>
                  </div>
                </div>
              );
            })}
            {inactiveOffers.length > 5 && (
              <p className="text-xs text-muted-foreground text-center">
                +{inactiveOffers.length - 5} more inactive offers
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
