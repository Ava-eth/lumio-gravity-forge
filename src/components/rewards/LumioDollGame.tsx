import { useState, useCallback, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { 
  Gift, 
  Loader2, 
  Coins, 
  AlertCircle, 
  CheckCircle2, 
  ChevronRight, 
  XCircle,
  Palette,
  Trophy,
  RefreshCw
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useLPBalance } from '@/hooks/useLPMint';
import { useQueryClient } from '@tanstack/react-query';
import { cn } from '@/lib/utils';
import confetti from 'canvas-confetti';
import { useLumioDollConfig, DollLayer } from '@/hooks/useLumioDoll';

// Fallback doll layer configuration (used if DB is unavailable)
const DEFAULT_DOLL_LAYERS = [
  { layer_level: 1, lp_cost: 10, success_rate: 90, reward_lp: 15, layer_color: 'from-amber-500/20 to-amber-600/20', layer_name: 'Bronze' },
  { layer_level: 2, lp_cost: 20, success_rate: 75, reward_lp: 40, layer_color: 'from-gray-400/20 to-gray-500/20', layer_name: 'Silver' },
  { layer_level: 3, lp_cost: 50, success_rate: 60, reward_lp: 100, layer_color: 'from-yellow-400/20 to-yellow-500/20', layer_name: 'Gold' },
  { layer_level: 4, lp_cost: 100, success_rate: 45, reward_lp: 250, layer_color: 'from-purple-500/20 to-purple-600/20', layer_name: 'Diamond' },
  { layer_level: 5, lp_cost: 200, success_rate: 30, reward_lp: 1000, layer_color: 'from-lumio-primary/20 to-lumio-secondary/20', layer_name: 'Legendary' },
];

interface LumioDollGameProps {
  walletAddress: string | null;
}

type GameState = 'idle' | 'playing' | 'won' | 'lost' | 'cashed_out';

export function LumioDollGame({ walletAddress }: LumioDollGameProps) {
  const { toast } = useToast();
  const [gameState, setGameState] = useState<GameState>('idle');
  const [currentLayer, setCurrentLayer] = useState(0);
  const [accumulatedReward, setAccumulatedReward] = useState(0);
  const [totalSpent, setTotalSpent] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [animatingLayer, setAnimatingLayer] = useState<number | null>(null);
  
  const queryClient = useQueryClient();
  const { data: lpBalance, isLoading: isLoadingBalance } = useLPBalance(walletAddress);
  const { data: dbLayers, isLoading: isLoadingConfig, refetch: refetchConfig } = useLumioDollConfig();

  // Use database layers if available, otherwise fall back to defaults
  const dollLayers = useMemo(() => {
    if (dbLayers && dbLayers.length > 0) {
      return dbLayers.map(layer => ({
        layer_level: layer.layer_level,
        lp_cost: layer.lp_cost,
        success_rate: layer.success_rate,
        reward_lp: layer.reward_lp,
        layer_color: layer.layer_color || DEFAULT_DOLL_LAYERS[layer.layer_level - 1]?.layer_color || 'from-gray-500/20 to-gray-600/20',
        layer_name: layer.layer_name || `Layer ${layer.layer_level}`,
      }));
    }
    return DEFAULT_DOLL_LAYERS;
  }, [dbLayers]);

  useEffect(() => {
    if (walletAddress) {
      fetchLPBalance(walletAddress);
    }
  }, [walletAddress, fetchLPBalance]);

  const resetGame = useCallback(() => {
    setGameState('idle');
    setCurrentLayer(0);
    setAccumulatedReward(0);
    setTotalSpent(0);
    setAnimatingLayer(null);
  }, []);

  const cashOut = useCallback(() => {
    setGameState('cashed_out');
    toast({
      title: '💰 Cashed Out!',
      description: `You secured ${accumulatedReward} LP! Great play!`,
    });
    // Trigger confetti
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 }
    });
  }, [accumulatedReward, toast]);

  const attemptLayer = useCallback(async (layerIndex: number) => {
    if (!walletAddress || isProcessing) return;
    
    const layer = dollLayers[layerIndex];
    if ((lpBalance?.balance || 0) < layer.lp_cost) {
      toast({
        title: 'Insufficient LP',
        description: `You need ${layer.lp_cost} LP to attempt this layer`,
        variant: 'destructive',
      });
      return;
    }

    setIsProcessing(true);
    setAnimatingLayer(layerIndex);
    
    try {
      // TODO: Call server-side RNG API for provably fair randomness
      // For now, using client-side RNG (to be replaced with server-side)
      await new Promise(resolve => setTimeout(resolve, 2000)); // Suspense delay
      
      const randomValue = Math.random() * 100;
      const success = randomValue <= layer.success_rate;
      
      setTotalSpent(prev => prev + layer.lp_cost);
      
      if (success) {
        setAccumulatedReward(prev => prev + layer.reward_lp);
        setCurrentLayer(layerIndex + 1);
        setGameState('playing');
        
        if (layerIndex === dollLayers.length - 1) {
          // Won the final layer!
          setGameState('won');
          toast({
            title: '🎉 LEGENDARY WIN!',
            description: `You conquered all ${dollLayers.length} layers and won ${layer.reward_lp} LP!`,
          });
          // Big confetti celebration
          confetti({
            particleCount: 200,
            spread: 100,
            origin: { y: 0.6 }
          });
        } else {
          toast({
            title: '✨ Layer Unlocked!',
            description: `You won ${layer.reward_lp} LP! Total: ${accumulatedReward + layer.reward_lp} LP`,
          });
        }
      } else {
        // Lost - lose all accumulated rewards
        setGameState('lost');
        toast({
          title: '💔 Layer Failed',
          description: `You lost ${accumulatedReward} LP accumulated. Better luck next time!`,
          variant: 'destructive',
        });
      }
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to process layer attempt',
        variant: 'destructive',
      });
    } finally {
      setIsProcessing(false);
      setAnimatingLayer(null);
    }
  }, [walletAddress, isProcessing, lpBalance, accumulatedReward, toast, dollLayers]);

  const startGame = useCallback(() => {
    resetGame();
    setGameState('playing');
  }, [resetGame]);

  if (!walletAddress) {
    return (
      <Card className="bg-card/50 backdrop-blur border-border/50">
        <CardContent className="p-8 text-center">
          <Gift className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
          <p className="text-muted-foreground">Connect your wallet to play the Lumio Doll game</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-card/50 backdrop-blur border-lumio-primary/30 overflow-hidden">
      <CardHeader className="bg-gradient-to-r from-lumio-primary/10 to-lumio-secondary/10">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-xl">
              <Gift className="w-6 h-6 text-lumio-primary" />
              Lumio Doll
              <Badge variant="secondary" className="text-xs">Beta</Badge>
            </CardTitle>
            <CardDescription className="mt-1">
              Unlock layers for increasing rewards - but fail and lose everything!
            </CardDescription>
          </div>
          <div className="flex items-center gap-2 px-4 py-2 bg-card/50 rounded-lg">
            <Coins className="w-4 h-4 text-lumio-primary" />
            <span className="font-bold">{lpBalance?.balance || 0}</span>
            <span className="text-sm text-muted-foreground">LP</span>
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="p-6 space-y-6">
        {/* Game Status */}
        {gameState === 'playing' && accumulatedReward > 0 && (
          <div className="flex items-center justify-between p-4 bg-green-500/10 border border-green-500/30 rounded-lg">
            <div className="flex items-center gap-2">
              <Palette className="w-5 h-5 text-green-500" />
              <span className="font-medium">Accumulated Rewards</span>
            </div>
            <span className="text-2xl font-bold text-green-500">{accumulatedReward} LP</span>
          </div>
        )}

        {gameState === 'won' && (
          <div className="flex flex-col items-center gap-4 p-6 bg-gradient-to-r from-lumio-primary/20 to-lumio-secondary/20 rounded-lg text-center">
            <Trophy className="w-16 h-16 text-yellow-500" />
            <h3 className="text-2xl font-bold">🎉 LEGENDARY WINNER!</h3>
            <p className="text-muted-foreground">You conquered all 5 layers!</p>
            <div className="text-3xl font-bold text-lumio-primary">{accumulatedReward} LP WON</div>
            <Button onClick={resetGame} className="mt-4">Play Again</Button>
          </div>
        )}

        {gameState === 'lost' && (
          <div className="flex flex-col items-center gap-4 p-6 bg-red-500/10 border border-red-500/30 rounded-lg text-center">
            <XCircle className="w-16 h-16 text-red-500" />
            <h3 className="text-2xl font-bold">Layer Failed!</h3>
            <p className="text-muted-foreground">You lost all accumulated rewards</p>
            <div className="text-xl text-red-500">-{totalSpent} LP spent</div>
            <Button onClick={resetGame} className="mt-4" variant="outline">Try Again</Button>
          </div>
        )}

        {gameState === 'cashed_out' && (
          <div className="flex flex-col items-center gap-4 p-6 bg-green-500/10 border border-green-500/30 rounded-lg text-center">
            <CheckCircle2 className="w-16 h-16 text-green-500" />
            <h3 className="text-2xl font-bold">Cashed Out!</h3>
            <p className="text-muted-foreground">Smart move securing your rewards</p>
            <div className="text-3xl font-bold text-green-500">+{accumulatedReward} LP</div>
            <Button onClick={resetGame} className="mt-4">Play Again</Button>
          </div>
        )}

        {/* Layer Display */}
        {(gameState === 'idle' || gameState === 'playing') && (
          <div className="space-y-3">
            {isLoadingConfig ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-lumio-primary mr-2" />
                <span>Loading game configuration...</span>
              </div>
            ) : (
              dollLayers.map((layer, index) => {
                const isUnlocked = index < currentLayer;
                const isCurrent = index === currentLayer;
                const isLocked = index > currentLayer;
                const isAnimating = animatingLayer === index;

                return (
                  <div
                    key={layer.layer_level}
                    className={cn(
                      "relative p-4 rounded-lg border transition-all",
                      isUnlocked && "bg-green-500/10 border-green-500/30",
                      isCurrent && "bg-gradient-to-r border-lumio-primary/50",
                      isCurrent && layer.layer_color,
                      isLocked && "bg-muted/20 border-border/30 opacity-50",
                      isAnimating && "animate-pulse"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className={cn(
                          "w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg",
                          isUnlocked && "bg-green-500 text-white",
                          isCurrent && "bg-lumio-primary text-white",
                          isLocked && "bg-muted text-muted-foreground"
                        )}>
                          {isUnlocked ? <CheckCircle2 className="w-6 h-6" /> : layer.layer_level}
                        </div>
                        <div>
                          <div className="font-medium">{layer.layer_name || `Layer ${layer.layer_level}`}</div>
                          <div className="text-sm text-muted-foreground">
                            {layer.success_rate}% success rate
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <div className="text-sm text-muted-foreground">Cost</div>
                          <div className="font-semibold">{layer.lp_cost} LP</div>
                        </div>
                        <ChevronRight className="w-5 h-5 text-muted-foreground" />
                        <div className="text-right">
                          <div className="text-sm text-muted-foreground">Reward</div>
                          <div className="font-semibold text-lumio-primary">{layer.reward_lp} LP</div>
                        </div>
                      </div>
                    </div>
                    
                    {isCurrent && (
                      <Progress 
                        value={layer.success_rate} 
                        className="mt-3 h-2" 
                      />
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Action Buttons */}
        {gameState === 'idle' && (
          <Button 
            onClick={startGame}
            className="w-full h-14 text-lg font-bold bg-gradient-to-r from-lumio-primary to-lumio-secondary hover:opacity-90"
            disabled={isLoadingConfig || !dollLayers[0] || (lpBalance?.balance || 0) < dollLayers[0].lp_cost}
          >
            <Gift className="w-5 h-5 mr-2" />
            Start Game ({dollLayers[0]?.lp_cost || 10} LP)
          </Button>
        )}

        {gameState === 'playing' && currentLayer < dollLayers.length && (
          <div className="flex gap-4">
            {currentLayer > 0 && (
              <Button 
                onClick={cashOut}
                variant="outline"
                className="flex-1 h-14 text-lg font-bold border-green-500 text-green-500 hover:bg-green-500/10"
                disabled={isProcessing}
              >
                <Coins className="w-5 h-5 mr-2" />
                Cash Out ({accumulatedReward} LP)
              </Button>
            )}
            <Button 
              onClick={() => attemptLayer(currentLayer)}
              className={cn(
                "flex-1 h-14 text-lg font-bold bg-gradient-to-r from-lumio-primary to-lumio-secondary hover:opacity-90",
                currentLayer === 0 && "w-full"
              )}
              disabled={isProcessing || !dollLayers[currentLayer] || (lpBalance?.balance || 0) < dollLayers[currentLayer].lp_cost}
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Opening...
                </>
              ) : (
                <>
                  <Gift className="w-5 h-5 mr-2" />
                  Unlock {dollLayers[currentLayer]?.layer_name || `Layer ${currentLayer + 1}`} ({dollLayers[currentLayer]?.lp_cost} LP)
                </>
              )}
            </Button>
          </div>
        )}

        {/* Game Rules */}
        <div className="text-xs text-muted-foreground text-center space-y-1">
          <p>Each layer costs LP to unlock. Success rates decrease as you progress.</p>
          <p>If you fail a layer, you lose ALL accumulated rewards!</p>
          <p className="text-lumio-primary">Cash out anytime to secure your winnings.</p>
        </div>
      </CardContent>
    </Card>
  );
}
