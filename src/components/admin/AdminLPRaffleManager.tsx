import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { format, addHours } from 'date-fns';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import {
  Plus,
  Edit2,
  Trash2,
  Loader2,
  Ticket,
  Users,
  Trophy,
  Coins,
  Clock,
  Zap,
  Gift,
  Play,
  Square,
  Crown,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { ScrollArea } from '@/components/ui/scroll-area';

interface LPRaffle {
  id: string;
  title: string;
  description: string | null;
  prize_description: string | null;
  banner_image_url: string | null;
  prize_image_url: string | null;
  lp_cost_per_ticket: number;
  g_token_prize: number | null;
  custom_prize: string | null;
  max_tickets_per_user: number;
  total_entries: number;
  total_lp_spent: number;
  start_date: string;
  end_date: string;
  status: string;
  winner_wallet: string | null;
  winner_ticket_count: number | null;
  claim_status: string | null;
  claim_deadline: string | null;
  is_featured: boolean;
  created_at: string;
}

interface RaffleParticipant {
  wallet: string;
  tickets: number;
  last_active: string;
}

const defaultRaffleForm = {
  title: '',
  description: '',
  prize_description: '',
  banner_image_url: '',
  prize_image_url: '',
  lp_cost_per_ticket: 50,
  g_token_prize: 1000,
  custom_prize: '',
  max_tickets_per_user: 100,
  duration_hours: 4, // 2-8 hours
  status: 'upcoming' as const,
  is_featured: true,
};

export function AdminLPRaffleManager() {
  const [showRaffleDialog, setShowRaffleDialog] = useState(false);
  const [showParticipantsDialog, setShowParticipantsDialog] = useState(false);
  const [showPickWinnerDialog, setShowPickWinnerDialog] = useState(false);
  const [selectedRaffle, setSelectedRaffle] = useState<LPRaffle | null>(null);
  const [raffleForm, setRaffleForm] = useState(defaultRaffleForm);
  const [isEditing, setIsEditing] = useState(false);
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch all LP raffles
  const { data: raffles, isLoading } = useQuery({
    queryKey: ['admin-lp-raffles'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('raffles')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as LPRaffle[];
    },
  });

  // Fetch participants for selected raffle
  const { data: participants, isLoading: loadingParticipants } = useQuery({
    queryKey: ['raffle-participants', selectedRaffle?.id],
    queryFn: async () => {
      if (!selectedRaffle?.id) return null;
      const { data, error } = await supabase.rpc('get_raffle_participants', {
        p_raffle_id: selectedRaffle.id,
      });
      if (error) throw error;
      // Cast through unknown for type safety
      return (data as unknown) as {
        participants: RaffleParticipant[];
        total_tickets: number;
        unique_participants: number;
        top_holder_tickets: number;
      };
    },
    enabled: !!selectedRaffle?.id,
  });

  // Create raffle mutation
  const createRaffle = useMutation({
    mutationFn: async (form: typeof defaultRaffleForm) => {
      const now = new Date();
      const endDate = addHours(now, form.duration_hours);
      
      const { data, error } = await supabase
        .from('raffles')
        .insert({
          title: form.title,
          description: form.description || null,
          prize_description: form.prize_description || `${form.g_token_prize} G Tokens`,
          banner_image_url: form.banner_image_url || null,
          prize_image_url: form.prize_image_url || null,
          lp_cost_per_ticket: form.lp_cost_per_ticket,
          g_token_prize: form.g_token_prize,
          custom_prize: form.custom_prize || null,
          max_tickets_per_user: form.max_tickets_per_user,
          start_date: now.toISOString(),
          end_date: endDate.toISOString(),
          status: 'active', // Start immediately
          is_featured: form.is_featured,
          total_entries: 0,
          total_lp_spent: 0,
        })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-lp-raffles'] });
      queryClient.invalidateQueries({ queryKey: ['active-raffle'] });
      toast({ title: '🎰 Raffle created and started!' });
    },
  });

  // Update raffle mutation
  const updateRaffle = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<LPRaffle> }) => {
      const { data, error } = await supabase
        .from('raffles')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-lp-raffles'] });
      queryClient.invalidateQueries({ queryKey: ['active-raffle'] });
      toast({ title: 'Raffle updated' });
    },
  });

  // Delete raffle mutation
  const deleteRaffle = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('raffles').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-lp-raffles'] });
      toast({ title: 'Raffle deleted' });
    },
  });

  // Pick winner mutation
  const pickWinner = useMutation({
    mutationFn: async (raffleId: string) => {
      const { data, error } = await supabase.rpc('pick_raffle_winner', {
        p_raffle_id: raffleId,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (rawData) => {
      queryClient.invalidateQueries({ queryKey: ['admin-lp-raffles'] });
      queryClient.invalidateQueries({ queryKey: ['active-raffle'] });
      const data = rawData as { success?: boolean; winner?: string; ticket_count?: number; win_probability?: number; reason?: string } | null;
      if (data?.success) {
        toast({ 
          title: '🏆 Winner Selected!', 
          description: `${data.winner?.slice(0, 6)}...${data.winner?.slice(-4)} won with ${data.ticket_count} tickets (${data.win_probability}% chance)` 
        });
      } else {
        toast({ title: 'Error', description: data?.reason || 'Failed to pick winner', variant: 'destructive' });
      }
    },
  });

  // End raffle (change status to ended)
  const endRaffle = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('raffles')
        .update({ status: 'ended' })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-lp-raffles'] });
      queryClient.invalidateQueries({ queryKey: ['active-raffle'] });
      toast({ title: 'Raffle ended' });
    },
  });

  const handleOpenEdit = (raffle: LPRaffle) => {
    setSelectedRaffle(raffle);
    const durationMs = new Date(raffle.end_date).getTime() - new Date(raffle.start_date).getTime();
    const durationHours = Math.round(durationMs / (1000 * 60 * 60));
    
    setRaffleForm({
      title: raffle.title || '',
      description: raffle.description || '',
      prize_description: raffle.prize_description || '',
      banner_image_url: raffle.banner_image_url || '',
      prize_image_url: raffle.prize_image_url || '',
      lp_cost_per_ticket: raffle.lp_cost_per_ticket || 50,
      g_token_prize: raffle.g_token_prize || 1000,
      custom_prize: raffle.custom_prize || '',
      max_tickets_per_user: raffle.max_tickets_per_user || 100,
      duration_hours: durationHours,
      status: raffle.status as any,
      is_featured: raffle.is_featured || false,
    });
    setIsEditing(true);
    setShowRaffleDialog(true);
  };

  const handleSubmitRaffle = async () => {
    if (!raffleForm.title) {
      toast({ title: 'Error', description: 'Title is required', variant: 'destructive' });
      return;
    }
    
    try {
      if (isEditing && selectedRaffle) {
        await updateRaffle.mutateAsync({
          id: selectedRaffle.id,
          updates: {
            title: raffleForm.title,
            description: raffleForm.description || null,
            prize_description: raffleForm.prize_description || `${raffleForm.g_token_prize} G Tokens`,
            banner_image_url: raffleForm.banner_image_url || null,
            prize_image_url: raffleForm.prize_image_url || null,
            lp_cost_per_ticket: raffleForm.lp_cost_per_ticket,
            g_token_prize: raffleForm.g_token_prize,
            custom_prize: raffleForm.custom_prize || null,
            max_tickets_per_user: raffleForm.max_tickets_per_user,
            is_featured: raffleForm.is_featured,
          },
        });
      } else {
        await createRaffle.mutateAsync(raffleForm);
      }
      setShowRaffleDialog(false);
      setRaffleForm(defaultRaffleForm);
      setIsEditing(false);
      setSelectedRaffle(null);
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  const handleDeleteRaffle = async (id: string) => {
    if (!confirm('Delete this raffle? This will also delete all entries.')) return;
    try {
      await deleteRaffle.mutateAsync(id);
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    }
  };

  const handlePickWinner = async () => {
    if (!selectedRaffle) return;
    try {
      await pickWinner.mutateAsync(selectedRaffle.id);
      setShowPickWinnerDialog(false);
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-500/20 text-green-400 border-green-500/50';
      case 'ended': return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/50';
      case 'completed': return 'bg-blue-500/20 text-blue-400 border-blue-500/50';
      default: return 'bg-gray-500/20 text-gray-400 border-gray-500/50';
    }
  };

  const getTimeRemaining = (endDate: string) => {
    const remaining = new Date(endDate).getTime() - Date.now();
    if (remaining <= 0) return 'Ended';
    const hours = Math.floor(remaining / (1000 * 60 * 60));
    const mins = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours}h ${mins}m`;
  };

  return (
    <Card className="border-lumio-primary/20">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Ticket className="w-5 h-5 text-lumio-primary" />
              LP Raffle Manager
            </CardTitle>
            <CardDescription>
              Create short-duration raffles • Users buy tickets with LP • Win G tokens
            </CardDescription>
          </div>
          <Button 
            onClick={() => {
              setIsEditing(false);
              setSelectedRaffle(null);
              setRaffleForm(defaultRaffleForm);
              setShowRaffleDialog(true);
            }}
            className="bg-lumio-primary hover:bg-lumio-primary/90"
          >
            <Plus className="w-4 h-4 mr-2" />
            New Raffle
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center p-8">
            <Loader2 className="w-8 h-8 animate-spin text-lumio-primary" />
          </div>
        ) : raffles && raffles.length > 0 ? (
          <div className="space-y-4">
            {raffles.map((raffle) => (
              <div 
                key={raffle.id} 
                className="border border-border/50 rounded-lg p-4 bg-card/50 hover:bg-card/80 transition-colors"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <h3 className="font-bold text-lg truncate">{raffle.title}</h3>
                      <Badge className={getStatusColor(raffle.status)}>
                        {raffle.status}
                      </Badge>
                      {raffle.winner_wallet && (
                        <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/50">
                          <Crown className="w-3 h-3 mr-1" />
                          Winner Set
                        </Badge>
                      )}
                    </div>
                    
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                      <div className="flex items-center gap-2">
                        <Gift className="w-4 h-4 text-lumio-primary" />
                        <span className="text-muted-foreground">Prize:</span>
                        <span className="font-semibold">{raffle.g_token_prize || 0} G</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Coins className="w-4 h-4 text-amber-500" />
                        <span className="text-muted-foreground">Cost:</span>
                        <span className="font-semibold">{raffle.lp_cost_per_ticket} LP</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Users className="w-4 h-4 text-blue-400" />
                        <span className="text-muted-foreground">Entries:</span>
                        <span className="font-semibold">{raffle.total_entries || 0}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-green-400" />
                        <span className="text-muted-foreground">Time:</span>
                        <span className="font-semibold">{getTimeRemaining(raffle.end_date)}</span>
                      </div>
                    </div>

                    {raffle.winner_wallet && (
                      <div className="mt-3 p-2 bg-amber-500/10 rounded border border-amber-500/30">
                        <span className="text-amber-400 text-sm">
                          🏆 Winner: <code className="font-mono">{raffle.winner_wallet.slice(0, 8)}...{raffle.winner_wallet.slice(-6)}</code>
                          {raffle.winner_ticket_count && ` (${raffle.winner_ticket_count} tickets)`}
                        </span>
                      </div>
                    )}
                  </div>
                  
                  <div className="flex flex-col gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSelectedRaffle(raffle);
                        setShowParticipantsDialog(true);
                      }}
                    >
                      <Users className="w-4 h-4 mr-1" />
                      View
                    </Button>
                    
                    {raffle.status === 'active' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => endRaffle.mutateAsync(raffle.id)}
                        className="text-yellow-400 border-yellow-500/50"
                      >
                        <Square className="w-4 h-4 mr-1" />
                        End
                      </Button>
                    )}
                    
                    {(raffle.status === 'ended' || raffle.status === 'active') && !raffle.winner_wallet && (
                      <Button
                        size="sm"
                        onClick={() => {
                          setSelectedRaffle(raffle);
                          setShowPickWinnerDialog(true);
                        }}
                        className="bg-amber-500 hover:bg-amber-600 text-black"
                      >
                        <Trophy className="w-4 h-4 mr-1" />
                        Pick
                      </Button>
                    )}
                    
                    <div className="flex gap-1">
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
                        onClick={() => handleDeleteRaffle(raffle.id)}
                        className="text-destructive hover:text-destructive"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center p-12 border border-dashed border-border rounded-lg">
            <Ticket className="w-16 h-16 mx-auto mb-4 text-muted-foreground/30" />
            <p className="text-muted-foreground mb-4">No raffles created yet</p>
            <Button 
              onClick={() => setShowRaffleDialog(true)}
              className="bg-lumio-primary hover:bg-lumio-primary/90"
            >
              <Plus className="w-4 h-4 mr-2" />
              Create First Raffle
            </Button>
          </div>
        )}
      </CardContent>

      {/* Create/Edit Raffle Dialog */}
      <Dialog open={showRaffleDialog} onOpenChange={setShowRaffleDialog}>
        <DialogContent className="max-w-lg max-h-[90vh] flex flex-col">
          <DialogHeader className="flex-shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <Zap className="w-5 h-5 text-lumio-primary" />
              {isEditing ? 'Edit Raffle' : 'Create LP Raffle'}
            </DialogTitle>
            <DialogDescription>
              {isEditing 
                ? 'Update raffle settings' 
                : 'Quick raffle that starts immediately • 2-8 hour duration'}
            </DialogDescription>
          </DialogHeader>

          <ScrollArea className="flex-1 pr-4 -mr-4">
          <div className="space-y-4 pb-4">
            {/* Title */}
            <div>
              <Label>Title *</Label>
              <Input
                value={raffleForm.title}
                onChange={(e) => setRaffleForm({ ...raffleForm, title: e.target.value })}
                placeholder="Flash Raffle #1"
              />
            </div>

            {/* Description */}
            <div>
              <Label>Description</Label>
              <Textarea
                value={raffleForm.description}
                onChange={(e) => setRaffleForm({ ...raffleForm, description: e.target.value })}
                placeholder="Win big with your LP points!"
                rows={2}
              />
            </div>

            {/* Prize Configuration */}
            <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-lg space-y-3">
              <h4 className="font-semibold flex items-center gap-2 text-amber-400">
                <Gift className="w-4 h-4" />
                Prize
              </h4>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>G Token Prize *</Label>
                  <Input
                    type="number"
                    value={raffleForm.g_token_prize}
                    onChange={(e) => setRaffleForm({ ...raffleForm, g_token_prize: parseInt(e.target.value) || 0 })}
                    className="text-lg font-bold"
                  />
                </div>
                <div>
                  <Label>Custom Prize (optional)</Label>
                  <Input
                    value={raffleForm.custom_prize}
                    onChange={(e) => setRaffleForm({ ...raffleForm, custom_prize: e.target.value })}
                    placeholder="+ NFT, WL, etc."
                  />
                </div>
              </div>
              <div>
                <Label>Prize Image URL</Label>
                <Input
                  value={raffleForm.prize_image_url}
                  onChange={(e) => setRaffleForm({ ...raffleForm, prize_image_url: e.target.value })}
                  placeholder="https://..."
                />
              </div>
            </div>

            {/* Ticket Configuration */}
            <div className="p-4 bg-blue-500/10 border border-blue-500/30 rounded-lg space-y-3">
              <h4 className="font-semibold flex items-center gap-2 text-blue-400">
                <Ticket className="w-4 h-4" />
                Ticket Settings
              </h4>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>LP Cost per Ticket</Label>
                  <Input
                    type="number"
                    value={raffleForm.lp_cost_per_ticket}
                    onChange={(e) => setRaffleForm({ ...raffleForm, lp_cost_per_ticket: parseInt(e.target.value) || 50 })}
                  />
                </div>
                <div>
                  <Label>Max Tickets per User</Label>
                  <Input
                    type="number"
                    value={raffleForm.max_tickets_per_user}
                    onChange={(e) => setRaffleForm({ ...raffleForm, max_tickets_per_user: parseInt(e.target.value) || 100 })}
                  />
                </div>
              </div>
            </div>

            {/* Duration (only for new raffles) */}
            {!isEditing && (
              <div className="p-4 bg-green-500/10 border border-green-500/30 rounded-lg">
                <h4 className="font-semibold flex items-center gap-2 text-green-400 mb-3">
                  <Clock className="w-4 h-4" />
                  Duration
                </h4>
                <Select
                  value={raffleForm.duration_hours.toString()}
                  onValueChange={(v) => setRaffleForm({ ...raffleForm, duration_hours: parseInt(v) })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="2">2 Hours (Flash)</SelectItem>
                    <SelectItem value="4">4 Hours</SelectItem>
                    <SelectItem value="6">6 Hours</SelectItem>
                    <SelectItem value="8">8 Hours (Max)</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground mt-2">
                  Raffle will start immediately and end after selected duration
                </p>
              </div>
            )}

            {/* Featured Toggle */}
            <div className="flex items-center justify-between">
              <div>
                <Label>Featured on Homepage</Label>
                <p className="text-xs text-muted-foreground">Show prominently on the raffle page</p>
              </div>
              <Switch
                checked={raffleForm.is_featured}
                onCheckedChange={(checked) => setRaffleForm({ ...raffleForm, is_featured: checked })}
              />
            </div>
          </div>
          </ScrollArea>

          <div className="flex justify-end gap-2 pt-4 border-t flex-shrink-0">
            <Button variant="outline" onClick={() => setShowRaffleDialog(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleSubmitRaffle} 
              disabled={createRaffle.isPending || updateRaffle.isPending}
              className="bg-lumio-primary hover:bg-lumio-primary/90"
            >
              {(createRaffle.isPending || updateRaffle.isPending) && (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              )}
              {isEditing ? 'Update' : (
                <>
                  <Play className="w-4 h-4 mr-2" />
                  Create & Start
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Participants Dialog */}
      <Dialog open={showParticipantsDialog} onOpenChange={setShowParticipantsDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Participants - {selectedRaffle?.title}</DialogTitle>
            <DialogDescription>
              {participants?.unique_participants || 0} unique participants • {participants?.total_tickets || 0} total tickets
            </DialogDescription>
          </DialogHeader>

          {loadingParticipants ? (
            <div className="flex justify-center p-8">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
          ) : participants?.participants && participants.participants.length > 0 ? (
            <ScrollArea className="h-[400px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>#</TableHead>
                    <TableHead>Wallet</TableHead>
                    <TableHead className="text-right">Tickets</TableHead>
                    <TableHead className="text-right">Chance</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {participants.participants.map((p, idx) => (
                    <TableRow key={p.wallet}>
                      <TableCell className="font-medium">
                        {idx === 0 && '👑'}
                        {idx === 1 && '🥈'}
                        {idx === 2 && '🥉'}
                        {idx > 2 && idx + 1}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {p.wallet.slice(0, 6)}...{p.wallet.slice(-4)}
                      </TableCell>
                      <TableCell className="text-right font-bold">{p.tickets}</TableCell>
                      <TableCell className="text-right text-muted-foreground">
                        {((p.tickets / participants.total_tickets) * 100).toFixed(1)}%
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          ) : (
            <div className="text-center p-8">
              <Users className="w-12 h-12 mx-auto mb-4 text-muted-foreground/30" />
              <p className="text-muted-foreground">No participants yet</p>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Pick Winner Confirmation Dialog */}
      <Dialog open={showPickWinnerDialog} onOpenChange={setShowPickWinnerDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-500" />
              Pick Winner
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to pick a winner for "{selectedRaffle?.title}"?
            </DialogDescription>
          </DialogHeader>

          <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-lg">
            <div className="text-sm space-y-2">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Total Entries:</span>
                <span className="font-bold">{selectedRaffle?.total_entries || 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Prize:</span>
                <span className="font-bold text-lumio-primary">{selectedRaffle?.g_token_prize || 0} G</span>
              </div>
            </div>
            <p className="text-xs text-amber-400 mt-3">
              ⚠️ This action cannot be undone. Winner will be selected randomly based on ticket count.
            </p>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowPickWinnerDialog(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handlePickWinner}
              disabled={pickWinner.isPending || (selectedRaffle?.total_entries || 0) === 0}
              className="bg-amber-500 hover:bg-amber-600 text-black"
            >
              {pickWinner.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              <Trophy className="w-4 h-4 mr-2" />
              Pick Winner
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

export default AdminLPRaffleManager;
