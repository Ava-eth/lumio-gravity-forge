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
      className="absolute w-2 h-2 rounded-full opacity-60 pointer-events-none"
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
      className="absolute inset-0 rounded-full blur-[60px]"
      style={{
        background: 'radial-gradient(circle at center, rgba(234,179,8,0.15), transparent 70%)'
      }}
      animate={{
        opacity: [0.3, 0.6, 0.3],
        scale: [0.95, 1.1, 0.95],
      }}
      transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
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
        <Badge className="bg-red-500/10 text-red-500 border border-red-500/20 text-lg px-4 py-2">
          Raffle Ended - Picking Winner...
        </Badge>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center gap-2">
      <TimeUnit value={hours} label="HRS" />
      <span className="text-2xl font-bold text-white/20 animate-pulse pb-6">:</span>
      <TimeUnit value={minutes} label="MIN" />
      <span className="text-2xl font-bold text-white/20 animate-pulse pb-6">:</span>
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
      <div className="bg-[#121212] rounded-xl px-4 py-3 min-w-[70px] border border-white/10 shadow-lg relative overflow-hidden group">
         <div className="absolute inset-0 bg-gradient-to-b from-white/5 to-transparent opacity-50" />
         <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-lumio-primary/50" />
        <span className="text-3xl font-mono font-bold text-white relative z-10 block text-center">
          {value.toString().padStart(2, '0')}
        </span>
      </div>
      <span className="text-[10px] font-bold tracking-widest text-muted-foreground mt-2">{label}</span>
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
        "flex items-center justify-between p-3 rounded-xl border transition-all mb-2",
        isUser 
          ? "bg-lumio-primary/10 border-lumio-primary/30" 
          : "bg-white/5 border-white/5 hover:bg-white/10"
      )}
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: rank * 0.05 }}
    >
      <div className="flex items-center gap-3">
        {rank <= 3 ? (
          <div className={cn(
            "w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shadow-lg",
            rank === 1 && "bg-gradient-to-br from-yellow-300 to-yellow-600 text-black border border-yellow-200",
            rank === 2 && "bg-gradient-to-br from-gray-300 to-gray-500 text-black border border-gray-200",
            rank === 3 && "bg-gradient-to-br from-amber-600 to-amber-800 text-white border border-amber-500"
          )}>
            {rank}
          </div>
        ) : (
          <div className="w-7 h-7 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-xs text-muted-foreground font-mono">
            {rank}
          </div>
        )}
        <span className={cn("font-mono text-sm", isUser ? "text-lumio-primary font-bold" : "text-white/80")}>
          {formatWalletShort(wallet)}
          {isUser && <span className="ml-2 text-xs opacity-70 font-normal">(You)</span>}
        </span>
      </div>
      <Badge variant="secondary" className="bg-black/40 border border-white/10 text-white font-mono">
        <Ticket className="w-3 h-3 mr-1.5 text-lumio-primary" />
        {tickets}
      </Badge>
    </motion.div>
  );
}

