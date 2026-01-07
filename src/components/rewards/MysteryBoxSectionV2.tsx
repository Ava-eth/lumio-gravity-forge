import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Loader2, 
  Palette, 
  Clock, 
  CheckCircle2, 
  Zap, 
  Gift,
  Package,
  ChevronRight,
  Trophy,
  History,
  MessageCircle,
  Coins,
  Image as ImageIcon,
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
  const [openingPhase, setOpeningPhase] = useState<'idle' | 'opening' | 'teasing' | 'revealing' | 'claiming'>('idle');
  const [revealedRewards, setRevealedRewards] = useState<WonItem[]>([]);
  const [pendingRewards, setPendingRewards] = useState<WonItem[]>([]);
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
        // Wait for animation, then go to teasing phase
        setTimeout(() => {
          const rewards = result.rewards || result.items || [];
          // Filter out any undefined/null items
          const validRewards = rewards.filter((r: WonItem) => r && r.name);
          setPendingRewards(validRewards); // Store for reveal on claim
          setOpeningPhase('teasing');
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
        // Get rewards - prefer result data, fallback to pendingRewards (which came from items_won in DB)
        // Normalize field names: database uses 'item_type', frontend expects 'reward_type'
        let claimedRewards: WonItem[] = [];
        
        // Try to get from result first
        const resultRewards = result.rewards || result.items_claimed || [];
        if (Array.isArray(resultRewards) && resultRewards.length > 0) {
          claimedRewards = resultRewards.map((r: any) => ({
            ...r,
            reward_type: r.reward_type || r.item_type, // Normalize
            item_type: r.item_type || r.reward_type,
          }));
        } else if (pendingRewards.length > 0) {
          // Fallback to pending rewards (set when user opened the box)
          claimedRewards = pendingRewards.map((r: any) => ({
            ...r,
            reward_type: r.reward_type || r.item_type,
            item_type: r.item_type || r.reward_type,
          }));
        }
        
        console.log('🎁 Claimed rewards:', claimedRewards);
        setRevealedRewards(claimedRewards);
        setOpeningPhase('revealing');
        
        // Full confetti celebration!
        setShowConfetti(true);
        setTimeout(() => setShowConfetti(false), 8000);
        
        toast({
          title: '🎉 Rewards Claimed!',
          description: 'Check out what you won!',
        });
        refetchBalance();
      } else {
        setOpeningPhase('teasing');
        toast({
          title: 'Claim Failed',
          description: result.reason,
          variant: 'destructive',
        });
      }
    } catch (error: any) {
      setOpeningPhase('teasing');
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
    setPendingRewards([]);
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
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-6 mb-8">
        <div className="space-y-2">
          <h2 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-white via-lumio-primary to-white animate-gradient-x flex items-center gap-3">
            <motion.div
              animate={{ 
                rotate: [0, 10, -10, 0],
                scale: [1, 1.1, 1],
                filter: ["brightness(1)", "brightness(1.5)", "brightness(1)"]
              }}
              transition={{ duration: 3, repeat: Infinity }}
            >
              <Gift className="w-10 h-10 text-lumio-primary drop-shadow-[0_0_15px_rgba(249,115,22,0.5)]" />
            </motion.div>
            Mystery Boxes
          </h2>
          <p className="text-muted-foreground font-medium text-lg">
            Test your luck and win amazing rewards!
          </p>
        </div>

        {walletAddress && (
          <div className="flex flex-wrap gap-3">
            {/* LP Balance */}
            <motion.div
              className="relative group overflow-hidden flex items-center gap-3 px-5 py-2.5 rounded-2xl bg-[#121212]/50 border border-lumio-primary/20 backdrop-blur-xl"
              whileHover={{ scale: 1.02 }}
            >
              <div className="absolute inset-0 bg-lumio-primary/10 group-hover:bg-lumio-primary/20 transition-colors" />
              <Palette className="w-5 h-5 text-lumio-primary drop-shadow-[0_0_8px_rgba(249,115,22,0.8)]" />
              <div className="flex flex-col relative">
                <span className="text-xs text-muted-foreground uppercase tracking-wider font-bold">Balance</span>
                <span className="font-black text-white text-xl leading-none">
                   {lpBalance?.balance?.toLocaleString() ?? '...'} <span className="text-lumio-primary text-sm">LP</span>
                </span>
              </div>
            </motion.div>

            {/* Active Boost */}
            {activeBoost?.has_boost && (
              <motion.div
                className="relative overflow-hidden flex items-center gap-3 px-5 py-2.5 rounded-2xl bg-[#121212]/50 border border-green-500/20 backdrop-blur-xl"
                animate={{ 
                  boxShadow: ['0 0 0 rgba(34,197,94,0)', '0 0 20px rgba(34,197,94,0.3)', '0 0 0 rgba(34,197,94,0)']
                }}
                transition={{ duration: 2, repeat: Infinity }}
              >
                 <div className="absolute inset-0 bg-green-500/10" />
                <Zap className="w-5 h-5 text-green-500 drop-shadow-[0_0_8px_rgba(34,197,94,0.8)]" />
                <div className="flex flex-col relative">
                   <span className="text-xs text-green-500/80 uppercase tracking-wider font-bold">Boost Active</span>
                   <span className="font-black text-white text-lg leading-none">
                     {activeBoost.multiplier}x <span className="text-green-500 text-sm">{activeBoost.days_remaining}d left</span>
                   </span>
                </div>
              </motion.div>
            )}
          </div>
        )}
      </div>

      {/* Main Content Tabs */}
      <Tabs defaultValue="boxes" className="space-y-8">
        <TabsList className="bg-black/20 p-1.5 border border-white/5 rounded-2xl backdrop-blur-md inline-flex">
          <TabsTrigger value="boxes" className="rounded-xl px-4 py-2 text-sm font-medium data-[state=active]:bg-lumio-primary/10 data-[state=active]:text-lumio-primary data-[state=active]:border-lumio-primary/50 data-[state=active]:border data-[state=active]:shadow-[0_0_15px_-5px_rgba(249,115,22,0.3)] transition-all border border-transparent">
            <Gift className="w-4 h-4 mr-2" />
            Available Boxes
          </TabsTrigger>
          <TabsTrigger value="inventory" className="rounded-xl px-4 py-2 text-sm font-medium data-[state=active]:bg-lumio-primary/10 data-[state=active]:text-lumio-primary data-[state=active]:border-lumio-primary/50 data-[state=active]:border data-[state=active]:shadow-[0_0_15px_-5px_rgba(249,115,22,0.3)] transition-all border border-transparent">
            <Package className="w-4 h-4 mr-2" />
            My Boxes
            {userBoxes && userBoxes.length > 0 && (
              <Badge variant="secondary" className="ml-2 bg-white/10 text-white border-0">
                {userBoxes.length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="history" className="rounded-xl px-4 py-2 text-sm font-medium data-[state=active]:bg-lumio-primary/10 data-[state=active]:text-lumio-primary data-[state=active]:border-lumio-primary/50 data-[state=active]:border data-[state=active]:shadow-[0_0_15px_-5px_rgba(249,115,22,0.3)] transition-all border border-transparent">
            <History className="w-4 h-4 mr-2" />
            History
          </TabsTrigger>
        </TabsList>

        {/* Available Boxes */}
        <TabsContent value="boxes" className="space-y-6">
          {boxesLoading ? (
            <div className="flex justify-center py-20">
              <Loader2 className="w-10 h-10 animate-spin text-lumio-primary" />
            </div>
          ) : boxes && boxes.length > 0 ? (
            <motion.div 
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8"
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
              <Gift className="w-16 h-16 mx-auto mb-4 text-muted-foreground/30" />
              <h3 className="text-lg font-semibold mb-2">No Boxes Available</h3>
              <p className="text-muted-foreground">Check back soon for new mystery boxes!</p>
            </Card>
          )}
        </TabsContent>


        {/* User's Inventory */}
        <TabsContent value="inventory" className="space-y-6">
          {!walletAddress ? (
            <Card className="p-12 text-center">
              <Gift className="w-16 h-16 mx-auto mb-4 text-muted-foreground/30" />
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
                    // Load saved rewards from items_won for reveal after claim
                    const savedRewards = purchase.items_won || [];
                    setPendingRewards(savedRewards);
                    setOpeningPhase('teasing');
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
      <Dialog open={!!selectedPurchase} onOpenChange={() => (openingPhase === 'idle' || openingPhase === 'revealing') && closeDialog()}>
        <DialogContent className="max-w-lg sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl">
              {openingPhase === 'opening' && '✨ Opening Box...'}
              {openingPhase === 'teasing' && '🎁 Something Special Awaits...'}
              {openingPhase === 'revealing' && '🎉 CONGRATULATIONS!'}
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

            {/* Teasing Phase - Suspenseful before claim */}
            {openingPhase === 'teasing' && (
              <div className="space-y-6">
                <motion.div 
                  className="text-center py-8"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.5 }}
                >
                  <motion.div
                    animate={{ 
                      rotate: [0, -5, 5, -5, 5, 0],
                      scale: [1, 1.1, 1, 1.1, 1]
                    }}
                    transition={{ duration: 2, repeat: Infinity }}
                    className="inline-block"
                  >
                    <Gift className="w-24 h-24 mx-auto mb-6 text-lumio-primary drop-shadow-[0_0_20px_rgba(249,115,22,0.5)]" />
                  </motion.div>
                  
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                  >
                    <p className="text-xl font-bold text-white mb-2">
                      Your reward is ready! 🎊
                    </p>
                    <p className="text-muted-foreground mb-4">
                      {pendingRewards.length > 0 
                        ? `You've won ${pendingRewards.length} amazing ${pendingRewards.length === 1 ? 'prize' : 'prizes'}!`
                        : "Something special is waiting for you..."
                      }
                    </p>
                    <motion.p 
                      className="text-sm text-white/60 font-medium tracking-wide uppercase"
                      animate={{ opacity: [0.5, 1, 0.5] }}
                      transition={{ duration: 1.5, repeat: Infinity }}
                    >
                      Click below to reveal and claim
                    </motion.p>
                  </motion.div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.5 }}
                >
                  <Button
                    className="w-full py-6 text-lg bg-gradient-to-r from-lumio-primary to-yellow-500 hover:opacity-90 shadow-lg shadow-lumio-primary/30"
                    onClick={handleClaim}
                    disabled={claimReward.isPending}
                  >
                    {claimReward.isPending ? (
                      <>
                        <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                        Revealing...
                      </>
                    ) : (
                      <>
                        <Palette className="w-5 h-5 mr-2" />
                        🎁 Reveal My Rewards! 🎁
                      </>
                    )}
                  </Button>
                </motion.div>
              </div>
            )}

            {/* Reward Reveal - After successful claim */}
            {openingPhase === 'revealing' && (
              <div className="space-y-6">
                {revealedRewards.length > 0 ? (
                  <>
                    <MultiRewardReveal
                      rewards={revealedRewards.map(r => ({
                        name: r.name,
                        description: r.description || undefined,
                        rarity: (r.rarity as keyof typeof RARITY_CONFIG) || 'common',
                        imageUrl: r.image_url || undefined,
                        glowColor: (r as any).glow_color,
                        rewardType: r.item_type || r.reward_type,
                        valueData: r.value_data,
                      }))}
                    />
                    
                    {/* Show what was actually claimed with details */}
                    <motion.div
                      className="space-y-3 pt-4 border-t border-border/50"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 1.2 }}
                    >
                      <p className="text-sm font-medium text-center text-muted-foreground">
                        What you received:
                      </p>
                      {revealedRewards.map((reward, idx) => {
                        const rewardType = reward.item_type || reward.reward_type;
                        const valueData = reward.value_data || {};
                        
                        return (
                          <div key={idx} className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border/50">
                            <div className="flex items-center gap-3">
                              {rewardType === 'lp_gain' && <Palette className="w-5 h-5 text-lumio-primary" />}
                              {rewardType === 'lp_boost' && <Zap className="w-5 h-5 text-yellow-500" />}
                              {rewardType === 'g_token' && <Coins className="w-5 h-5 text-green-500" />}
                              {rewardType === 'nft' && <ImageIcon className="w-5 h-5 text-purple-500" />}
                              {rewardType === 'mystery_box' && <Gift className="w-5 h-5 text-blue-500" />}
                              {rewardType === 'nothing' && <Gift className="w-5 h-5 text-muted-foreground" />}
                              <div>
                                <p className="font-medium text-sm">{reward.name}</p>
                                <p className="text-xs text-muted-foreground">
                                  {rewardType === 'lp_gain' && `+${valueData.amount} LP added to your balance`}
                                  {rewardType === 'lp_boost' && `${valueData.multiplier}x boost for ${valueData.duration_days} days`}
                                  {rewardType === 'g_token' && `${valueData.amount} G - Contact support to claim`}
                                  {rewardType === 'nft' && 'Contact support to claim your NFT'}
                                  {rewardType === 'mystery_box' && 'A new box has been added to your inventory!'}
                                  {rewardType === 'nothing' && 'Better luck next time!'}
                                </p>
                              </div>
                            </div>
                            {(rewardType === 'g_token' || rewardType === 'nft') && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="gap-1 text-xs"
                                onClick={() => window.location.href = '/about#support'}
                              >
                                <MessageCircle className="w-3 h-3" />
                                Contact Support
                              </Button>
                            )}
                          </div>
                        );
                      })}
                    </motion.div>
                    
                    <motion.p
                      className="text-center text-green-500 font-medium text-sm"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 1.5 }}
                    >
                      ✅ All rewards have been processed!
                    </motion.p>
                  </>
                ) : pendingRewards.length === 0 ? (
                  <div className="text-center py-8">
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: "spring", bounce: 0.5 }}
                    >
                      <Gift className="w-20 h-20 mx-auto mb-4 text-muted-foreground/50" />
                    </motion.div>
                    <p className="text-xl font-bold text-foreground mb-2">
                      No Rewards This Time 😅
                    </p>
                    <p className="text-muted-foreground">
                      Better luck next time! Try opening another box.
                    </p>
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: "spring", bounce: 0.5 }}
                    >
                      <CheckCircle2 className="w-20 h-20 mx-auto mb-4 text-green-500" />
                    </motion.div>
                    <p className="text-xl font-bold text-foreground mb-2">
                      Rewards Claimed! 🎉
                    </p>
                    <p className="text-muted-foreground">
                      Your rewards have been added to your account!
                    </p>
                  </div>
                )}

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: revealedRewards.length > 0 ? revealedRewards.length * 0.4 + 1 : 0.5 }}
                >
                  <Button
                    className="w-full py-4 bg-muted hover:bg-muted/80"
                    onClick={closeDialog}
                  >
                    Close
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
        "relative p-5 rounded-3xl border transition-all duration-300 overflow-hidden group",
        // Base glass style
        "bg-[#121212]/80 backdrop-blur-md",
        
        canOpen
          ? "border-green-500/30 shadow-[0_0_20px_-5px_rgba(34,197,94,0.1)] hover:border-green-500/50 hover:shadow-[0_0_25px_-5px_rgba(34,197,94,0.3)] cursor-pointer"
          : isOpened
            ? "border-lumio-primary/30 shadow-[0_0_20px_-5px_rgba(249,115,22,0.1)] hover:border-lumio-primary/50 cursor-pointer"
            : isClaimed
              ? "border-white/5 opacity-50 grayscale hover:opacity-75 cursor-default bg-black/40"
              : "border-white/10 hover:border-white/20 cursor-default"
      )}
      whileHover={canOpen || isOpened ? { scale: 1.02, y: -2 } : undefined}
      whileTap={canOpen || isOpened ? { scale: 0.98 } : undefined}
      onClick={canOpen ? onOpen : isOpened ? onClaim : undefined}
    >
      {/* Background glow on hover */}
      {(canOpen || isOpened) && (
        <div className={cn(
           "absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none",
           canOpen ? "bg-gradient-to-br from-green-500/5 to-transparent" : "bg-gradient-to-br from-lumio-primary/5 to-transparent"
        )} />
      )}

      {/* Ready indicator */}
      {canOpen && (
        <div className="absolute top-3 right-3 flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-green-500/10 border border-green-500/20 backdrop-blur-sm z-10">
             <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
            </span>
            <span className="text-[10px] font-bold text-green-500 uppercase tracking-wide">Ready</span>
        </div>
      )}

      <div className="flex items-center gap-5 relative z-10">
        {/* Box Image */}
        <div className={cn(
            "w-20 h-20 rounded-2xl flex items-center justify-center overflow-hidden border transition-colors duration-300",
            canOpen ? "bg-green-500/5 border-green-500/20" : "bg-white/5 border-white/5"
        )}>
          {(purchase.mystery_boxes as any)?.box_image_url ? (
            <img
              src={(purchase.mystery_boxes as any).box_image_url}
              alt=""
              className="w-full h-full object-contain drop-shadow-lg"
            />
          ) : (
            <Gift className={cn(
                "w-10 h-10", 
                canOpen ? "text-green-500" : isOpened ? "text-lumio-primary" : "text-muted-foreground"
            )} />
          )}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0 space-y-1">
          <h4 className="font-bold text-lg text-white truncate">{purchase.mystery_boxes?.name}</h4>
          <div className="text-sm font-medium">
            {purchase.status === 'purchased' && cooldown?.data && (
              <span className="flex items-center gap-1.5 text-yellow-500 bg-yellow-500/10 px-2 py-0.5 rounded-lg w-fit">
                <Clock className="w-3.5 h-3.5" />
                {cooldown.data.minutes}m {cooldown.data.seconds}s
              </span>
            )}
            {canOpen && (
              <span className="text-green-400 flex items-center gap-1">
                Tap to open
              </span>
            )}
            {isOpened && (
              <span className="text-white font-bold animate-pulse drop-shadow-[0_0_8px_rgba(249,115,22,0.8)]">
                Tap to claim rewards!
              </span>
            )}
            {isClaimed && (
              <span className="text-muted-foreground/60">Rewards claimed</span>
            )}
          </div>
        </div>

        {(canOpen || isOpened) && (
             <div className="bg-white/5 rounded-full p-2 border border-white/5 group-hover:bg-white/10 transition-colors">
                 <ChevronRight className="w-5 h-5 text-white/70 group-hover:text-white" />
             </div>
        )}
      </div>
    </motion.div>
  );
}

