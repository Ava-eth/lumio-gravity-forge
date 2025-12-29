import { useState, useEffect } from 'react';
import { Trophy, Clock, Ticket, Users, ExternalLink, Sparkles, Crown, RefreshCw, Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import {
  useFeaturedRaffle,
  useUserRaffleEntry,
  useRaffleStats,
  useRaffleWinners,
  useSyncRaffleTickets,
  useRaffleCountdown,
} from '@/hooks/useRaffle';

interface RaffleSectionProps {
  walletAddress: string | null;
}

export function RaffleSection({ walletAddress }: RaffleSectionProps) {
  const { toast } = useToast();
  const { data: raffle, isLoading: raffleLoading } = useFeaturedRaffle();
  const { data: userEntry } = useUserRaffleEntry(raffle?.id || null, walletAddress);
  const { data: stats } = useRaffleStats(raffle?.id || null);
  const { data: winners } = useRaffleWinners(5);
  const { data: countdown } = useRaffleCountdown(raffle?.end_date || null);
  const syncTickets = useSyncRaffleTickets();

  const handleSyncTickets = async () => {
    if (!walletAddress || !raffle) {
      toast({
        title: 'Connect Wallet',
        description: 'Please connect your wallet to sync tickets',
        variant: 'destructive',
      });
      return;
    }

    try {
      // First, get the user's ticket count from the blockchain/NFT count
      // For now, we'll just refresh without explicit count - the RPC will fetch it
      const result = await syncTickets.mutateAsync({
        raffleId: raffle.id,
        walletAddress,
        ticketCount: userEntry?.ticket_count || 0,
      });

      if (result.success) {
        toast({
          title: 'Tickets Synced!',
          description: `You have ${result.ticket_count} ${result.ticket_count === 1 ? 'ticket' : 'tickets'}`,
        });
      }
    } catch (error: any) {
      toast({
        title: 'Sync Failed',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  if (raffleLoading) {
    return (
      <div className="flex justify-center p-12">
        <Loader2 className="w-8 h-8 animate-spin text-lumio-primary" />
      </div>
    );
  }

  if (!raffle) {
    return (
      <Card className="p-12 text-center text-muted-foreground">
        <Trophy className="w-16 h-16 mx-auto mb-4 opacity-50" />
        <h3 className="text-xl font-semibold mb-2">No Active Raffle</h3>
        <p>Check back soon for upcoming raffles!</p>
      </Card>
    );
  }

  const getStatusBadge = () => {
    switch (raffle.status) {
      case 'upcoming':
        return <Badge variant="secondary">Upcoming</Badge>;
      case 'active':
        return <Badge className="bg-green-500/20 text-green-500">Live Now</Badge>;
      case 'ended':
        return <Badge variant="outline">Ended - Picking Winner</Badge>;
      case 'completed':
        return <Badge className="bg-lumio-primary/20 text-lumio-primary">Completed</Badge>;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Main Featured Raffle Card */}
      <Card className="relative overflow-hidden border-2 border-lumio-primary/30 shadow-xl">
        {/* Banner Image */}
        {raffle.banner_image_url && (
          <div className="relative h-64 bg-gradient-to-br from-lumio-primary/20 to-transparent">
            <img
              src={raffle.banner_image_url}
              alt={raffle.title}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-background to-transparent" />
          </div>
        )}

        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <Trophy className="w-8 h-8 text-lumio-primary" />
                <CardTitle className="text-3xl">{raffle.title}</CardTitle>
                {getStatusBadge()}
              </div>
              {raffle.description && (
                <p className="text-muted-foreground mt-2">{raffle.description}</p>
              )}
            </div>
            {raffle.prize_image_url && (
              <img
                src={raffle.prize_image_url}
                alt="Prize"
                className="w-32 h-32 object-contain rounded-lg border-2 border-lumio-primary/30"
              />
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Countdown Timer */}
          {raffle.status === 'active' && countdown && !countdown.ended && (
            <div className="bg-gradient-to-r from-lumio-primary/10 to-lumio-secondary/10 rounded-lg p-6 border border-lumio-primary/20">
              <div className="flex items-center gap-2 mb-4">
                <Clock className="w-5 h-5 text-lumio-primary" />
                <h3 className="text-lg font-semibold">Time Remaining</h3>
              </div>
              <div className="grid grid-cols-4 gap-4">
                {[
                  { label: 'Days', value: countdown.days },
                  { label: 'Hours', value: countdown.hours },
                  { label: 'Minutes', value: countdown.minutes },
                  { label: 'Seconds', value: countdown.seconds },
                ].map(({ label, value }) => (
                  <div key={label} className="text-center">
                    <div className="text-4xl font-bold text-lumio-primary">
                      {String(value).padStart(2, '0')}
                    </div>
                    <div className="text-sm text-muted-foreground mt-1">{label}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* User Tickets */}
            <Card className="bg-card/50">
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-2">
                  <Ticket className="w-5 h-5 text-lumio-primary" />
                  <h4 className="font-semibold">Your Tickets</h4>
                </div>
                <div className="flex items-center justify-between">
                  <div className="text-3xl font-bold text-lumio-primary">
                    {userEntry?.ticket_count || 0}
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleSyncTickets}
                    disabled={syncTickets.isPending || !walletAddress}
                  >
                    {syncTickets.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <RefreshCw className="w-4 h-4" />
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Total Entries */}
            <Card className="bg-card/50">
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-2">
                  <Users className="w-5 h-5 text-purple-500" />
                  <h4 className="font-semibold">Total Entries</h4>
                </div>
                <div className="text-3xl font-bold text-purple-500">
                  {stats?.total_entries?.toLocaleString() || raffle.total_entries?.toLocaleString() || 0}
                </div>
                <p className="text-sm text-muted-foreground mt-1">
                  {stats?.unique_participants || 0} participants
                </p>
              </CardContent>
            </Card>

            {/* Prize */}
            <Card className="bg-card/50">
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-2">
                  <Sparkles className="w-5 h-5 text-yellow-500" />
                  <h4 className="font-semibold">Prize</h4>
                </div>
                <p className="text-sm font-medium">{raffle.prize_description}</p>
              </CardContent>
            </Card>
          </div>

          {/* Ticket Collection Info */}
          <Card className="bg-gradient-to-br from-lumio-primary/5 to-transparent border-lumio-primary/20">
            <CardContent className="p-6">
              <div className="flex items-start gap-4">
                {raffle.ticket_image_url && (
                  <img
                    src={raffle.ticket_image_url}
                    alt="Ticket"
                    className="w-16 h-16 object-contain rounded-lg"
                  />
                )}
                <div className="flex-1">
                  <h4 className="font-semibold mb-2 flex items-center gap-2">
                    <Ticket className="w-4 h-4" />
                    Ticket Collection: {raffle.ticket_collection_name || 'NFT Tickets'}
                  </h4>
                  <div className="flex items-center gap-2 text-sm font-mono bg-background/50 px-3 py-2 rounded">
                    {raffle.ticket_collection_address}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Action Links */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {raffle.mint_link && (
              <Button
                className="w-full bg-gradient-to-r from-lumio-primary to-lumio-secondary hover:opacity-90"
                asChild
              >
                <a href={raffle.mint_link} target="_blank" rel="noopener noreferrer">
                  <Ticket className="w-4 h-4 mr-2" />
                  Mint Tickets
                  <ExternalLink className="w-4 h-4 ml-2" />
                </a>
              </Button>
            )}
            {raffle.galxe_quest_link && (
              <Button variant="outline" className="w-full" asChild>
                <a href={raffle.galxe_quest_link} target="_blank" rel="noopener noreferrer">
                  <Sparkles className="w-4 h-4 mr-2" />
                  Galxe Quest
                  <ExternalLink className="w-4 h-4 ml-2" />
                </a>
              </Button>
            )}
          </div>

          {/* Winner Announcement */}
          {raffle.status === 'completed' && raffle.winner_wallet && (
            <Card className="bg-gradient-to-r from-yellow-500/10 to-lumio-primary/10 border-yellow-500/30">
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-4">
                  <Crown className="w-6 h-6 text-yellow-500" />
                  <h3 className="text-lg font-semibold">Winner Announced!</h3>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Winner:</span>
                    <span className="font-mono font-semibold">
                      {raffle.winner_wallet.slice(0, 8)}...{raffle.winner_wallet.slice(-6)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Tickets:</span>
                    <span className="font-semibold">{raffle.winner_ticket_count}</span>
                  </div>
                  {raffle.winner_announcement_date && (
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Announced:</span>
                      <span className="text-sm">
                        {new Date(raffle.winner_announcement_date).toLocaleDateString()}
                      </span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Top Holders */}
          {stats?.top_holders && stats.top_holders.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Top Ticket Holders</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {stats.top_holders.slice(0, 5).map((holder, index) => (
                    <div
                      key={holder.wallet}
                      className="flex items-center justify-between p-3 rounded-lg bg-background/50 hover:bg-background transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <Badge variant="outline" className="w-8 h-8 flex items-center justify-center">
                          {index + 1}
                        </Badge>
                        <span className="font-mono text-sm">
                          {holder.wallet.slice(0, 8)}...{holder.wallet.slice(-6)}
                        </span>
                      </div>
                      <Badge className="bg-lumio-primary/20 text-lumio-primary">
                        {holder.tickets} tickets
                      </Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </CardContent>
      </Card>

      {/* Previous Winners */}
      {winners && winners.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-yellow-500" />
              Previous Winners
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {winners.map((winner) => (
                <div
                  key={winner.id}
                  className="flex items-center justify-between p-4 rounded-lg bg-background/50 hover:bg-background transition-colors"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <Crown className="w-4 h-4 text-yellow-500" />
                      <span className="font-mono text-sm">
                        {winner.winner_wallet.slice(0, 8)}...{winner.winner_wallet.slice(-6)}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {winner.raffles?.title} - {winner.prize_description}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-semibold">
                      {winner.ticket_count ?? 0} tickets
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {new Date(winner.won_at).toLocaleDateString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
