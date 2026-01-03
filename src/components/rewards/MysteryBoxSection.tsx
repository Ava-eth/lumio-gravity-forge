import { useState } from 'react';
import { Package, Loader2, Sparkles, Clock, CheckCircle2, Zap, Gift } from 'lucide-react';
import Confetti from 'react-confetti';
import { useWindowSize } from 'react-use';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import {
  useMysteryBoxes,
  useUserMysteryBoxes,
  usePurchaseMysteryBox,
  useOpenMysteryBox,
  useClaimMysteryBoxReward,
  useBoxCooldown,
  useActiveLPBoost,
  MysteryBoxWithConfig,
  UserMysteryBoxPurchaseExtended,
  WonItem,
} from '@/hooks/useMysteryBox';
import { useLPBalance } from '@/hooks/useLPPurchase';

interface MysteryBoxSectionProps {
  walletAddress: string | null;
}

export function MysteryBoxSection({ walletAddress }: MysteryBoxSectionProps) {
  const { toast } = useToast();
  const { data: boxes, isLoading: boxesLoading } = useMysteryBoxes();
  const { data: userBoxes, isLoading: userBoxesLoading } = useUserMysteryBoxes(walletAddress);
  const { data: lpBalance } = useLPBalance(walletAddress);
  const { data: activeBoost } = useActiveLPBoost(walletAddress);
  const [selectedBox, setSelectedBox] = useState<UserMysteryBoxPurchaseExtended | null>(null);

  return (
    <div className="space-y-6">
      {/* LP Balance & Active Boost */}
      {walletAddress && (
        <div className="flex flex-wrap gap-4">
          <Card className="px-4 py-2 bg-gradient-to-r from-lumio-primary/10 to-transparent">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-lumio-primary" />
              <span className="text-sm text-muted-foreground">Your LP:</span>
              <span className="font-bold text-lumio-primary">
                {lpBalance?.balance?.toLocaleString() ?? '...'} LP
              </span>
            </div>
          </Card>
          {activeBoost?.has_boost && (
            <Card className="px-4 py-2 bg-gradient-to-r from-green-500/10 to-transparent">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-green-500" />
                <span className="text-sm text-muted-foreground">Active Boost:</span>
                <span className="font-bold text-green-500">
                  {activeBoost.multiplier}x LP
                </span>
                <span className="text-xs text-muted-foreground">
                  ({activeBoost.days_remaining} days left)
                </span>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Available Mystery Boxes */}
      <div>
        <h3 className="text-2xl font-bold mb-4 flex items-center gap-2">
          <Package className="w-6 h-6 text-lumio-primary" />
          Mystery Boxes
        </h3>
        <p className="text-muted-foreground mb-6">
          Purchase mystery boxes with LP for a chance to win LP boosts, G tokens, NFTs, and more!
        </p>

        {boxesLoading ? (
          <div className="flex justify-center p-8">
            <Loader2 className="w-8 h-8 animate-spin text-lumio-primary" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {boxes?.map((box) => (
              <MysteryBoxCard
                key={box.id}
                box={box}
                walletAddress={walletAddress}
                userBalance={lpBalance?.balance}
              />
            ))}
          </div>
        )}
      </div>

      {/* User's Purchased Boxes */}
      {walletAddress && (
        <div>
          <h3 className="text-xl font-bold mb-4">Your Mystery Boxes</h3>
          {userBoxesLoading ? (
            <div className="flex justify-center p-8">
              <Loader2 className="w-8 h-8 animate-spin text-lumio-primary" />
            </div>
          ) : userBoxes && userBoxes.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {userBoxes.map((purchase) => (
                <UserMysteryBoxCard
                  key={purchase.id}
                  purchase={purchase}
                  walletAddress={walletAddress}
                  onOpen={() => setSelectedBox(purchase)}
                />
              ))}
            </div>
          ) : (
            <Card className="p-8 text-center text-muted-foreground">
              <Package className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>No mystery boxes yet. Purchase one above!</p>
            </Card>
          )}
        </div>
      )}

      {/* Box Opening/Claiming Dialog */}
      {selectedBox && (
        <BoxOpeningDialog
          purchase={selectedBox}
          walletAddress={walletAddress}
          onClose={() => setSelectedBox(null)}
        />
      )}
    </div>
  );
}

// Individual Mystery Box Card (for purchase)
function MysteryBoxCard({
  box,
  walletAddress,
  userBalance,
}: {
  box: MysteryBoxWithConfig;
  walletAddress: string | null;
  userBalance?: number;
}) {
  const { toast } = useToast();
  const purchaseBox = usePurchaseMysteryBox();
  const canAfford = userBalance !== undefined && userBalance >= box.lp_cost;

  const handlePurchase = async () => {
    if (!walletAddress) {
      toast({
        title: 'Connect Wallet',
        description: 'Please connect your wallet first',
        variant: 'destructive',
      });
      return;
    }

    try {
      const result = await purchaseBox.mutateAsync({
        walletAddress,
        boxId: box.id,
      });

      if (result.success) {
        toast({
          title: '🎁 Mystery Box Purchased!',
          description: result.message,
        });
      } else {
        toast({
          title: 'Purchase Failed',
          description: result.reason,
          variant: 'destructive',
        });
      }
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  return (
    <Card className="relative overflow-hidden group hover:border-lumio-primary/50 transition-all">
      <div className="absolute inset-0 bg-gradient-to-br from-lumio-primary/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
      
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">{box.name}</CardTitle>
          <Sparkles className="w-5 h-5 text-lumio-primary" />
        </div>
        {box.description && (
          <CardDescription>{box.description}</CardDescription>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Box Image */}
        <div className="aspect-square rounded-lg overflow-hidden bg-gradient-to-br from-lumio-primary/20 to-transparent flex items-center justify-center">
          {box.image_url ? (
            <img
              src={box.image_url}
              alt={box.name}
              className="w-full h-full object-contain"
            />
          ) : (
            <Package className="w-16 h-16 text-lumio-primary/50" />
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Cost:</span>
            <Badge className={cn(
              "font-bold",
              canAfford ? "bg-lumio-primary/20 text-lumio-primary" : "bg-red-500/20 text-red-500"
            )}>
              {box.lp_cost} LP
            </Badge>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Rewards:</span>
            <span className="flex items-center gap-1">
              <Gift className="w-3 h-3" />
              {box.min_items === box.max_items 
                ? `${box.min_items} item` 
                : `${box.min_items}-${box.max_items} items`}
            </span>
          </div>
        </div>

        <Button
          className="w-full bg-gradient-to-r from-lumio-primary to-lumio-secondary hover:opacity-90"
          onClick={handlePurchase}
          disabled={purchaseBox.isPending || !walletAddress || !canAfford}
        >
          {purchaseBox.isPending ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Purchasing...
            </>
          ) : (
            <>
              <Package className="w-4 h-4 mr-2" />
              Purchase for {box.lp_cost} LP
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}

// User's Purchased Mystery Box Card
function UserMysteryBoxCard({
  purchase,
  walletAddress,
  onOpen,
}: {
  purchase: UserMysteryBoxPurchaseExtended;
  walletAddress: string;
  onOpen: () => void;
}) {
  const cooldown = useBoxCooldown(purchase.can_open_at);
  const canOpen = purchase.status === 'purchased' && !cooldown?.data;

  const getStatusBadge = () => {
    switch (purchase.status) {
      case 'purchased':
        return cooldown?.data ? (
          <Badge variant="secondary">
            <Clock className="w-3 h-3 mr-1" />
            {cooldown.data.minutes}m {cooldown.data.seconds}s
          </Badge>
        ) : (
          <Badge className="bg-green-500/20 text-green-500">
            Ready to Open!
          </Badge>
        );
      case 'opened':
        return (
          <Badge className="bg-lumio-primary/20 text-lumio-primary">
            Waiting to Claim
          </Badge>
        );
      case 'claimed':
        return (
          <Badge variant="outline">
            <CheckCircle2 className="w-3 h-3 mr-1" />
            Claimed
          </Badge>
        );
      default:
        return null;
    }
  };

  return (
    <Card className={cn(
      "relative",
      canOpen && "border-lumio-primary/50 shadow-lg shadow-lumio-primary/20"
    )}>
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="font-semibold">{purchase.mystery_boxes?.name}</h4>
          {getStatusBadge()}
        </div>

        <div className="aspect-square rounded-lg overflow-hidden bg-gradient-to-br from-lumio-primary/20 to-transparent flex items-center justify-center">
          {purchase.item_snapshot?.item_image_url ? (
            <img
              src={purchase.item_snapshot.item_image_url}
              alt="Revealed item"
              className="w-full h-full object-contain"
            />
          ) : (purchase.mystery_boxes as any)?.box_image_url ? (
            <img
              src={(purchase.mystery_boxes as any).box_image_url}
              alt="Mystery box"
              className="w-full h-full object-contain"
            />
          ) : (
            <Package className="w-16 h-16 text-lumio-primary/50" />
          )}
        </div>

        <Button
          className="w-full"
          onClick={onOpen}
          disabled={purchase.status === 'claimed'}
          variant={canOpen || purchase.status === 'opened' ? 'default' : 'outline'}
        >
          {purchase.status === 'purchased' && canOpen && 'Open Box'}
          {purchase.status === 'purchased' && !canOpen && 'Waiting...'}
          {purchase.status === 'opened' && 'Claim Reward'}
          {purchase.status === 'claimed' && 'Claimed'}
        </Button>
      </CardContent>
    </Card>
  );
}

// Box Opening/Claiming Dialog
function BoxOpeningDialog({
  purchase,
  walletAddress,
  onClose,
}: {
  purchase: UserMysteryBoxPurchaseExtended;
  walletAddress: string | null;
  onClose: () => void;
}) {
  const { width, height } = useWindowSize();
  const { toast } = useToast();
  const [showConfetti, setShowConfetti] = useState(false);
  const [revealedItems, setRevealedItems] = useState<WonItem[]>([]);
  const openBox = useOpenMysteryBox();
  const claimReward = useClaimMysteryBoxReward();

  const handleOpen = async () => {
    if (!walletAddress) return;

    try {
      const result = await openBox.mutateAsync({
        walletAddress,
        purchaseId: purchase.id,
      });

      if (result.success) {
        setShowConfetti(true);
        setRevealedItems(result.items || [result.item]);
        const itemNames = (result.items || [result.item]).map((i: WonItem) => i.name).join(', ');
        toast({
          title: '🎉 Box Opened!',
          description: `You got: ${itemNames}`,
        });
      } else {
        toast({
          title: 'Cannot Open',
          description: result.reason,
          variant: 'destructive',
        });
      }
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  const handleClaim = async () => {
    if (!walletAddress) return;

    try {
      const result = await claimReward.mutateAsync({
        walletAddress,
        purchaseId: purchase.id,
      });

      if (result.success) {
        toast({
          title: '✅ Reward Claimed!',
          description: `${result.item_name} has been added to your account`,
        });
        onClose();
      } else {
        toast({
          title: 'Claim Failed',
          description: result.reason,
          variant: 'destructive',
        });
      }
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  const getRarityColor = (rarity: string) => {
    switch (rarity) {
      case 'legendary': return 'text-yellow-500';
      case 'epic': return 'text-purple-500';
      case 'rare': return 'text-blue-500';
      case 'uncommon': return 'text-green-500';
      default: return 'text-gray-400';
    }
  };

  // Get items to display (from revealed or from purchase)
  const itemsToShow = revealedItems.length > 0 
    ? revealedItems 
    : purchase.items_won && purchase.items_won.length > 0 
      ? purchase.items_won 
      : purchase.item_snapshot 
        ? [purchase.item_snapshot as unknown as WonItem] 
        : [];

  return (
    <>
      {showConfetti && <Confetti width={width} height={height} recycle={false} numberOfPieces={300} />}
      
      <Dialog open={true} onOpenChange={onClose}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{purchase.mystery_boxes?.name}</DialogTitle>
          </DialogHeader>

          <div className="space-y-6 py-4">
            {/* Box Image (before opening) or Revealed Items */}
            {itemsToShow.length === 0 ? (
              <div className="aspect-square rounded-lg overflow-hidden bg-gradient-to-br from-lumio-primary/20 to-transparent flex items-center justify-center">
                {(purchase.mystery_boxes as any)?.box_image_url ? (
                  <img
                    src={(purchase.mystery_boxes as any).box_image_url}
                    alt="Mystery box"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <Package className="w-24 h-24 text-lumio-primary/50" />
                )}
              </div>
            ) : (
              <div className={cn(
                "grid gap-4",
                itemsToShow.length === 1 ? "grid-cols-1" : "grid-cols-2"
              )}>
                {itemsToShow.map((item, idx) => (
                  <Card key={idx} className="p-4 text-center animate-in zoom-in duration-500">
                    <div className="aspect-square rounded-lg overflow-hidden bg-gradient-to-br from-lumio-primary/10 to-transparent flex items-center justify-center mb-3">
                      {item.image_url ? (
                        <img
                          src={item.image_url}
                          alt={item.name}
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <Gift className="w-12 h-12 text-lumio-primary/50" />
                      )}
                    </div>
                    <h4 className="font-bold text-sm">{item.name}</h4>
                    <Badge className={cn("text-xs uppercase mt-1", getRarityColor(item.rarity))}>
                      {item.rarity}
                    </Badge>
                    {item.description && (
                      <p className="text-xs text-muted-foreground mt-2">{item.description}</p>
                    )}
                    {/* Show item-specific info */}
                    {item.item_type === 'lp_boost' && item.value_data && (
                      <p className="text-xs text-green-500 mt-1">
                        {item.value_data.multiplier}x LP for {item.value_data.duration_days} days
                      </p>
                    )}
                    {item.item_type === 'lp_gain' && item.value_data && (
                      <p className="text-xs text-lumio-primary mt-1">
                        +{item.value_data.amount} LP
                      </p>
                    )}
                    {item.item_type === 'g_token' && item.value_data && (
                      <p className="text-xs text-yellow-500 mt-1">
                        +{item.value_data.amount} G
                      </p>
                    )}
                  </Card>
                ))}
              </div>
            )}

            {/* Actions */}
            <div className="flex gap-2">
              {purchase.status === 'purchased' && (
                <Button
                  className="flex-1 bg-gradient-to-r from-lumio-primary to-lumio-secondary hover:opacity-90"
                  onClick={handleOpen}
                  disabled={openBox.isPending}
                >
                  {openBox.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Opening...
                    </>
                  ) : (
                    <>
                      <Package className="w-4 h-4 mr-2" />
                      Open Box
                    </>
                  )}
                </Button>
              )}

              {purchase.status === 'opened' && (
                <Button
                  className="flex-1 bg-gradient-to-r from-lumio-primary to-lumio-secondary hover:opacity-90"
                  onClick={handleClaim}
                  disabled={claimReward.isPending}
                >
                  {claimReward.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Claiming...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 mr-2" />
                      Claim {itemsToShow.length > 1 ? `${itemsToShow.length} Rewards` : 'Reward'}
                    </>
                  )}
                </Button>
              )}

              <Button variant="outline" onClick={onClose}>
                Close
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
