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
import { Card, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Ticket, 
  Trophy, 
  Clock, 
  Users, 
  Loader2,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useWallet } from '@/hooks/useWallet';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { differenceInDays, differenceInHours, differenceInMinutes } from 'date-fns';
import { Link } from 'react-router-dom';

interface RaffleConfig {
  id: string;
  title: string;
  description: string | null;
  prize_description: string;
  prize_image_url?: string | null;
  start_date: string;
  end_date: string;
  total_entries: number;
  is_featured: boolean;
  status: string;
  ticket_collection_address: string;
  ticket_collection_name: string | null;
  mint_link: string | null;
}

export function GoldenTicketRaffle() {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedRaffle, setSelectedRaffle] = useState<RaffleConfig | null>(null);
  const { address, isConnected } = useWallet();

  // Fetch active raffles
  const { data: raffles, isLoading: isLoadingRaffles } = useQuery({
    queryKey: ['golden-ticket-raffles'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('raffles')
        .select('*')
        .eq('is_featured', true)
        .gte('end_date', new Date().toISOString())
        .order('end_date', { ascending: true });
      
      if (error) throw error;
      return (data || []) as RaffleConfig[];
    },
    refetchInterval: 60000, // Refresh every minute
  });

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

  // Show floating ticket button if there are active raffles
  const hasActiveRaffles = raffles && raffles.length > 0;
  const currentRaffle = raffles?.[0];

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
              Collect NFT tickets to enter the raffle!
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
                    {selectedRaffle.prize_image_url ? (
                      <img 
                        src={selectedRaffle.prize_image_url} 
                        alt="Prize" 
                        className="w-20 h-20 rounded-lg object-cover"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-lg bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center">
                        <Trophy className="w-10 h-10 text-white" />
                      </div>
                    )}
                    <div className="flex-1">
                      <h3 className="font-bold text-lg">{selectedRaffle.title}</h3>
                      <p className="text-sm text-muted-foreground mb-2">
                        {selectedRaffle.prize_description}
                      </p>
                      <div className="flex items-center gap-4 text-xs">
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

              {/* Ticket Collection Info */}
              {selectedRaffle.ticket_collection_name && (
                <Card className="bg-muted/30">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3 mb-2">
                      <Ticket className="w-5 h-5 text-lumio-primary" />
                      <h4 className="font-medium">How to Enter</h4>
                    </div>
                    <p className="text-sm text-muted-foreground mb-3">
                      Collect <strong>{selectedRaffle.ticket_collection_name}</strong> NFTs to enter this raffle.
                      Each NFT = 1 entry!
                    </p>
                    {selectedRaffle.mint_link && (
                      <Button 
                        className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:opacity-90"
                        asChild
                      >
                        <a href={selectedRaffle.mint_link} target="_blank" rel="noopener noreferrer">
                          <Ticket className="w-4 h-4 mr-2" />
                          Mint Tickets
                        </a>
                      </Button>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Entry Info */}
              {isConnected ? (
                <Alert>
                  <Ticket className="h-4 w-4" />
                  <AlertDescription>
                    Visit the <Link to="/rewards?section=raffle" className="underline font-medium text-lumio-primary">Raffle Section</Link>{" "}
                    to sync your tickets and view your entries.
                  </AlertDescription>
                </Alert>
              ) : (
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    Connect your wallet to participate in raffles.
                  </AlertDescription>
                </Alert>
              )}

              {/* Other Active Raffles */}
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
                        <p className="text-sm font-medium">{raffle.title}</p>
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
