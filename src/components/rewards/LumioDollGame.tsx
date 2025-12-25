import { useState, useCallback, useEffect } from 'react';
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
  Sparkles,
  Trophy
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useLPMint } from '@/hooks/useLPMint';
import { cn } from '@/lib/utils';
import confetti from 'canvas-confetti';

// Doll layer configuration
const DOLL_LAYERS = [
  { level: 1, lpCost: 10, successRate: 90, rewardLP: 15, color: 'from-amber-500/20 to-amber-600/20' },
  { level: 2, lpCost: 20, successRate: 75, rewardLP: 40, color: 'from-gray-400/20 to-gray-500/20' },
  { level: 3, lpCost: 50, successRate: 60, rewardLP: 100, color: 'from-yellow-400/20 to-yellow-500/20' },
  { level: 4, lpCost: 100, successRate: 45, rewardLP: 250, color: 'from-purple-500/20 to-purple-600/20' },
  { level: 5, lpCost: 200, successRate: 30, rewardLP: 1000, color: 'from-lumio-primary/20 to-lumio-secondary/20' },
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
  
  const { lpBalance, isLoadingBalance, fetchLPBalance, checkSufficientBalance } = useLPMint();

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
    
    const layer = DOLL_LAYERS[layerIndex];
    if (!checkSufficientBalance(layer.lpCost)) {
      toast({
        title: 'Insufficient LP',
        description: `You need ${layer.lpCost} LP to attempt this layer`,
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
      const success = randomValue <= layer.successRate;
      
      setTotalSpent(prev => prev + layer.lpCost);
      
      if (success) {
        setAccumulatedReward(prev => prev + layer.rewardLP);
        setCurrentLayer(layerIndex + 1);
        setGameState('playing');
        
        if (layerIndex === DOLL_LAYERS.length - 1) {
          // Won the final layer!
          setGameState('won');
          toast({
            title: '🎉 LEGENDARY WIN!',
            description: `You conquered all 5 layers and won ${layer.rewardLP} LP!`,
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
            description: `You won ${layer.rewardLP} LP! Total: ${accumulatedReward + layer.rewardLP} LP`,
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
  }, [walletAddress, isProcessing, checkSufficientBalance, accumulatedReward, toast]);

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
              <Sparkles className="w-5 h-5 text-green-500" />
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
            {DOLL_LAYERS.map((layer, index) => {
              const isUnlocked = index < currentLayer;
              const isCurrent = index === currentLayer;
              const isLocked = index > currentLayer;
              const isAnimating = animatingLayer === index;

              return (
                <div
                  key={layer.level}
                  className={cn(
                    "relative p-4 rounded-lg border transition-all",
                    isUnlocked && "bg-green-500/10 border-green-500/30",
                    isCurrent && "bg-gradient-to-r border-lumio-primary/50",
                    isCurrent && layer.color,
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
                        {isUnlocked ? <CheckCircle2 className="w-6 h-6" /> : layer.level}
                      </div>
                      <div>
                        <div className="font-medium">Layer {layer.level}</div>
                        <div className="text-sm text-muted-foreground">
                          {layer.successRate}% success rate
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <div className="text-sm text-muted-foreground">Cost</div>
                        <div className="font-semibold">{layer.lpCost} LP</div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-muted-foreground" />
                      <div className="text-right">
                        <div className="text-sm text-muted-foreground">Reward</div>
                        <div className="font-semibold text-lumio-primary">{layer.rewardLP} LP</div>
                      </div>
                    </div>
                  </div>
                  
                  {isCurrent && (
                    <Progress 
                      value={layer.successRate} 
                      className="mt-3 h-2" 
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Action Buttons */}
        {gameState === 'idle' && (
          <Button 
            onClick={startGame}
            className="w-full h-14 text-lg font-bold bg-gradient-to-r from-lumio-primary to-lumio-secondary hover:opacity-90"
            disabled={!checkSufficientBalance(DOLL_LAYERS[0].lpCost)}
          >
            <Gift className="w-5 h-5 mr-2" />
            Start Game (10 LP)
          </Button>
        )}

        {gameState === 'playing' && currentLayer < DOLL_LAYERS.length && (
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
              disabled={isProcessing || !checkSufficientBalance(DOLL_LAYERS[currentLayer].lpCost)}
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Opening...
                </>
              ) : (
                <>
                  <Gift className="w-5 h-5 mr-2" />
                  Unlock Layer {currentLayer + 1} ({DOLL_LAYERS[currentLayer].lpCost} LP)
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
