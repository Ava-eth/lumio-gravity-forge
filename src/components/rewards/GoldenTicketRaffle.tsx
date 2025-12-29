import { useState, useEffect } from 'react';
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Ticket, 
  Trophy, 
  Clock, 
  Users, 
  Zap, 
  Gift,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useWallet } from '@/hooks/useWallet';
import { useLPBalance, useLPPurchaseFlow } from '@/hooks/useLPPurchase';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { format, differenceInDays, differenceInHours, differenceInMinutes } from 'date-fns';
import { useToast } from '@/hooks/use-toast';
import { Link } from 'react-router-dom';

// Use database schema - raffles table
interface RaffleConfig {
  id: string;
  title: string;
  description: string | null;
  prize_description: string;
  prize_image_url: string | null;
  start_date: string;
  end_date: string;
  status: string;
  is_featured: boolean;
  total_entries: number;
  unique_participants: number;
  ticket_collection_address: string;
  ticket_collection_name: string | null;
  // Map old fields for compatibility
  name?: string;
  lp_cost?: number;
  max_entries_per_user?: number;
  is_active?: boolean;
  winners_count?: number;
  prize_image?: string;
}

// Use database schema - raffle_entries table
interface UserRaffleEntry {
  id: string;
  raffle_id: string;
  user_wallet: string;
  ticket_count: number;
  created_at: string;
  updated_at: string;
  // Map old fields for compatibility
  entries?: number;
  entered_at?: string;
}

