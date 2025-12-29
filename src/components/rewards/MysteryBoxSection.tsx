import { useState } from 'react';
import { Package, Loader2, Sparkles, Clock, CheckCircle2 } from 'lucide-react';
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
} from '@/hooks/useMysteryBox';
import { UserMysteryBoxPurchase } from '@/hooks/useMysteryBoxAdmin';

interface MysteryBoxSectionProps {
  walletAddress: string | null;
}

export function MysteryBoxSection({ walletAddress }: MysteryBoxSectionProps) {
  const { toast } = useToast();
  const { data: boxes, isLoading: boxesLoading } = useMysteryBoxes();
  const { data: userBoxes, isLoading: userBoxesLoading } = useUserMysteryBoxes(walletAddress);
  const [selectedBox, setSelectedBox] = useState<UserMysteryBoxPurchase | null>(null);

  return (
    <div className="space-y-6">
      {/* Available Mystery Boxes */}
      <div>
        <h3 className="text-2xl font-bold mb-4 flex items-center gap-2">
          <Package className="w-6 h-6 text-lumio-primary" />
          Mystery Boxes
        </h3>
        <p className="text-muted-foreground mb-6">
          Purchase mystery boxes with LP and discover amazing rewards!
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
}: {
  box: any;
  walletAddress: string | null;
}) {
  const { toast } = useToast();
  const purchaseBox = usePurchaseMysteryBox();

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
            <Badge className="bg-lumio-primary/20 text-lumio-primary font-bold">
              {box.lp_cost} LP
            </Badge>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Cooldown:</span>
            <span>{box.cooldown_minutes} minutes</span>
          </div>
        </div>

        <Button
          className="w-full bg-gradient-to-r from-lumio-primary to-lumio-secondary hover:opacity-90"
          onClick={handlePurchase}
          disabled={purchaseBox.isPending || !walletAddress}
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
  purchase: UserMysteryBoxPurchase;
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
  purchase: UserMysteryBoxPurchase;
  walletAddress: string | null;
  onClose: () => void;
}) {
  const { width, height } = useWindowSize();
  const { toast } = useToast();
  const [showConfetti, setShowConfetti] = useState(false);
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
        toast({
          title: '🎉 Box Opened!',
          description: `You got: ${result.item.name}`,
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

  return (
    <>
      {showConfetti && <Confetti width={width} height={height} recycle={false} numberOfPieces={200} />}
      
      <Dialog open={true} onOpenChange={onClose}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{purchase.mystery_boxes?.name}</DialogTitle>
          </DialogHeader>

          <div className="space-y-6 py-4">
            {/* Box Image / Revealed Item */}
            <div className="aspect-square rounded-lg overflow-hidden bg-gradient-to-br from-lumio-primary/20 to-transparent flex items-center justify-center relative">
              {purchase.item_snapshot ? (
                <div className="text-center space-y-4">
                  <img
                    src={purchase.item_snapshot.item_image_url}
                    alt={purchase.item_snapshot.item_name}
                    className="w-full h-full object-contain animate-in zoom-in duration-500"
                  />
                </div>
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

            {/* Item Details (if opened) */}
            {purchase.item_snapshot && (
              <div className="text-center space-y-2">
                <h3 className="text-2xl font-bold">{purchase.item_snapshot.item_name}</h3>
                <Badge className={cn("text-sm uppercase", getRarityColor(purchase.item_snapshot.rarity))}>
                  {purchase.item_snapshot.rarity}
                </Badge>
                {purchase.item_snapshot.item_description && (
                  <p className="text-sm text-muted-foreground">
                    {purchase.item_snapshot.item_description}
                  </p>
                )}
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
                      Claim Reward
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