// History Item
function HistoryItem({ purchase }: { purchase: UserMysteryBoxPurchaseExtended }) {
  const rewards = purchase.items_won || [];
  
  return (
    <motion.div 
        className="flex items-center gap-5 p-4 rounded-2xl border border-white/5 bg-[#121212]/50 hover:bg-white/5 transition-colors group"
        whileHover={{ x: 2 }}
    >
      <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-white/5 to-white/10 border border-white/5 flex items-center justify-center text-muted-foreground group-hover:text-white transition-colors">
        <CheckCircle2 className="w-6 h-6" />
      </div>
      
      <div className="flex-1 min-w-0">
        <h4 className="font-bold text-white mb-0.5">{purchase.mystery_boxes?.name}</h4>
        <p className="text-sm text-neutral-400 font-medium truncate">
          {rewards.length > 0 
            ? rewards.map(r => r.name).join(', ')
            : 'No rewards'}
        </p>
      </div>

      <div className="text-right">
         <span className="text-xs font-medium text-muted-foreground bg-black/20 border border-white/5 px-2 py-1 rounded-lg">
            {purchase.claimed_at && new Date(purchase.claimed_at).toLocaleDateString()}
         </span>
      </div>
    </motion.div>
  );
}

export default MysteryBoxSectionV2;