export function GoldenTicketRaffle() {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedRaffle, setSelectedRaffle] = useState<RaffleConfig | null>(null);
  const [entryQuantity, setEntryQuantity] = useState(1);
  const { user, address, isConnected } = useWallet();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: lpBalance } = useLPBalance(address);
  const { 
    status: lpPurchaseStatus, 
    startPurchase, 
    confirmPurchase, 
    cancelPurchase, 
    reset: resetLPPurchase,
    isLoading: isLPLoading 
  } = useLPPurchaseFlow();

  const userLPBalance = lpBalance?.balance ?? 0;

  // Fetch active raffles
  const { data: raffles, isLoading: isLoadingRaffles } = useQuery({
    queryKey: ['golden-ticket-raffles'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('raffles')
        .select('*')
        .eq('is_featured', true)
        .in('status', ['active', 'upcoming'])
        .gte('end_date', new Date().toISOString())
        .order('end_date', { ascending: true });
      
      if (error) throw error;
      // Map db fields to component interface
      return (data || []).map(r => ({
        ...r,
        name: r.title,
        lp_cost: r.ticket_mint_price || 100,
        max_entries_per_user: 10,
        is_active: r.status === 'active',
        winners_count: 1,
        prize_image: r.prize_image_url,
      })) as RaffleConfig[];
    },
    refetchInterval: 60000,
  });

  // Fetch user's entries for selected raffle
  const { data: userEntry, refetch: refetchUserEntry } = useQuery({
    queryKey: ['user-raffle-entry', selectedRaffle?.id, address],
    queryFn: async () => {
      if (!selectedRaffle || !address) return null;
      
      const { data, error } = await supabase
        .from('raffle_entries')
        .select('*')
        .eq('raffle_id', selectedRaffle.id)
        .eq('user_wallet', address.toLowerCase())
        .maybeSingle();
      
      if (error) throw error;
      if (!data) return null;
      // Map db fields to component interface
      return {
        ...data,
        entries: data.ticket_count,
        entered_at: data.created_at,
      } as UserRaffleEntry;
    },
    enabled: !!selectedRaffle && !!address,
  });

  // Enter raffle mutation
  const enterRaffleMutation = useMutation({
    mutationFn: async ({ raffleId, entries }: { raffleId: string; entries: number }) => {
      if (!address) throw new Error('Wallet not connected');
      
      // Check if user already has entries
      const existingEntries = userEntry?.entries || 0;
      const newTotalEntries = existingEntries + entries;
      
      if (selectedRaffle && newTotalEntries > selectedRaffle.max_entries_per_user) {
        throw new Error(`Maximum ${selectedRaffle.max_entries_per_user} entries allowed`);
      }

      if (userEntry) {
        // Update existing entry
        const { error } = await supabase
          .from('raffle_entries')
          .update({ ticket_count: newTotalEntries })
          .eq('id', userEntry.id);
        
        if (error) throw error;
      } else {
        // Create new entry
        const { error } = await supabase
          .from('raffle_entries')
          .insert({
            raffle_id: raffleId,
            user_wallet: address.toLowerCase(),
            ticket_count: entries,
          });
        
        if (error) throw error;
      }

      // Update total entries in raffle using raw SQL increment
      const { error: updateError } = await supabase.rpc('increment_raffle_entries', {
        raffle_id: raffleId,
        entry_count: entries,
      });

      if (updateError) {
        console.error('Failed to update total entries:', updateError);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['active-raffles'] });
      refetchUserEntry();
      toast({
        title: "Entry Confirmed!",
        description: `You've entered the raffle with ${entryQuantity} ticket${entryQuantity > 1 ? 's' : ''}!`,
      });
      setEntryQuantity(1);
    },
    onError: (error: Error) => {
      toast({
        title: "Entry Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Handle entering raffle with LP
  const handleEnterRaffle = async () => {
    if (!selectedRaffle || !address || !user?.discord_id) return;

    const totalCost = selectedRaffle.lp_cost * entryQuantity;
    
    if (userLPBalance < totalCost) {
      toast({
        title: "Insufficient LP",
        description: `You need ${totalCost} LP but only have ${userLPBalance} LP.`,
        variant: "destructive",
      });
      return;
    }

    try {
      // Initiate LP purchase (no deduction yet)
      toast({
        title: "Processing...",
        description: "Initiating LP purchase...",
      });

      await startPurchase(
        `raffle:${selectedRaffle.id}`,
        address,
        totalCost,
        `Raffle Entry: ${selectedRaffle.name}`
      );

      // Then enter the raffle
      await enterRaffleMutation.mutateAsync({
        raffleId: selectedRaffle.id,
        entries: entryQuantity,
      });

      // Confirm LP purchase (this deducts LP)
      await confirmPurchase(`raffle-entry-${Date.now()}`);
      resetLPPurchase();

    } catch (error: any) {
      console.error('Raffle entry failed:', error);
      // Try to cancel LP purchase if entry failed
      if (lpPurchaseStatus.transactionId) {
        try {
          await cancelPurchase('Raffle entry failed');
        } catch (cancelErr) {
          console.error('Failed to cancel LP purchase:', cancelErr);
        }
      }
      resetLPPurchase();
    }
  };

  // Show floating ticket button if there are active raffles
  const hasActiveRaffles = raffles && raffles.length > 0;
  const currentRaffle = raffles?.[0];

  // Calculate time remaining
  const getTimeRemaining = (endDate: string) => {
    const end = new Date(endDate);
    const now = new Date();
    const days = differenceInDays(end, now);
    const hours = differenceInHours(end, now) % 24;
    const minutes = differenceInMinutes(end, now) % 60;
    
    if (days > 0) return `${days}d ${hours}h`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  };

  if (!hasActiveRaffles) return null;

  return (
    <>
      {/* Floating Golden Ticket Button */}
      <button
        onClick={() => {
          setSelectedRaffle(currentRaffle || null);
          setIsOpen(true);
        }}
        className={cn(
          "fixed bottom-6 right-6 z-50",
          "w-16 h-16 rounded-full",
          "bg-gradient-to-br from-yellow-400 via-amber-500 to-orange-500",
          "shadow-lg shadow-amber-500/30",
          "flex items-center justify-center",
          "animate-pulse hover:animate-none",
          "transition-transform hover:scale-110",
          "group"
        )}
      >
        <Ticket className="w-8 h-8 text-white" />
        <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full text-[10px] font-bold text-white flex items-center justify-center">
          {raffles?.length}
        </span>
        
        {/* Tooltip */}
        <div className="absolute bottom-full right-0 mb-2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
          <div className="bg-background border rounded-lg px-3 py-2 shadow-lg whitespace-nowrap">
            <p className="text-sm font-medium">🎟️ Golden Ticket Raffle</p>
            <p className="text-xs text-muted-foreground">
              {getTimeRemaining(currentRaffle?.end_date || '')} remaining
            </p>
          </div>
        </div>
      </button>

      {/* Raffle Dialog */}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl">
              <Ticket className="w-6 h-6 text-amber-500" />
              Lumio Golden Ticket Raffle
            </DialogTitle>
            <DialogDescription>
              Use your LP to enter for a chance to win exclusive prizes!
            </DialogDescription>
          </DialogHeader>

          {isLoadingRaffles ? (
            <div className="flex items-center justify-center p-8">
              <Loader2 className="w-8 h-8 animate-spin text-amber-500" />
            </div>
          ) : selectedRaffle ? (
            <div className="space-y-4">
              {/* Prize Display */}
              <Card className="bg-gradient-to-br from-amber-500/10 to-orange-500/10 border-amber-500/30">
                <CardContent className="p-4">
                  <div className="flex items-start gap-4">
                    {selectedRaffle.prize_image ? (
                      <img 
                        src={selectedRaffle.prize_image} 
                        alt="Prize" 
                        className="w-20 h-20 rounded-lg object-cover"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-lg bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center">
                        <Trophy className="w-10 h-10 text-white" />
                      </div>
                    )}
                    <div className="flex-1">
                      <h3 className="font-bold text-lg">{selectedRaffle.name}</h3>
                      <p className="text-sm text-muted-foreground mb-2">
                        {selectedRaffle.prize_description}
                      </p>
                      <div className="flex items-center gap-4 text-xs">
                        <span className="flex items-center gap-1 text-amber-500">
                          <Trophy className="w-3 h-3" />
                          {selectedRaffle.winners_count} winner{selectedRaffle.winners_count > 1 ? 's' : ''}
                        </span>
                        <span className="flex items-center gap-1 text-muted-foreground">
                          <Users className="w-3 h-3" />
                          {selectedRaffle.total_entries} entries
                        </span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Time Remaining */}
              <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Clock className="w-4 h-4" />
                  <span className="text-sm">Time Remaining</span>
                </div>
                <Badge variant="secondary" className="font-mono">
                  {getTimeRemaining(selectedRaffle.end_date)}
                </Badge>
              </div>

              {/* User's Current Entries */}
              {userEntry && (
                <div className="flex items-center justify-between p-3 bg-lumio-primary/10 rounded-lg border border-lumio-primary/30">
                  <div className="flex items-center gap-2">
                    <Ticket className="w-4 h-4 text-lumio-primary" />
                    <span className="text-sm">Your Entries</span>
                  </div>
                  <Badge className="bg-lumio-primary text-white">
                    {userEntry.entries} / {selectedRaffle.max_entries_per_user}
                  </Badge>
                </div>
              )}

              {/* Entry Form */}
              {isConnected ? (
                user?.discord_id ? (
                  <div className="space-y-4">
                    {/* LP Balance */}
                    <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                      <div className="flex items-center gap-2">
                        <Zap className="w-4 h-4 text-lumio-primary" />
                        <span className="text-sm">Your LP Balance</span>
                      </div>
                      <span className={cn(
                        "font-bold",
                        userLPBalance >= selectedRaffle.lp_cost * entryQuantity 
                          ? "text-lumio-primary" 
                          : "text-destructive"
                      )}>
                        {userLPBalance.toLocaleString()} LP
                      </span>
                    </div>

                    {/* Entry Quantity */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-sm font-medium">Number of Entries</label>
                        <span className="text-sm text-muted-foreground">
                          {selectedRaffle.lp_cost} LP each
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setEntryQuantity(Math.max(1, entryQuantity - 1))}
                          disabled={entryQuantity <= 1}
                        >
                          -
                        </Button>
                        <input
                          type="number"
                          min="1"
                          max={selectedRaffle.max_entries_per_user - (userEntry?.entries || 0)}
                          value={entryQuantity}
                          onChange={(e) => setEntryQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                          className="w-20 h-9 text-center bg-muted rounded-md border-0"
                        />
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setEntryQuantity(entryQuantity + 1)}
                          disabled={entryQuantity >= selectedRaffle.max_entries_per_user - (userEntry?.entries || 0)}
                        >
                          +
                        </Button>
                      </div>
                    </div>

                    {/* Total Cost */}
                    <div className="flex items-center justify-between p-3 bg-amber-500/10 rounded-lg border border-amber-500/30">
                      <span className="font-medium">Total Cost</span>
                      <span className="font-bold text-lg bg-gradient-to-r from-amber-500 to-orange-500 bg-clip-text text-transparent">
                        {(selectedRaffle.lp_cost * entryQuantity).toLocaleString()} LP
                      </span>
                    </div>

                    {/* Enter Button */}
                    <Button
                      onClick={handleEnterRaffle}
                      disabled={
                        isLPLoading || 
                        enterRaffleMutation.isPending ||
                        userLPBalance < selectedRaffle.lp_cost * entryQuantity ||
                        (userEntry && userEntry.entries >= selectedRaffle.max_entries_per_user)
                      }
                      className="w-full h-12 bg-gradient-to-r from-amber-500 to-orange-500 hover:opacity-90 text-white font-bold"
                    >
                      {isLPLoading || enterRaffleMutation.isPending ? (
                        <span className="flex items-center gap-2">
                          <Loader2 className="w-5 h-5 animate-spin" />
                          Processing...
                        </span>
                      ) : userEntry && userEntry.entries >= selectedRaffle.max_entries_per_user ? (
                        "Max Entries Reached"
                      ) : (
                        <span className="flex items-center gap-2">
                          <Ticket className="w-5 h-5" />
                          Enter Raffle
                        </span>
                      )}
                    </Button>
                  </div>
                ) : (
                  <Alert>
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>
                      <Link to={`/profile/${address}`} className="underline font-medium text-lumio-primary">
                        Link your Discord
                      </Link>
                      {" "}to participate in raffles.
                    </AlertDescription>
                  </Alert>
                )
              ) : (
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    Connect your wallet to enter the raffle.
                  </AlertDescription>
                </Alert>
              )}

              {/* Multiple Raffles Selector */}
              {raffles && raffles.length > 1 && (
                <div className="space-y-2 pt-4 border-t">
                  <p className="text-sm font-medium text-muted-foreground">Other Active Raffles</p>
                  <div className="flex gap-2 overflow-x-auto pb-2">
                    {raffles.filter(r => r.id !== selectedRaffle.id).map((raffle) => (
                      <button
                        key={raffle.id}
                        onClick={() => setSelectedRaffle(raffle)}
                        className="flex-shrink-0 p-2 rounded-lg bg-muted hover:bg-muted/80 transition-colors"
                      >
                        <p className="text-sm font-medium">{raffle.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {getTimeRemaining(raffle.end_date)} left
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center p-8">
              <Sparkles className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground">No active raffles at the moment</p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

export default GoldenTicketRaffle;