// Previous winner card
function WinnerCard({ winner }: { winner: any }) {
  return (
    <motion.div
      className="flex items-center gap-4 p-4 rounded-2xl bg-gradient-to-r from-[#121212] to-white/5 border border-white/10 hover:border-yellow-500/30 transition-all group"
      whileHover={{ scale: 1.01, x: 2 }}
    >
      <div className="w-12 h-12 rounded-full bg-yellow-500/10 flex items-center justify-center border border-yellow-500/20 group-hover:border-yellow-500/50 transition-colors">
        <Crown className="w-6 h-6 text-yellow-500" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-mono text-sm font-bold text-white truncate">{formatWalletShort(winner.winner_wallet)}</p>
        <p className="text-xs text-muted-foreground mt-0.5">
          Won {winner.raffles?.g_token_prize || 0} G • {winner.ticket_count} tickets
        </p>
      </div>
      <div className="flex flex-col items-end">
          <Badge variant="outline" className="text-yellow-500 border-yellow-500/30 bg-yellow-500/5 text-[10px] uppercase tracking-wider mb-1">
            Winner
          </Badge>
          <span className="text-xs text-muted-foreground">{new Date(winner.created_at).toLocaleDateString()}</span>
      </div>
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
      <div className="flex justify-center p-20">
        <Loader2 className="w-10 h-10 animate-spin text-lumio-primary drop-shadow-[0_0_15px_rgba(249,115,22,0.5)]" />
      </div>
    );
  }

  if (!raffle) {
    return (
      <div className="space-y-6">
         <div className="p-12 text-center rounded-3xl border border-white/5 bg-[#121212]/50 backdrop-blur-md relative overflow-hidden">
            <Trophy className="w-20 h-20 mx-auto mb-6 text-white/10" />
            <h3 className="text-xl font-bold mb-2 text-white">No Active Raffle</h3>
            <p className="text-muted-foreground mb-8">Check back soon for the next raffle!</p>
         </div>

        {recentWinners && recentWinners.length > 0 && (
          <div className="mt-8">
            <h4 className="text-sm font-bold text-muted-foreground mb-4 uppercase tracking-wider pl-1">Recent Winners</h4>
            <div className="grid gap-3">
              {recentWinners.map((winner) => (
                <WinnerCard key={winner.id} winner={winner} />
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-8">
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
        <div className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-[#121212]/80 backdrop-blur-md">
          {/* Background Effects */}
          <div className="absolute inset-0 bg-gradient-to-b from-lumio-primary/5 to-transparent opacity-50 pointer-events-none" />
          
          {/* Floating particles */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            {[...Array(12)].map((_, i) => (
              <FloatingParticle 
                key={i} 
                delay={i * 0.5} 
                color={i % 2 === 0 ? '#F97316' : '#EAB308'} 
              />
            ))}
          </div>

          <div className="relative p-8 md:p-10 space-y-10">
            {/* Header: Prize Pool */}
            <div className="text-center relative">
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-sm aspect-square pointer-events-none">
                 <PrizeGlow />
              </div>

              <motion.div
                className="relative z-10 mb-6"
                animate={{ 
                    y: [0, -10, 0],
                    rotate: [0, -2, 2, 0]
                }}
                transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
              >
                 <div className="relative inline-block">
                    <div className="absolute inset-0 bg-yellow-500 blur-2xl opacity-20" />
                    <Trophy className="w-24 h-24 text-yellow-400 drop-shadow-[0_0_15px_rgba(250,204,21,0.5)]" />
                 </div>
              </motion.div>
              
              <div className="space-y-4 relative z-10">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 text-xs font-bold tracking-widest uppercase">
                    <Palette className="w-3 h-3" />
                    Current Prize Pool
                  </span>
                  
                  <h2 className="text-5xl md:text-6xl font-black text-transparent bg-clip-text bg-gradient-to-b from-white via-white to-white/50 tracking-tight drop-shadow-sm">
                    {raffle.g_token_prize ? `${raffle.g_token_prize} G` : raffle.custom_prize || raffle.prize_description}
                  </h2>
                  
                  {raffle.custom_prize && raffle.g_token_prize && (
                    <p className="text-white/60 text-lg">{raffle.custom_prize}</p>
                  )}
              </div>
            </div>

            {/* Countdown Timer */}
            <div className="text-center relative z-10 bg-black/20 rounded-2xl p-6 border border-white/5 backdrop-blur-sm max-w-lg mx-auto">
              <div className="flex items-center justify-center gap-2 text-xs font-bold text-muted-foreground mb-4 uppercase tracking-widest">
                <Clock className="w-3.5 h-3.5" />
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
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <motion.div 
                className="text-center p-5 rounded-2xl bg-white/5 border border-white/5 hover:bg-white/10 transition-colors"
                whileHover={{ y: -2 }}
              >
                <div className="w-10 h-10 rounded-full bg-lumio-primary/10 flex items-center justify-center mx-auto mb-3">
                     <Coins className="w-5 h-5 text-lumio-primary" />
                </div>
                <p className="text-2xl font-bold text-white">{ticketCost}</p>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mt-1">LP per Ticket</p>
              </motion.div>
              
              <motion.div 
                className="text-center p-5 rounded-2xl bg-white/5 border border-white/5 hover:bg-white/10 transition-colors"
                whileHover={{ y: -2 }}
              >
                 <div className="w-10 h-10 rounded-full bg-green-500/10 flex items-center justify-center mx-auto mb-3">
                    <TrendingUp className="w-5 h-5 text-green-500" />
                </div>
                <p className="text-2xl font-bold text-white">{summary?.stats.total_lp_spent?.toLocaleString() || 0}</p>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mt-1">Total Pool LP</p>
              </motion.div>
              
              <Dialog open={showParticipants} onOpenChange={setShowParticipants}>
                <DialogTrigger asChild>
                  <motion.div 
                    className="text-center p-5 rounded-2xl bg-white/5 border border-white/5 hover:bg-white/10 transition-colors cursor-pointer group"
                    whileHover={{ y: -2 }}
                  >
                     <div className="w-10 h-10 rounded-full bg-blue-500/10 flex items-center justify-center mx-auto mb-3 group-hover:scale-110 transition-transform">
                        <Users className="w-5 h-5 text-blue-500" />
                    </div>
                    <p className="text-2xl font-bold text-white">{summary?.stats.unique_participants || 0}</p>
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mt-1">Participants</p>
                  </motion.div>
                </DialogTrigger>
                <DialogContent className="max-w-md bg-[#121212] border-white/10">
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-white">
                      <Users className="w-5 h-5 text-lumio-primary" />
                      Participants ({participantsData?.unique_participants || 0})
                    </DialogTitle>
                  </DialogHeader>
                  <ScrollArea className="h-[400px] pr-4">
                    <div className="space-y-2 mt-4">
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
                        <p className="text-center text-muted-foreground py-12">
                          No participants yet. Be the first!
                        </p>
                      )}
                    </div>
                  </ScrollArea>
                </DialogContent>
              </Dialog>
            </div>

            {/* Separator */}
            <div className="h-px w-full bg-gradient-to-r from-transparent via-white/10 to-transparent" />

            {/* User's Tickets */}
            {walletAddress && userTickets && userTickets.ticket_count > 0 && (
               <div className="flex justify-center">
                    <motion.div 
                        className="flex items-center gap-4 px-6 py-3 rounded-full bg-lumio-primary/10 border border-lumio-primary/30 shadow-[0_0_15px_-5px_rgba(249,115,22,0.3)]"
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                    >
                        <div className="flex items-center gap-2">
                            <Ticket className="w-5 h-5 text-lumio-primary fill-lumio-primary/20" />
                            <span className="font-bold text-white">Your Tickets</span>
                        </div>
                        <div className="w-px h-6 bg-lumio-primary/30" />
                        <span className="text-2xl font-black text-lumio-primary">
                        {userTickets.ticket_count}
                        </span>
                    </motion.div>
              </div>
            )}

            {/* Buy Tickets Section */}
            {isActive && (
              <div className="space-y-8 max-w-xl mx-auto">
                {/* LP Balance */}
                {walletAddress && (
                  <div className="flex items-center justify-center gap-2 text-sm bg-black/20 w-fit mx-auto px-4 py-1.5 rounded-full border border-white/5">
                    <Palette className="w-3.5 h-3.5 text-lumio-primary" />
                    <span className="text-muted-foreground font-medium">Balance:</span>
                    <span className="font-bold text-white">
                      {lpBalance?.balance?.toLocaleString() || 0} <span className="text-lumio-primary text-xs">LP</span>
                    </span>
                  </div>
                )}

                {/* Ticket Selector */}
                <div className="flex items-center justify-center gap-6">
                  <Button
                    variant="outline"
                    className="h-12 w-12 rounded-full border-white/10 hover:bg-white/10 hover:border-white/20"
                    onClick={() => setTicketCount(Math.max(1, ticketCount - 1))}
                    disabled={ticketCount <= 1}
                  >
                    <Minus className="w-5 h-5" />
                  </Button>
                  
                  <div className="flex flex-col items-center justify-center min-w-[140px]">
                    <span className="text-5xl font-black text-white tracking-tighter">{ticketCount}</span>
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-widest mt-1">Tickets</span>
                  </div>
                  
                  <Button
                    variant="outline"
                    className="h-12 w-12 rounded-full border-white/10 hover:bg-white/10 hover:border-white/20"
                    onClick={() => setTicketCount(Math.min(raffle.max_tickets_per_user, ticketCount + 1))}
                    disabled={ticketCount >= raffle.max_tickets_per_user}
                  >
                    <Plus className="w-5 h-5" />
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
                      className={cn(
                          "min-w-[50px] rounded-lg text-xs font-bold",
                          ticketCount === num 
                            ? "bg-lumio-primary/20 text-lumio-primary border-lumio-primary/50 hover:bg-lumio-primary/30" 
                            : "bg-transparent border-white/10 text-muted-foreground hover:text-white"
                      )}
                    >
                      {num}
                    </Button>
                  ))}
                </div>

                {/* Buy Button */}
                <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                  <Button
                    className={cn(
                      "w-full py-7 text-lg font-bold relative overflow-hidden rounded-xl transition-all duration-300",
                      canAfford 
                        ? "bg-white text-black hover:bg-white/90 shadow-[0_0_30px_-5px_rgba(255,255,255,0.3)]" 
                        : "bg-white/5 text-white/40 border border-white/5"
                    )}
                    onClick={handleBuyTickets}
                    disabled={!walletAddress || !canAfford || buyTickets.isPending}
                  >
                    {buyTickets.isPending ? (
                      <>
                        <Loader2 className="w-5 h-5 mr-3 animate-spin" />
                        Processing...
                      </>
                    ) : !walletAddress ? (
                      'Connect Wallet to Enter'
                    ) : !canAfford ? (
                      `Insufficient LP (${totalCost} LP needed)`
                    ) : (
                      <>
                        <Zap className={cn("w-5 h-5 mr-2", canAfford ? "text-lumio-primary fill-lumio-primary" : "")} />
                        Buy Ticket{ticketCount > 1 ? 's' : ''} • {totalCost.toLocaleString()} LP
                      </>
                    )}
                  </Button>
                </motion.div>

                <p className="text-xs text-center text-muted-foreground bg-white/5 py-2 rounded-lg border border-white/5 max-w-sm mx-auto">
                  Max {raffle.max_tickets_per_user} tickets/person • Winner selected automatically
                </p>
              </div>
            )}

            {/* Winner Display (if raffle ended) */}
            {raffle.status === 'completed' && raffle.winner_wallet && (
              <motion.div
                className="text-center p-8 rounded-2xl bg-[#121212] border border-yellow-500/30 relative overflow-hidden"
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
              >
                <div className="absolute inset-0 bg-yellow-500/5 pointer-events-none" />
                <div className="relative z-10">
                    <div className="w-16 h-16 rounded-full bg-yellow-500/20 flex items-center justify-center mx-auto mb-4 border border-yellow-500/30">
                        <Crown className="w-8 h-8 text-yellow-500" />
                    </div>
                    <p className="text-sm font-bold text-yellow-500/80 uppercase tracking-widest mb-1">Raffle Winner</p>
                    <p className="text-3xl font-mono font-bold text-white mb-2">
                    {formatWalletShort(raffle.winner_wallet)}
                    </p>
                    <p className="text-sm text-yellow-500/70">
                    Won with {raffle.winner_ticket_count} ticket{raffle.winner_ticket_count !== 1 ? 's' : ''}
                    </p>
                    {raffle.claim_status && (
                    <Badge className="mt-4 bg-yellow-500/20 text-yellow-500 border-yellow-500/20 pointer-events-none">
                        Prize: {raffle.claim_status === 'sent' ? 'Sent!' : raffle.claim_status === 'processing' ? 'Processing...' : 'Pending'}
                    </Badge>
                    )}
                </div>
              </motion.div>
            )}
          </div>
        </div>
      </motion.div>

      {/* Previous Winners */}
      {recentWinners && recentWinners.length > 0 && (
        <div className="pt-6 border-t border-white/5">
          <h3 className="text-sm font-bold text-muted-foreground mb-6 uppercase tracking-wider flex items-center gap-2 pl-1">
            <Award className="w-4 h-4" />
            Hall of Fame
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {recentWinners.map((winner) => (
              <WinnerCard key={winner.id} winner={winner} />
            ))}
          </div>
        </div>
      )}

      {/* Contact Admin */}
      <motion.div
        className="flex justify-center pt-8 pb-4"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
      >
        <Button 
          variant="ghost" 
          onClick={openSupportChat}
          className="gap-2 text-muted-foreground hover:text-white hover:bg-white/5 hover:border-white/10 border border-transparent rounded-full px-6"
        >
          <MessageCircle className="w-4 h-4" />
          Need Help? Contact Admin
        </Button>
      </motion.div>
    </div>
  );
}

export default RaffleSectionV2;
