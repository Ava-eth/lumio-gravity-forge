import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Trophy, 
  Clock, 
  Ticket, 
  Users, 
  Palette, 
  Crown, 
  Loader2,
  Coins,
  Zap,
  MessageCircle,
  ChevronRight,
  Award,
  TrendingUp,
  Minus,
  Plus,
  Copy,
  ShieldCheck,
} from 'lucide-react';
import Confetti from 'react-confetti';
import { useWindowSize } from 'react-use';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import {
  useActiveLPRaffle,
  useLPRaffleSummary,
  useRaffleParticipants,
  useUserRaffleTickets,
  useRecentRaffleWinners,
  useBuyRaffleTickets,
  useLPRaffleCountdown,
  formatWalletShort,
} from '@/hooks/useLPRaffle';
import { useLPBalance } from '@/hooks/useLPPurchase';

interface RaffleSectionV2Props {
  walletAddress: string | null;
}

// Floating particles for gamefi feel
function FloatingParticle({ delay, color }: { delay: number; color: string }) {
  return (
    <motion.div
      className="absolute w-2 h-2 rounded-full opacity-60"
      style={{ backgroundColor: color }}
      initial={{ 
        x: Math.random() * 100 - 50, 
        y: Math.random() * 100,
        scale: 0 
      }}
      animate={{ 
        y: [null, -200],
        x: [null, Math.random() * 40 - 20],
        scale: [0, 1, 0],
        opacity: [0, 0.8, 0]
      }}
      transition={{ 
        duration: 3 + Math.random() * 2,
        delay,
        repeat: Infinity,
        ease: 'easeOut'
      }}
    />
  );
}

// Pulsing glow effect
function PrizeGlow() {
  return (
    <motion.div
      className="absolute inset-0 rounded-2xl"
      style={{
        background: 'radial-gradient(circle at center, rgba(234,179,8,0.3), transparent 70%)'
      }}
      animate={{
        opacity: [0.3, 0.6, 0.3],
        scale: [0.95, 1.05, 0.95],
      }}
      transition={{ duration: 2, repeat: Infinity }}
    />
  );
}

// Countdown display
function CountdownDisplay({ hours, minutes, seconds, isEnded }: {
  hours: number;
  minutes: number;
  seconds: number;
  isEnded: boolean;
}) {
  if (isEnded) {
    return (
      <div className="text-center">
        <Badge className="bg-red-500/20 text-red-400 text-lg px-4 py-2">
          Raffle Ended - Picking Winner...
        </Badge>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center gap-2">
      <TimeUnit value={hours} label="HRS" />
      <span className="text-2xl font-bold text-lumio-primary animate-pulse">:</span>
      <TimeUnit value={minutes} label="MIN" />
      <span className="text-2xl font-bold text-lumio-primary animate-pulse">:</span>
      <TimeUnit value={seconds} label="SEC" />
    </div>
  );
}

function TimeUnit({ value, label }: { value: number; label: string }) {
  return (
    <motion.div 
      className="flex flex-col items-center"
      key={value}
      initial={{ scale: 1.1 }}
      animate={{ scale: 1 }}
      transition={{ duration: 0.2 }}
    >
      <div className="bg-gradient-to-b from-lumio-primary/20 to-lumio-primary/5 rounded-lg px-4 py-2 min-w-[60px] border border-lumio-primary/30">
        <span className="text-3xl font-mono font-bold text-white">
          {value.toString().padStart(2, '0')}
        </span>
      </div>
      <span className="text-xs text-muted-foreground mt-1">{label}</span>
    </motion.div>
  );
}

// Participant row
function ParticipantRow({ wallet, tickets, rank, isUser }: {
  wallet: string;
  tickets: number;
  rank: number;
  isUser: boolean;
}) {
  return (
    <motion.div
      className={cn(
        "flex items-center justify-between p-3 rounded-lg border transition-all",
        isUser 
          ? "bg-lumio-primary/10 border-lumio-primary/30" 
          : "bg-muted/30 border-border/50 hover:bg-muted/50"
      )}
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: rank * 0.05 }}
    >
      <div className="flex items-center gap-3">
        {rank <= 3 ? (
          <div className={cn(
            "w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold",
            rank === 1 && "bg-yellow-500 text-black",
            rank === 2 && "bg-gray-400 text-black",
            rank === 3 && "bg-amber-600 text-white"
          )}>
            {rank}
          </div>
        ) : (
          <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center text-xs">
            {rank}
          </div>
        )}
        <button
          className={cn("font-mono hover:opacity-80 transition-opacity inline-flex items-center gap-1", isUser && "text-lumio-primary font-semibold")}
          onClick={() => navigator.clipboard.writeText(wallet)}
          title="Click to copy full address"
        >
          {formatWalletShort(wallet)}
          {isUser && <span className="ml-1 text-xs">(You)</span>}
          <Copy className="w-3 h-3 opacity-40" />
        </button>
      </div>
      <Badge variant={isUser ? "default" : "secondary"}>
        <Ticket className="w-3 h-3 mr-1" />
        {tickets}
      </Badge>
    </motion.div>
  );
}

