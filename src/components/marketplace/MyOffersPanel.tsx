/**
 * Component to display all offers made by the current user
 * Allows canceling offers (especially expired ones to get refund)
 */

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useUserOffers } from '@/hooks/useUserOffers';
import { useMarketplace } from '@/hooks/useMarketplace';
import { useWallet } from '@/hooks/useWallet';
import { formatEther } from 'viem';
import { Clock, AlertCircle, XCircle, ExternalLink, Loader2, DollarSign, CheckCircle } from 'lucide-react';
import { formatDistanceToNow, format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

export function MyOffersPanel() {
  const { address } = useWallet();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: offers, isLoading, refetch } = useUserOffers(address);
  const { cancelOffer, isPending } = useMarketplace();
  const [cancelingIndex, setCancelingIndex] = useState<string | null>(null);

  const handleCancelOffer = async (collection: string, tokenId: bigint, offerIndex: number) => {
    const key = `${collection}-${tokenId}-${offerIndex}`;
    setCancelingIndex(key);
    try {
      await cancelOffer(collection, tokenId, BigInt(offerIndex));
      // Refetch after cancel
      setTimeout(() => {
        refetch();
        queryClient.invalidateQueries({ queryKey: ['user-offers'] });
      }, 2000);
    } finally {
      setCancelingIndex(null);
    }
  };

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
              const key = `${offer.collection}-${offer.tokenId}-${offer.offerIndex}`;
              const priceInG = formatEther(offer.offerPrice);
              
              return (
                <div
                  key={key}
                  className="p-4 rounded-lg border border-orange-500/50 bg-orange-500/10 space-y-3"
                >
                  <div className="flex justify-between items-start">
                    <div className="space-y-1">
                      <button
                        onClick={() => navigate(`/nft/${offer.collection}/${offer.tokenId}`)}
                        className="text-sm font-mono hover:text-primary transition-colors flex items-center gap-1"
                      >
                        {offer.collection.slice(0, 6)}...{offer.collection.slice(-4)} #{offer.tokenId.toString()}
                        <ExternalLink className="w-3 h-3" />
                      </button>
                      <p className="text-xl font-bold bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
                        {parseFloat(priceInG).toFixed(4)} G
                      </p>
                    </div>
                    <Badge variant="destructive" className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Expired
                    </Badge>
                  </div>
                  <Button
                    onClick={() => handleCancelOffer(offer.collection, offer.tokenId, offer.offerIndex)}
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
              const key = `${offer.collection}-${offer.tokenId}-${offer.offerIndex}`;
              const priceInG = formatEther(offer.offerPrice);
              const expiresAt = new Date(Number(offer.expiryTime) * 1000);
              const expiresIn = formatDistanceToNow(expiresAt, { addSuffix: true });

              return (
                <div
                  key={key}
                  className="p-4 rounded-lg border border-border bg-background/50 space-y-3"
                >
                  <div className="flex justify-between items-start">
                    <div className="space-y-1">
                      <button
                        onClick={() => navigate(`/nft/${offer.collection}/${offer.tokenId}`)}
                        className="text-sm font-mono hover:text-primary transition-colors flex items-center gap-1"
                      >
                        {offer.collection.slice(0, 6)}...{offer.collection.slice(-4)} #{offer.tokenId.toString()}
                        <ExternalLink className="w-3 h-3" />
                      </button>
                      <p className="text-xl font-bold bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
                        {parseFloat(priceInG).toFixed(4)} G
                      </p>
                    </div>
                    <Badge variant="secondary" className="flex items-center gap-1 text-xs">
                      <Clock className="w-3 h-3" />
                      Expires {expiresIn}
                    </Badge>
                  </div>
                  <Button
                    onClick={() => handleCancelOffer(offer.collection, offer.tokenId, offer.offerIndex)}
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
              const key = `${offer.collection}-${offer.tokenId}-${offer.offerIndex}`;
              const priceInG = formatEther(offer.offerPrice);

              return (
                <div
                  key={key}
                  className="p-3 rounded-lg border border-border/50 bg-background/30 opacity-60"
                >
                  <div className="flex justify-between items-center">
                    <div className="space-y-1">
                      <button
                        onClick={() => navigate(`/nft/${offer.collection}/${offer.tokenId}`)}
                        className="text-sm font-mono hover:text-primary transition-colors flex items-center gap-1"
                      >
                        {offer.collection.slice(0, 6)}...{offer.collection.slice(-4)} #{offer.tokenId.toString()}
                        <ExternalLink className="w-3 h-3" />
                      </button>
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
