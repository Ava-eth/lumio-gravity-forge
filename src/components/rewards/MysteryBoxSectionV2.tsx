import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Package, 
  Loader2, 
  Sparkles, 
  Clock, 
  CheckCircle2, 
  Zap, 
  Gift,
  ChevronRight,
  Trophy,
  History,
} from 'lucide-react';
import Confetti from 'react-confetti';
import { useWindowSize } from 'react-use';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
  useUserMysteryBoxHistory,
  MysteryBoxWithConfig,
  UserMysteryBoxPurchaseExtended,
  WonItem,
} from '@/hooks/useMysteryBox';
import { useLPBalance } from '@/hooks/useLPPurchase';
import {
  MysteryBoxDisplay,
  BoxOpeningAnimation,
  MultiRewardReveal,
  RARITY_CONFIG,
} from './MysteryBoxAnimations';

interface MysteryBoxSectionProps {
  walletAddress: string | null;
}

export function MysteryBoxSectionV2({ walletAddress }: MysteryBoxSectionProps) {
  const { toast } = useToast();
  const { width, height } = useWindowSize();
  const { data: boxes, isLoading: boxesLoading } = useMysteryBoxes();
  const { data: userBoxes, isLoading: userBoxesLoading } = useUserMysteryBoxes(walletAddress);
  const { data: boxHistory } = useUserMysteryBoxHistory(walletAddress);
  const { data: lpBalance, refetch: refetchBalance } = useLPBalance(walletAddress);
  const { data: activeBoost } = useActiveLPBoost(walletAddress);
  
  const [selectedPurchase, setSelectedPurchase] = useState<UserMysteryBoxPurchaseExtended | null>(null);
  const [openingPhase, setOpeningPhase] = useState<'idle' | 'opening' | 'revealing' | 'claiming'>('idle');
  const [revealedRewards, setRevealedRewards] = useState<WonItem[]>([]);
  const [showConfetti, setShowConfetti] = useState(false);
  const [purchasingBoxId, setPurchasingBoxId] = useState<string | null>(null);

  const purchaseBox = usePurchaseMysteryBox();
  const openBox = useOpenMysteryBox();
  const claimReward = useClaimMysteryBoxReward();

  // Handle box purchase
  const handlePurchase = async (box: MysteryBoxWithConfig) => {
    if (!walletAddress) {
      toast({
        title: 'Connect Wallet',
        description: 'Please connect your wallet first',
        variant: 'destructive',
      });
      return;
    }

    // Prevent double-click / multiple purchases
    if (purchasingBoxId) return;
    setPurchasingBoxId(box.id);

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
        refetchBalance();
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
    } finally {
      setPurchasingBoxId(null);
    }
  };

  // Handle box opening
  const handleOpenBox = async (purchase: UserMysteryBoxPurchaseExtended) => {
    if (!walletAddress) return;

    setSelectedPurchase(purchase);
    setOpeningPhase('opening');

    try {
      const result = await openBox.mutateAsync({
        walletAddress,
        purchaseId: purchase.id,
      });

      if (result.success) {
        // Wait for animation, then reveal
        setTimeout(() => {
          const rewards = result.rewards || result.items || [];
          // Filter out any undefined/null items
          const validRewards = rewards.filter((r: WonItem) => r && r.name);
          setRevealedRewards(validRewards);
          setOpeningPhase('revealing');
          
          // Show confetti for rare+ rewards
          const hasRare = validRewards.some((r: WonItem) => 
            ['rare', 'epic', 'legendary'].includes(r?.rarity)
          );
          if (hasRare) {
            setShowConfetti(true);
            setTimeout(() => setShowConfetti(false), 5000);
          }
        }, 1500);
      } else {
        setOpeningPhase('idle');
        toast({
          title: 'Cannot Open',
          description: result.reason,
          variant: 'destructive',
        });
      }
    } catch (error: any) {
      setOpeningPhase('idle');
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  // Handle claiming rewards
  const handleClaim = async () => {
    if (!walletAddress || !selectedPurchase) return;

    setOpeningPhase('claiming');

    try {
      const result = await claimReward.mutateAsync({
        walletAddress,
        purchaseId: selectedPurchase.id,
      });

      if (result.success) {
        toast({
          title: '✨ Rewards Claimed!',
          description: 'Your rewards have been added to your account',
        });
        refetchBalance();
        setSelectedPurchase(null);
        setOpeningPhase('idle');
        setRevealedRewards([]);
      } else {
        setOpeningPhase('revealing');
        toast({
          title: 'Claim Failed',
          description: result.reason,
          variant: 'destructive',
        });
      }
    } catch (error: any) {
      setOpeningPhase('revealing');
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  const closeDialog = () => {
    setSelectedPurchase(null);
    setOpeningPhase('idle');
    setRevealedRewards([]);
  };

  return (
    <div className="space-y-8">
      {/* Confetti */}
      {showConfetti && (
        <Confetti
          width={width}
          height={height}
          recycle={false}
          numberOfPieces={300}
          colors={['#F97316', '#EAB308', '#A855F7', '#3B82F6', '#22C55E']}
        />
      )}

      {/* Header with LP Balance */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold flex items-center gap-3">
            <motion.div
              animate={{ rotate: [0, 10, -10, 0] }}
              transition={{ duration: 2, repeat: Infinity }}
            >
              <Package className="w-8 h-8 text-lumio-primary" />
            </motion.div>
            Mystery Boxes
          </h2>
          <p className="text-muted-foreground mt-1">
            Test your luck and win amazing rewards!
          </p>
        </div>

        {walletAddress && (
          <div className="flex flex-wrap gap-3">
            {/* LP Balance */}
            <motion.div
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-lumio-primary/20 to-lumio-secondary/10 border border-lumio-primary/30"
              whileHover={{ scale: 1.02 }}
            >
              <Sparkles className="w-5 h-5 text-lumio-primary" />
              <span className="text-sm text-muted-foreground">Balance:</span>
              <span className="font-bold text-lumio-primary text-lg">
                {lpBalance?.balance?.toLocaleString() ?? '...'} LP
              </span>
            </motion.div>

            {/* Active Boost */}
            {activeBoost?.has_boost && (
              <motion.div
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-green-500/20 to-emerald-500/10 border border-green-500/30"
                animate={{ 
                  boxShadow: ['0 0 0 rgba(34,197,94,0)', '0 0 20px rgba(34,197,94,0.3)', '0 0 0 rgba(34,197,94,0)']
                }}
                transition={{ duration: 2, repeat: Infinity }}
              >
                <Zap className="w-5 h-5 text-green-500" />
                <span className="font-bold text-green-500">{activeBoost.multiplier}x LP</span>
                <span className="text-xs text-green-500/70">
                  {activeBoost.days_remaining}d left
                </span>
              </motion.div>
            )}
          </div>
        )}
      </div>

      {/* Main Content Tabs */}
      <Tabs defaultValue="boxes" className="space-y-6">
        <TabsList className="bg-muted/50 p-1">
          <TabsTrigger value="boxes" className="flex items-center gap-2">
            <Package className="w-4 h-4" />
            Available Boxes
          </TabsTrigger>
          <TabsTrigger value="inventory" className="flex items-center gap-2">
            <Gift className="w-4 h-4" />
            My Boxes
            {userBoxes && userBoxes.length > 0 && (
              <Badge variant="secondary" className="ml-1">
                {userBoxes.length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="history" className="flex items-center gap-2">
            <History className="w-4 h-4" />
            History
          </TabsTrigger>
        </TabsList>

        {/* Available Boxes */}
        <TabsContent value="boxes" className="space-y-6">
          {boxesLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-lumio-primary" />
            </div>
          ) : boxes && boxes.length > 0 ? (
            <motion.div 
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
              initial="hidden"
              animate="visible"
              variants={{
                visible: {
                  transition: { staggerChildren: 0.1 }
                }
              }}
            >
              {boxes.map((box, index) => (
                <motion.div
                  key={box.id}
                  variants={{
                    hidden: { opacity: 0, y: 20 },
                    visible: { opacity: 1, y: 0 }
                  }}
                >
                  <MysteryBoxDisplay
                    name={box.name}
                    description={box.description || undefined}
                    lpCost={box.lp_cost}
                    imageUrl={box.box_image_url || undefined}
                    themeColor={box.theme_color || '#F97316'}
                    minItems={box.min_items}
                    maxItems={box.max_items}
                    canAfford={(lpBalance?.balance ?? 0) >= box.lp_cost}
                    isPurchasing={purchasingBoxId === box.id}
                    onPurchase={() => handlePurchase(box)}
                    disabled={!walletAddress || (purchasingBoxId !== null && purchasingBoxId !== box.id)}
                  />
                </motion.div>
              ))}
            </motion.div>
          ) : (
            <Card className="p-12 text-center">
              <Package className="w-16 h-16 mx-auto mb-4 text-muted-foreground/30" />
              <h3 className="text-lg font-semibold mb-2">No Boxes Available</h3>
              <p className="text-muted-foreground">Check back soon for new mystery boxes!</p>
            </Card>
          )}
        </TabsContent>


        {/* User's Inventory */}
        <TabsContent value="inventory" className="space-y-6">
          {!walletAddress ? (
            <Card className="p-12 text-center">
              <Package className="w-16 h-16 mx-auto mb-4 text-muted-foreground/30" />
              <h3 className="text-lg font-semibold mb-2">Connect Your Wallet</h3>
              <p className="text-muted-foreground">Connect your wallet to view your mystery boxes</p>
            </Card>
          ) : userBoxesLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-lumio-primary" />
            </div>
          ) : userBoxes && userBoxes.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {userBoxes.map((purchase) => (
                <UserBoxCard
                  key={purchase.id}
                  purchase={purchase}
                  onOpen={() => handleOpenBox(purchase)}
                  onClaim={() => {
                    setSelectedPurchase(purchase);
                    // Load saved rewards from items_won if available
                    const savedRewards = purchase.items_won || [];
                    if (savedRewards.length > 0) {
                      setRevealedRewards(savedRewards);
                      setOpeningPhase('revealing');
                    } else {
                      // No rewards saved, just show claim dialog
                      setOpeningPhase('revealing');
                    }
                  }}
                />
              ))}
            </div>
          ) : (
            <Card className="p-12 text-center">
              <Gift className="w-16 h-16 mx-auto mb-4 text-muted-foreground/30" />
              <h3 className="text-lg font-semibold mb-2">No Boxes Yet</h3>
              <p className="text-muted-foreground mb-4">Purchase a mystery box to get started!</p>
              <Button onClick={() => (document.querySelector('[data-value="boxes"]') as HTMLElement)?.click()}>
                Browse Boxes
                <ChevronRight className="w-4 h-4 ml-2" />
              </Button>
            </Card>
          )}
        </TabsContent>

        {/* History */}
        <TabsContent value="history" className="space-y-6">
          {!walletAddress ? (
            <Card className="p-12 text-center">
              <History className="w-16 h-16 mx-auto mb-4 text-muted-foreground/30" />
              <h3 className="text-lg font-semibold mb-2">Connect Your Wallet</h3>
              <p className="text-muted-foreground">Connect your wallet to view your history</p>
            </Card>
          ) : boxHistory && boxHistory.length > 0 ? (
            <div className="space-y-3">
              {boxHistory.map((purchase) => (
                <HistoryItem key={purchase.id} purchase={purchase} />
              ))}
            </div>
          ) : (
            <Card className="p-12 text-center">
              <Trophy className="w-16 h-16 mx-auto mb-4 text-muted-foreground/30" />
              <h3 className="text-lg font-semibold mb-2">No History Yet</h3>
              <p className="text-muted-foreground">Your claimed rewards will appear here</p>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* Opening Dialog */}
      <Dialog open={!!selectedPurchase} onOpenChange={() => openingPhase === 'idle' && closeDialog()}>
        <DialogContent className="max-w-lg sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl">
              {openingPhase === 'opening' && '✨ Opening Box...'}
              {openingPhase === 'revealing' && '🎉 You Won!'}
              {openingPhase === 'claiming' && '⏳ Claiming...'}
              {openingPhase === 'idle' && selectedPurchase?.mystery_boxes?.name}
            </DialogTitle>
          </DialogHeader>

          <div className="py-6">
            {/* Opening Animation */}
            {openingPhase === 'opening' && selectedPurchase && (
              <BoxOpeningAnimation
                isOpen={true}
                boxName={selectedPurchase.mystery_boxes?.name || 'Mystery Box'}
                boxImage={(selectedPurchase.mystery_boxes as any)?.box_image_url}
                themeColor="#F97316"
              />
            )}

            {/* Reward Reveal */}
            {openingPhase === 'revealing' && (
              <div className="space-y-6">
                {revealedRewards.length > 0 ? (
                  <MultiRewardReveal
                    rewards={revealedRewards.map(r => ({
                      name: r.name,
                      description: r.description || undefined,
                      rarity: (r.rarity as keyof typeof RARITY_CONFIG) || 'common',
                      imageUrl: r.image_url || undefined,
                      glowColor: (r as any).glow_color,
                      rewardType: r.item_type,
                      valueData: r.value_data,
                    }))}
                  />
                ) : (
                  <div className="text-center py-8">
                    <Gift className="w-16 h-16 mx-auto mb-4 text-lumio-primary" />
                    <p className="text-muted-foreground">
                      Your reward is ready to claim!
                    </p>
                  </div>
                )}

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: revealedRewards.length > 0 ? revealedRewards.length * 0.4 + 0.5 : 0.3 }}
                >
                  <Button
                    className="w-full py-6 text-lg bg-gradient-to-r from-lumio-primary to-lumio-secondary hover:opacity-90"
                    onClick={handleClaim}
                    disabled={claimReward.isPending}
                  >
                    {claimReward.isPending ? (
                      <>
                        <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                        Claiming...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-5 h-5 mr-2" />
                        Claim Rewards
                      </>
                    )}
                  </Button>
                </motion.div>
              </div>
            )}

            {/* Claiming State */}
            {openingPhase === 'claiming' && (
              <div className="flex flex-col items-center justify-center py-12">
                <Loader2 className="w-12 h-12 animate-spin text-lumio-primary mb-4" />
                <p className="text-muted-foreground">Processing your rewards...</p>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// User's Box Card
function UserBoxCard({
  purchase,
  onOpen,
  onClaim,
}: {
  purchase: UserMysteryBoxPurchaseExtended;
  onOpen: () => void;
  onClaim: () => void;
}) {
  const cooldown = useBoxCooldown(purchase.can_open_at);
  const canOpen = purchase.status === 'purchased' && !cooldown?.data;
  const isOpened = purchase.status === 'opened';
  const isClaimed = purchase.status === 'claimed';

  return (
    <motion.div
      className={cn(
        "relative p-4 rounded-xl border-2 transition-all",
        canOpen
          ? "border-green-500/50 bg-green-500/5 hover:bg-green-500/10 cursor-pointer"
          : isOpened
            ? "border-lumio-primary/60 bg-lumio-primary/5 cursor-pointer hover:bg-lumio-primary/10"
            : isClaimed
              ? "border-border bg-muted/30 cursor-default opacity-60"
              : "border-border hover:border-lumio-primary/30 cursor-default"
      )}
      whileHover={canOpen || isOpened ? { scale: 1.02 } : undefined}
      whileTap={canOpen || isOpened ? { scale: 0.98 } : undefined}
      onClick={canOpen ? onOpen : isOpened ? onClaim : undefined}
    >
      {/* Ready indicator */}
      {canOpen && (
        <motion.div
          className="absolute -top-2 -right-2 w-4 h-4 bg-green-500 rounded-full"
          animate={{ scale: [1, 1.2, 1] }}
          transition={{ duration: 1, repeat: Infinity }}
        />
      )}

      <div className="flex items-center gap-4">
        {/* Box Image */}
        <div className="w-16 h-16 rounded-lg bg-muted/50 flex items-center justify-center overflow-hidden">
          {(purchase.mystery_boxes as any)?.box_image_url ? (
            <img
              src={(purchase.mystery_boxes as any).box_image_url}
              alt=""
              className="w-full h-full object-contain"
            />
          ) : (
            <Package className="w-8 h-8 text-lumio-primary" />
          )}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <h4 className="font-semibold truncate">{purchase.mystery_boxes?.name}</h4>
          <div className="text-sm text-muted-foreground">
            {purchase.status === 'purchased' && cooldown?.data && (
              <span className="flex items-center gap-1 text-yellow-500">
                <Clock className="w-3 h-3" />
                {cooldown.data.minutes}m {cooldown.data.seconds}s
              </span>
            )}
            {canOpen && (
              <span className="text-green-500">Ready to open!</span>
            )}
            {isOpened && (
              <span className="text-lumio-primary">Claim your rewards</span>
            )}
            {isClaimed && (
              <span className="text-muted-foreground">Already claimed</span>
            )}
          </div>
        </div>

        <ChevronRight className="w-5 h-5 text-muted-foreground" />
      </div>
    </motion.div>
  );
}

// History Item
function HistoryItem({ purchase }: { purchase: UserMysteryBoxPurchaseExtended }) {
  const rewards = purchase.items_won || [];
  
  return (
    <div className="flex items-center gap-4 p-4 rounded-xl border border-border/50 bg-muted/30">
      <div className="w-12 h-12 rounded-lg bg-muted/50 flex items-center justify-center">
        <Package className="w-6 h-6 text-muted-foreground" />
      </div>
      
      <div className="flex-1 min-w-0">
        <h4 className="font-medium">{purchase.mystery_boxes?.name}</h4>
        <p className="text-sm text-muted-foreground truncate">
          {rewards.length > 0 
            ? rewards.map(r => r.name).join(', ')
            : 'No rewards'}
        </p>
      </div>

      <div className="text-right text-sm text-muted-foreground">
        {purchase.claimed_at && new Date(purchase.claimed_at).toLocaleDateString()}
      </div>
    </div>
  );
}

export default MysteryBoxSectionV2;