// Previous winner card
function WinnerCard({ winner }: { winner: any }) {
  return (
    <motion.div
      className="flex items-center gap-3 p-3 rounded-lg bg-gradient-to-r from-yellow-500/10 to-amber-500/5 border border-yellow-500/20"
      whileHover={{ scale: 1.02 }}
    >
      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-yellow-500 to-amber-600 flex items-center justify-center">
        <Crown className="w-5 h-5 text-white" />
      </div>
      <div className="flex-1 min-w-0">
        <button
          className="font-mono text-sm truncate hover:text-yellow-400 transition-colors inline-flex items-center gap-1"
          onClick={() => navigator.clipboard.writeText(winner.winner_wallet)}
          title="Click to copy full address"
        >
          {formatWalletShort(winner.winner_wallet)}
          <Copy className="w-3 h-3 opacity-40" />
        </button>
        <p className="text-xs text-muted-foreground">
          Won {winner.raffles?.g_token_prize || 0} G • {winner.ticket_count} tickets
        </p>
      </div>
      <Badge variant="outline" className="text-yellow-500 border-yellow-500/30">
        Winner
      </Badge>
    </motion.div>
  );
}

export function RaffleSectionV2({ walletAddress }: RaffleSectionV2Props) {
  const { toast } = useToast();
  const { width, height } = useWindowSize();
  const [ticketCount, setTicketCount] = useState(1);
  const [showConfetti, setShowConfetti] = useState(false);
  const [showParticipants, setShowParticipants] = useState(false);

  // Queries
  const { data: raffle, isLoading: raffleLoading } = useActiveLPRaffle();
  const { data: summary } = useLPRaffleSummary(raffle?.id || null);
  const { data: participantsData } = useRaffleParticipants(raffle?.id || null);
  const { data: userTickets } = useUserRaffleTickets(raffle?.id || null, walletAddress);
  const { data: recentWinners } = useRecentRaffleWinners(3);
  const { data: countdown } = useLPRaffleCountdown(raffle?.end_date || null);
  const { data: lpBalance, refetch: refetchBalance } = useLPBalance(walletAddress);

  const buyTickets = useBuyRaffleTickets();

  const handleBuyTickets = async () => {
    if (!walletAddress || !raffle) {
      toast({
        title: 'Connect Wallet',
        description: 'Please connect your wallet first',
        variant: 'destructive',
      });
      return;
    }

    try {
      const result = await buyTickets.mutateAsync({
        walletAddress,
        raffleId: raffle.id,
        ticketCount,
      });

      if (result.success) {
        toast({
          title: '🎟️ Tickets Purchased!',
          description: result.message,
        });
        setTicketCount(1);
        refetchBalance();
        
        // Show confetti for multiple tickets
        if (ticketCount >= 5) {
          setShowConfetti(true);
          setTimeout(() => setShowConfetti(false), 3000);
        }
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

  const openSupportChat = () => {
    // Trigger support chat bubble
    const event = new CustomEvent('open-support-chat');
    window.dispatchEvent(event);
  };

  const ticketCost = raffle?.lp_cost_per_ticket || 50;
  const totalCost = ticketCount * ticketCost;
  const canAfford = (lpBalance?.balance || 0) >= totalCost;
  const isActive = raffle?.status === 'active' && !countdown?.ended;

  if (raffleLoading) {
    return (
      <div className="flex justify-center p-12">
        <Loader2 className="w-8 h-8 animate-spin text-lumio-primary" />
      </div>
    );
  }

  if (!raffle) {
    return (
      <Card className="p-12 text-center">
        <Trophy className="w-16 h-16 mx-auto mb-4 text-muted-foreground/30" />
        <h3 className="text-xl font-semibold mb-2">No Active Raffle</h3>
        <p className="text-muted-foreground mb-4">Check back soon for the next raffle!</p>
        {recentWinners && recentWinners.length > 0 && (
          <div className="mt-8">
            <h4 className="text-sm font-medium text-muted-foreground mb-3">Recent Winners</h4>
            <div className="space-y-2 max-w-md mx-auto">
              {recentWinners.map((winner) => (
                <WinnerCard key={winner.id} winner={winner} />
              ))}
            </div>
          </div>
        )}
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Confetti */}
      {showConfetti && (
        <Confetti
          width={width}
          height={height}
          recycle={false}
          numberOfPieces={200}
          colors={['#F97316', '#EAB308', '#22C55E', '#3B82F6']}
        />
      )}

      {/* Main Raffle Card */}
      <motion.div
        className="relative"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <Card className="relative overflow-hidden border-2 border-lumio-primary/30 bg-gradient-to-b from-background to-lumio-primary/5">
          {/* Floating particles */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            {[...Array(8)].map((_, i) => (
              <FloatingParticle 
                key={i} 
                delay={i * 0.5} 
                color={i % 2 === 0 ? '#F97316' : '#EAB308'} 
              />
            ))}
          </div>

          <CardContent className="relative p-6 space-y-6">
            {/* Header: Prize Pool */}
            <div className="text-center relative">
              <PrizeGlow />
              <motion.div
                className="relative z-10"
                animate={{ y: [0, -5, 0] }}
                transition={{ duration: 2, repeat: Infinity }}
              >
                <Trophy className="w-16 h-16 mx-auto mb-3 text-yellow-500" />
              </motion.div>
              <Badge className="mb-2 bg-yellow-500/20 text-yellow-500">
                <Palette className="w-3 h-3 mr-1" />
                PRIZE POOL
              </Badge>
              <h2 className="text-4xl font-bold bg-gradient-to-r from-yellow-400 to-amber-500 bg-clip-text text-transparent">
                {raffle.g_token_prize && raffle.custom_prize
                  ? `${raffle.g_token_prize} G + ${raffle.custom_prize}`
                  : raffle.g_token_prize 
                    ? `${raffle.g_token_prize} G Tokens`
                    : raffle.custom_prize || raffle.prize_description}
              </h2>
            </div>

            {/* Countdown Timer */}
            <div className="text-center">
              <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground mb-2">
                <Clock className="w-4 h-4" />
                <span>Time Remaining</span>
              </div>
              {countdown && (
                <CountdownDisplay 
                  hours={countdown.hours}
                  minutes={countdown.minutes}
                  seconds={countdown.seconds}
                  isEnded={countdown.ended}
                />
              )}
            </div>

            {/* Stats Row */}
            <div className="grid grid-cols-3 gap-4">
              <motion.div 
                className="text-center p-4 rounded-xl bg-muted/50 border border-border"
                whileHover={{ scale: 1.02 }}
              >
                <Coins className="w-6 h-6 mx-auto mb-2 text-lumio-primary" />
                <p className="text-2xl font-bold">{ticketCost}</p>
                <p className="text-xs text-muted-foreground">LP / Ticket</p>
              </motion.div>
              
              <motion.div 
                className="text-center p-4 rounded-xl bg-muted/50 border border-border"
                whileHover={{ scale: 1.02 }}
              >
                <TrendingUp className="w-6 h-6 mx-auto mb-2 text-green-500" />
                <p className="text-2xl font-bold">{summary?.stats.total_lp_spent?.toLocaleString() || 0}</p>
                <p className="text-xs text-muted-foreground">Total LP Spent</p>
              </motion.div>
              
              <Dialog open={showParticipants} onOpenChange={setShowParticipants}>
                <DialogTrigger asChild>
                  <motion.div 
                    className="text-center p-4 rounded-xl bg-muted/50 border border-border cursor-pointer"
                    whileHover={{ scale: 1.02 }}
                  >
                    <Users className="w-6 h-6 mx-auto mb-2 text-blue-500" />
                    <p className="text-2xl font-bold">{summary?.stats.unique_participants || 0}</p>
                    <p className="text-xs text-muted-foreground">Participants</p>
                  </motion.div>
                </DialogTrigger>
                <DialogContent className="max-w-md">
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                      <Users className="w-5 h-5" />
                      Participants ({participantsData?.unique_participants || 0})
                    </DialogTitle>
                  </DialogHeader>
                  <ScrollArea className="h-[400px] pr-4">
                    <div className="space-y-2">
                      {participantsData?.participants?.map((p, i) => (
                        <ParticipantRow
                          key={p.wallet}
                          wallet={p.wallet}
                          tickets={p.tickets}
                          rank={i + 1}
                          isUser={p.wallet.toLowerCase() === walletAddress?.toLowerCase()}
                        />
                      ))}
                      {(!participantsData?.participants || participantsData.participants.length === 0) && (
                        <p className="text-center text-muted-foreground py-8">
                          No participants yet. Be the first!
                        </p>
                      )}
                    </div>
                  </ScrollArea>
                </DialogContent>
              </Dialog>
            </div>

            {/* User's Tickets */}
            {walletAddress && userTickets && userTickets.ticket_count > 0 && (
              <motion.div 
                className="flex items-center justify-center gap-2 p-3 rounded-xl bg-lumio-primary/10 border border-lumio-primary/30"
                initial={{ scale: 0.9 }}
                animate={{ scale: 1 }}
              >
                <Ticket className="w-5 h-5 text-lumio-primary" />
                <span className="font-semibold">Your Tickets:</span>
                <Badge className="bg-lumio-primary text-white text-lg px-3">
                  {userTickets.ticket_count}
                </Badge>
              </motion.div>
            )}

            {/* Buy Tickets Section */}
            {isActive && (
              <div className="space-y-4">
                {/* LP Balance */}
                {walletAddress && (
                  <div className="flex items-center justify-center gap-2 text-sm">
                    <Palette className="w-4 h-4 text-lumio-primary" />
                    <span className="text-muted-foreground">Your Balance:</span>
                    <span className="font-bold text-lumio-primary">
                      {lpBalance?.balance?.toLocaleString() || 0} LP
                    </span>
                  </div>
                )}

                {/* Ticket Selector */}
                <div className="flex items-center justify-center gap-4">
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setTicketCount(Math.max(1, ticketCount - 1))}
                    disabled={ticketCount <= 1}
                  >
                    <Minus className="w-4 h-4" />
                  </Button>
                  
                  <div className="flex items-center gap-2 px-6 py-3 rounded-xl bg-muted border border-border min-w-[120px] justify-center">
                    <Ticket className="w-5 h-5 text-lumio-primary" />
                    <span className="text-2xl font-bold">{ticketCount}</span>
                  </div>
                  
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setTicketCount(Math.min(raffle.max_tickets_per_user, ticketCount + 1))}
                    disabled={ticketCount >= raffle.max_tickets_per_user}
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>

                {/* Quick select buttons */}
                <div className="flex justify-center gap-2">
                  {[1, 5, 10, 25].map((num) => (
                    <Button
                      key={num}
                      variant={ticketCount === num ? "default" : "outline"}
                      size="sm"
                      onClick={() => setTicketCount(Math.min(num, raffle.max_tickets_per_user))}
                      disabled={num > raffle.max_tickets_per_user}
                      className="min-w-[50px]"
                    >
                      {num}
                    </Button>
                  ))}
                </div>

                {/* Buy Button */}
                <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                  <Button
                    className={cn(
                      "w-full py-6 text-lg font-bold relative overflow-hidden",
                      canAfford 
                        ? "bg-gradient-to-r from-lumio-primary to-amber-500 hover:opacity-90" 
                        : "bg-muted text-muted-foreground"
                    )}
                    onClick={handleBuyTickets}
                    disabled={!walletAddress || !canAfford || buyTickets.isPending}
                  >
                    {buyTickets.isPending ? (
                      <>
                        <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                        Buying...
                      </>
                    ) : !walletAddress ? (
                      'Connect Wallet to Enter'
                    ) : !canAfford ? (
                      `Insufficient LP (Need ${totalCost} LP)`
                    ) : (
                      <>
                        <Zap className="w-5 h-5 mr-2" />
                        Buy {ticketCount} Ticket{ticketCount > 1 ? 's' : ''} for {totalCost} LP
                      </>
                    )}
                  </Button>
                </motion.div>

                <p className="text-xs text-center text-muted-foreground">
                  Max {raffle.max_tickets_per_user} tickets per user • Winner receives prize within 2-7 hours
                </p>
              </div>
            )}

            {/* Winner Display (if raffle ended or completed) */}
            {(raffle.status === 'completed' || raffle.status === 'ended') && raffle.winner_wallet && (
              <motion.div
                className="text-center p-6 rounded-xl bg-gradient-to-r from-yellow-500/10 to-amber-500/5 border-2 border-yellow-500/30"
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
              >
                <Crown className="w-14 h-14 mx-auto mb-3 text-yellow-500" />
                <p className="text-sm text-muted-foreground mb-1">Winner</p>
                <button
                  className="text-xl font-mono font-bold text-yellow-500 hover:text-yellow-400 transition-colors inline-flex items-center gap-2 mx-auto"
                  onClick={() => {
                    navigator.clipboard.writeText(raffle.winner_wallet!);
                    toast({ title: 'Winner address copied!' });
                  }}
                  title="Click to copy full address"
                >
                  {formatWalletShort(raffle.winner_wallet)}
                  <Copy className="w-4 h-4 opacity-60" />
                </button>
                <p className="text-sm text-muted-foreground mt-2">
                  Won with {raffle.winner_ticket_count} ticket{raffle.winner_ticket_count !== 1 ? 's' : ''}
                </p>
                {raffle.claim_status && (
                  <Badge className="mt-2" variant="outline">
                    Prize: {raffle.claim_status === 'sent' ? 'Sent!' : raffle.claim_status === 'processing' ? 'Processing...' : 'Pending'}
                  </Badge>
                )}
                {/* Provably Fair Verification Proof */}
                {raffle.random_seed && (
                  <div className="mt-4 p-3 rounded-lg bg-background/50 border border-border text-left space-y-1">
                    <p className="text-xs font-medium flex items-center gap-1 text-blue-400">
                      <ShieldCheck className="w-3 h-3" />
                      Provably Fair Verification
                    </p>
                    <div className="text-xs text-muted-foreground space-y-0.5">
                      <p>Gravity Block #{raffle.random_block_number?.toLocaleString()}</p>
                      <button
                        className="font-mono hover:text-foreground transition-colors inline-flex items-center gap-1"
                        onClick={() => {
                          navigator.clipboard.writeText(raffle.random_seed!);
                          toast({ title: 'Block hash copied!' });
                        }}
                        title="Click to copy block hash"
                      >
                        Seed: {raffle.random_seed.slice(0, 18)}...
                        <Copy className="w-3 h-3 opacity-40" />
                      </button>
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* Previous Winners */}
      {recentWinners && recentWinners.length > 0 && (
        <div>
          <h3 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
            <Award className="w-4 h-4" />
            Previous Winners
          </h3>
          <div className="space-y-2">
            {recentWinners.map((winner) => (
              <WinnerCard key={winner.id} winner={winner} />
            ))}
          </div>
        </div>
      )}

      {/* Contact Admin */}
      <motion.div
        className="flex justify-center"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
      >
        <Button 
          variant="outline" 
          onClick={openSupportChat}
          className="gap-2"
        >
          <MessageCircle className="w-4 h-4" />
          Contact Admin
          <ChevronRight className="w-4 h-4" />
        </Button>
      </motion.div>
    </div>
  );
}

export default RaffleSectionV2;
