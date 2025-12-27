import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  Ticket, 
  Trophy, 
  Clock, 
  Users, 
  Loader2,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { format, differenceInDays, differenceInHours, differenceInMinutes } from 'date-fns';
import { Link } from 'react-router-dom';

interface RaffleConfig {
  id: string;
  title: string;
  description: string | null;
  total_entries: number;
  prize_description: string;
  prize_image_url: string | null;
  start_date: string;
  end_date: string;
  status: string;
  is_featured: boolean;
  ticket_collection_address: string;
  unique_participants: number;
}

export function GoldenTicketRaffle() {
  // Fetch active raffles
  const { data: raffles, isLoading } = useQuery({
    queryKey: ['active-raffles-preview'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('raffles')
        .select('*')
        .in('status', ['upcoming', 'active'])
        .gte('end_date', new Date().toISOString())
        .order('end_date', { ascending: true })
        .limit(3);
      
      if (error) throw error;
      return (data || []) as unknown as RaffleConfig[];
    },
    refetchInterval: 60000,
  });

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

  if (isLoading) {
    return (
      <div className="flex justify-center p-8">
        <Loader2 className="w-8 h-8 animate-spin text-lumio-primary" />
      </div>
    );
  }

  if (!raffles || raffles.length === 0) {
    return (
      <Card className="p-8 text-center">
        <Trophy className="w-12 h-12 mx-auto mb-4 text-muted-foreground/50" />
        <h3 className="text-xl font-semibold mb-2">No Active Raffles</h3>
        <p className="text-muted-foreground">Check back soon for upcoming raffles!</p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <Ticket className="w-6 h-6 text-amber-500" />
          Active Raffles
        </h2>
        <Link to="/rewards?section=raffle">
          <Button variant="outline" size="sm">
            View All
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {raffles.map((raffle) => (
          <Card key={raffle.id} className="overflow-hidden hover:border-lumio-primary/50 transition-colors">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold">{raffle.title}</h3>
                  <p className="text-sm text-muted-foreground line-clamp-2">
                    {raffle.prize_description}
                  </p>
                </div>
                <Badge variant={raffle.status === 'active' ? 'default' : 'secondary'}>
                  {raffle.status}
                </Badge>
              </div>

              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <div className="flex items-center gap-1">
                  <Users className="w-4 h-4" />
                  <span>{raffle.unique_participants} participants</span>
                </div>
                <div className="flex items-center gap-1">
                  <Clock className="w-4 h-4" />
                  <span>{getTimeRemaining(raffle.end_date)}</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span className="text-sm font-medium">{raffle.total_entries} total entries</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
