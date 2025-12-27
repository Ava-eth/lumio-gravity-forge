import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  Ticket, 
  Plus, 
  Trash2, 
  Edit2, 
  Trophy, 
  Users, 
  Calendar,
  Loader2,
  Gift,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { format, isPast } from 'date-fns';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';

// Types aligned with actual DB schema
interface Raffle {
  id: string;
  title: string;
  description: string | null;
  prize_description: string;
  banner_image_url: string | null;
  prize_image_url: string | null;
  ticket_image_url: string | null;
  start_date: string;
  end_date: string;
  ticket_collection_address: string;
  ticket_collection_name: string | null;
  ticket_mint_price: number | null;
  total_tickets_minted: number | null;
  prize_pool: number | null;
  mint_link: string | null;
  galxe_quest_link: string | null;
  discord_link: string | null;
  twitter_link: string | null;
  status: string;
  is_featured: boolean;
  total_entries: number;
  unique_participants: number;
  winner_announcement_date: string | null;
  winner_ticket_count: number | null;
  winner_wallet: string | null;
  created_at: string;
  updated_at: string;
}

interface RaffleEntry {
  id: string;
  raffle_id: string;
  user_wallet: string;
  ticket_count: number;
  created_at: string;
  updated_at: string;
}

interface RaffleWinner {
  id: string;
  raffle_id: string;
  winner_name: string;
  winner_wallet: string | null;
  ticket_count: number | null;
  prize_share: number | null;
  prize_description: string | null;
  won_at: string;
  created_at: string;
}

const defaultRaffleForm = {
  title: '',
  description: '',
  prize_description: '',
  banner_image_url: '',
  prize_image_url: '',
  ticket_image_url: '',
  ticket_collection_address: '',
  ticket_collection_name: '',
  ticket_mint_price: 0,
  mint_link: '',
  galxe_quest_link: '',
  discord_link: '',
  twitter_link: '',
  start_date: '',
  end_date: '',
  is_featured: false,
  status: 'active',
};

export function AdminRaffleManager() {
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showEntriesDialog, setShowEntriesDialog] = useState(false);
  const [showWinnersDialog, setShowWinnersDialog] = useState(false);
  const [selectedRaffle, setSelectedRaffle] = useState<Raffle | null>(null);
  const [formData, setFormData] = useState(defaultRaffleForm);
  const [isEditing, setIsEditing] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch all raffles
  const { data: raffles, isLoading } = useQuery({
    queryKey: ['admin-raffles'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('raffles')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return (data || []) as Raffle[];
    },
  });

  // Fetch entries for selected raffle
  const { data: raffleEntries } = useQuery({
    queryKey: ['raffle-entries', selectedRaffle?.id],
    queryFn: async () => {
      if (!selectedRaffle) return [];
      
      const { data, error } = await supabase
        .from('raffle_entries')
        .select('*')
        .eq('raffle_id', selectedRaffle.id)
        .order('ticket_count', { ascending: false });
      
      if (error) throw error;
      return (data || []) as RaffleEntry[];
    },
    enabled: !!selectedRaffle && showEntriesDialog,
  });

  // Fetch winners for selected raffle
  const { data: raffleWinners, refetch: refetchWinners } = useQuery({
    queryKey: ['raffle-winners', selectedRaffle?.id],
    queryFn: async () => {
      if (!selectedRaffle) return [];
      
      const { data, error } = await supabase
        .from('raffle_winners')
        .select('*')
        .eq('raffle_id', selectedRaffle.id)
        .order('won_at', { ascending: false });
      
      if (error) throw error;
      return (data || []) as RaffleWinner[];
    },
    enabled: !!selectedRaffle && showWinnersDialog,
  });

  // Create raffle mutation
  const createRaffleMutation = useMutation({
    mutationFn: async (data: typeof defaultRaffleForm) => {
      const { error } = await supabase
        .from('raffles')
        .insert({
          title: data.title,
          description: data.description || null,
          prize_description: data.prize_description,
          banner_image_url: data.banner_image_url || null,
          prize_image_url: data.prize_image_url || null,
          ticket_image_url: data.ticket_image_url || null,
          ticket_collection_address: data.ticket_collection_address,
          ticket_collection_name: data.ticket_collection_name || null,
          ticket_mint_price: data.ticket_mint_price || null,
          mint_link: data.mint_link || null,
          galxe_quest_link: data.galxe_quest_link || null,
          discord_link: data.discord_link || null,
          twitter_link: data.twitter_link || null,
          start_date: data.start_date,
          end_date: data.end_date,
          is_featured: data.is_featured,
          status: data.status || 'active',
          total_entries: 0,
          unique_participants: 0,
        });
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-raffles'] });
      queryClient.invalidateQueries({ queryKey: ['active-raffles'] });
      setShowCreateDialog(false);
      setFormData(defaultRaffleForm);
      toast({
        title: 'Raffle Created',
        description: 'The raffle has been created successfully.',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  // Update raffle mutation
  const updateRaffleMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<typeof defaultRaffleForm> }) => {
      const { error } = await supabase
        .from('raffles')
        .update({
          ...data,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-raffles'] });
      queryClient.invalidateQueries({ queryKey: ['active-raffles'] });
      setShowCreateDialog(false);
      setSelectedRaffle(null);
      setIsEditing(false);
      setFormData(defaultRaffleForm);
      toast({
        title: 'Raffle Updated',
        description: 'The raffle has been updated successfully.',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  // Delete raffle mutation
  const deleteRaffleMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('raffles')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-raffles'] });
      queryClient.invalidateQueries({ queryKey: ['active-raffles'] });
      toast({
        title: 'Raffle Deleted',
        description: 'The raffle has been deleted.',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  // Select winners mutation
  const selectWinnersMutation = useMutation({
    mutationFn: async (raffle: Raffle) => {
      if (!raffleEntries || raffleEntries.length === 0) {
        throw new Error('No entries to select from');
      }

      // Build weighted list of entries based on ticket_count
      const weightedEntries: string[] = [];
      raffleEntries.forEach(entry => {
        for (let i = 0; i < entry.ticket_count; i++) {
          weightedEntries.push(entry.user_wallet);
        }
      });

      // Shuffle and select unique winners (default 1 winner)
      const shuffled = weightedEntries.sort(() => Math.random() - 0.5);
      const uniqueWinners = [...new Set(shuffled)].slice(0, 1);

      // Insert winners
      const { error } = await supabase
        .from('raffle_winners')
        .insert(
          uniqueWinners.map(wallet => ({
            raffle_id: raffle.id,
            winner_wallet: wallet,
            winner_name: `${wallet.slice(0, 6)}...${wallet.slice(-4)}`,
          }))
        );

      if (error) throw error;

      // Mark raffle as ended
      await supabase
        .from('raffles')
        .update({ status: 'ended' })
        .eq('id', raffle.id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-raffles'] });
      queryClient.invalidateQueries({ queryKey: ['active-raffles'] });
      refetchWinners();
      toast({
        title: 'Winners Selected!',
        description: 'Winners have been randomly selected for this raffle.',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const handleOpenEdit = (raffle: Raffle) => {
    setSelectedRaffle(raffle);
    setFormData({
      title: raffle.title,
      description: raffle.description || '',
      prize_description: raffle.prize_description,
      banner_image_url: raffle.banner_image_url || '',
      prize_image_url: raffle.prize_image_url || '',
      ticket_image_url: raffle.ticket_image_url || '',
      ticket_collection_address: raffle.ticket_collection_address,
      ticket_collection_name: raffle.ticket_collection_name || '',
      ticket_mint_price: raffle.ticket_mint_price || 0,
      mint_link: raffle.mint_link || '',
      galxe_quest_link: raffle.galxe_quest_link || '',
      discord_link: raffle.discord_link || '',
      twitter_link: raffle.twitter_link || '',
      start_date: raffle.start_date.slice(0, 16),
      end_date: raffle.end_date.slice(0, 16),
      is_featured: raffle.is_featured,
      status: raffle.status,
    });
    setIsEditing(true);
    setShowCreateDialog(true);
  };

  const handleSubmit = () => {
    if (isEditing && selectedRaffle) {
      updateRaffleMutation.mutate({
        id: selectedRaffle.id,
        data: {
          ...formData,
          start_date: new Date(formData.start_date).toISOString(),
          end_date: new Date(formData.end_date).toISOString(),
        },
      });
    } else {
      createRaffleMutation.mutate({
        ...formData,
        start_date: new Date(formData.start_date).toISOString(),
        end_date: new Date(formData.end_date).toISOString(),
      });
    }
  };

  const getRaffleStatus = (raffle: Raffle) => {
    if (raffle.status === 'ended') return { label: 'Ended', color: 'bg-muted text-muted-foreground' };
    if (isPast(new Date(raffle.end_date))) return { label: 'Expired', color: 'bg-amber-500/20 text-amber-500' };
    return { label: 'Active', color: 'bg-green-500/20 text-green-500' };
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Ticket className="w-5 h-5 text-amber-500" />
              Golden Ticket Raffle Manager
            </CardTitle>
            <CardDescription>
              Create and manage raffles for the Lumio Golden Ticket system
            </CardDescription>
          </div>
          <Button onClick={() => {
            setIsEditing(false);
            setSelectedRaffle(null);
            setFormData(defaultRaffleForm);
            setShowCreateDialog(true);
          }}>
            <Plus className="w-4 h-4 mr-2" />
            Create Raffle
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center p-8">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        ) : raffles && raffles.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Entries</TableHead>
                <TableHead>Participants</TableHead>
                <TableHead>End Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {raffles.map((raffle) => {
                const status = getRaffleStatus(raffle);
                return (
                  <TableRow key={raffle.id}>
                    <TableCell className="font-medium">{raffle.title}</TableCell>
                    <TableCell>
                      <Button 
                        variant="ghost" 
                        size="sm"
                        onClick={() => {
                          setSelectedRaffle(raffle);
                          setShowEntriesDialog(true);
                        }}
                      >
                        <Users className="w-4 h-4 mr-1" />
                        {raffle.total_entries}
                      </Button>
                    </TableCell>
                    <TableCell>{raffle.unique_participants}</TableCell>
                    <TableCell>
                      {format(new Date(raffle.end_date), 'MMM d, yyyy HH:mm')}
                    </TableCell>
                    <TableCell>
                      <Badge className={status.color}>{status.label}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setSelectedRaffle(raffle);
                            setShowWinnersDialog(true);
                          }}
                        >
                          <Trophy className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleOpenEdit(raffle)}
                        >
                          <Edit2 className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => deleteRaffleMutation.mutate(raffle.id)}
                          className="text-destructive hover:text-destructive"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        ) : (
          <div className="text-center p-8">
            <Ticket className="w-12 h-12 mx-auto mb-4 text-muted-foreground/50" />
            <p className="text-muted-foreground">No raffles created yet</p>
            <p className="text-sm text-muted-foreground mt-1">
              Create your first raffle to get started
            </p>
          </div>
        )}
      </CardContent>

      {/* Create/Edit Raffle Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {isEditing ? 'Edit Raffle' : 'Create New Raffle'}
            </DialogTitle>
            <DialogDescription>
              {isEditing 
                ? 'Update the raffle configuration below.' 
                : 'Configure the raffle settings below.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="title">Raffle Title</Label>
              <Input
                id="title"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="Monthly Golden Ticket"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Enter for a chance to win..."
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="prize">Prize Description</Label>
              <Input
                id="prize"
                value={formData.prize_description}
                onChange={(e) => setFormData({ ...formData, prize_description: e.target.value })}
                placeholder="Exclusive NFT + 1000 G tokens"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="ticket_collection_address">Ticket Collection Address</Label>
              <Input
                id="ticket_collection_address"
                value={formData.ticket_collection_address}
                onChange={(e) => setFormData({ ...formData, ticket_collection_address: e.target.value })}
                placeholder="0x..."
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="prize_image_url">Prize Image URL (optional)</Label>
              <Input
                id="prize_image_url"
                value={formData.prize_image_url}
                onChange={(e) => setFormData({ ...formData, prize_image_url: e.target.value })}
                placeholder="https://..."
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="start_date">Start Date</Label>
                <Input
                  id="start_date"
                  type="datetime-local"
                  value={formData.start_date}
                  onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="end_date">End Date</Label>
                <Input
                  id="end_date"
                  type="datetime-local"
                  value={formData.end_date}
                  onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <Switch
                id="is_featured"
                checked={formData.is_featured}
                onCheckedChange={(checked) => setFormData({ ...formData, is_featured: checked })}
              />
              <Label htmlFor="is_featured">Featured Raffle</Label>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleSubmit}
              disabled={createRaffleMutation.isPending || updateRaffleMutation.isPending}
            >
              {(createRaffleMutation.isPending || updateRaffleMutation.isPending) && (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              )}
              {isEditing ? 'Update Raffle' : 'Create Raffle'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Entries Dialog */}
      <Dialog open={showEntriesDialog} onOpenChange={setShowEntriesDialog}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Raffle Entries</DialogTitle>
            <DialogDescription>
              {selectedRaffle?.title} - {selectedRaffle?.total_entries} total entries
            </DialogDescription>
          </DialogHeader>

          {raffleEntries && raffleEntries.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Wallet</TableHead>
                  <TableHead className="text-right">Tickets</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {raffleEntries.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="font-mono text-xs">
                      {entry.user_wallet.slice(0, 6)}...{entry.user_wallet.slice(-4)}
                    </TableCell>
                    <TableCell className="text-right font-bold">{entry.ticket_count}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center p-8">
              <Users className="w-12 h-12 mx-auto mb-4 text-muted-foreground/50" />
              <p className="text-muted-foreground">No entries yet</p>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Winners Dialog */}
      <Dialog open={showWinnersDialog} onOpenChange={setShowWinnersDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Raffle Winners</DialogTitle>
            <DialogDescription>
              {selectedRaffle?.title}
            </DialogDescription>
          </DialogHeader>

          {raffleWinners && raffleWinners.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Winner</TableHead>
                  <TableHead>Won At</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {raffleWinners.map((winner) => (
                  <TableRow key={winner.id}>
                    <TableCell className="font-mono text-xs">
                      {winner.winner_wallet 
                        ? `${winner.winner_wallet.slice(0, 6)}...${winner.winner_wallet.slice(-4)}`
                        : winner.winner_name
                      }
                    </TableCell>
                    <TableCell>
                      {format(new Date(winner.won_at), 'MMM d, yyyy')}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : selectedRaffle && isPast(new Date(selectedRaffle.end_date)) ? (
            <div className="text-center p-8 space-y-4">
              <Trophy className="w-12 h-12 mx-auto text-amber-500" />
              <p className="text-muted-foreground">No winners selected yet</p>
              <Button
                onClick={() => selectWinnersMutation.mutate(selectedRaffle)}
                disabled={selectWinnersMutation.isPending}
                className="bg-gradient-to-r from-amber-500 to-orange-500"
              >
                {selectWinnersMutation.isPending ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Gift className="w-4 h-4 mr-2" />
                )}
                Select Random Winners
              </Button>
            </div>
          ) : (
            <div className="text-center p-8">
              <Trophy className="w-12 h-12 mx-auto mb-4 text-muted-foreground/50" />
              <p className="text-muted-foreground">Raffle hasn't ended yet</p>
              <p className="text-xs text-muted-foreground mt-1">
                Winners can be selected after {selectedRaffle && format(new Date(selectedRaffle.end_date), 'MMM d, yyyy HH:mm')}
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}

export default AdminRaffleManager;
