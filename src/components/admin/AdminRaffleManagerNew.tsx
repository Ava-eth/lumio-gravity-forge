import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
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
  DollarSign,
  ImageIcon,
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
import { Switch } from '@/components/ui/switch';
import { useAdminRaffles, useCreateRaffle, useUpdateRaffle, useDeleteRaffle, useRaffleEntries, useAddRaffleWinner } from '@/hooks/useRaffleAdmin';

interface RaffleWinner {
  id: string;
  winner_name: string;
  winner_wallet?: string;
  prize_share?: number;
  won_at: string;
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
  total_tickets_minted: 0,
  mint_link: '',
  galxe_quest_link: '',
  discord_link: '',
  twitter_link: '',
  start_date: '',
  end_date: '',
  status: 'upcoming',
  is_featured: false,
};

const defaultWinnerForm = {
  winner_name: '',
  winner_wallet: '',
  prize_share: 0,
};

export function AdminRaffleManagerNew() {
  const [showRaffleDialog, setShowRaffleDialog] = useState(false);
  const [showWinnerDialog, setShowWinnerDialog] = useState(false);
  const [showEntriesDialog, setShowEntriesDialog] = useState(false);
  const [selectedRaffle, setSelectedRaffle] = useState<any>(null);
  const [raffleForm, setRaffleForm] = useState(defaultRaffleForm);
  const [winnerForm, setWinnerForm] = useState(defaultWinnerForm);
  const [isEditing, setIsEditing] = useState(false);
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: raffles, isLoading } = useAdminRaffles();
  const { data: entries } = useRaffleEntries(selectedRaffle?.id);
  const createRaffle = useCreateRaffle();
  const updateRaffle = useUpdateRaffle();
  const deleteRaffle = useDeleteRaffle();
  const addWinner = useAddRaffleWinner();

  // Fetch winners for selected raffle
  const { data: winners } = useQuery({
    queryKey: ['raffle-winners', selectedRaffle?.id],
    queryFn: async () => {
      if (!selectedRaffle?.id) return [];
      const { data, error } = await supabase
        .from('raffle_winners')
        .select('*')
        .eq('raffle_id', selectedRaffle.id)
        .order('won_at', { ascending: false });
      if (error) throw error;
      return data as RaffleWinner[];
    },
    enabled: !!selectedRaffle?.id,
  });

  const handleOpenEdit = (raffle: any) => {
    setSelectedRaffle(raffle);
    setRaffleForm({
      title: raffle.title || '',
      description: raffle.description || '',
      prize_description: raffle.prize_description || '',
      banner_image_url: raffle.banner_image_url || '',
      prize_image_url: raffle.prize_image_url || '',
      ticket_image_url: raffle.ticket_image_url || '',
      ticket_collection_address: raffle.ticket_collection_address || '',
      ticket_collection_name: raffle.ticket_collection_name || '',
      ticket_mint_price: raffle.ticket_mint_price || 0,
      total_tickets_minted: raffle.total_tickets_minted || 0,
      mint_link: raffle.mint_link || '',
      galxe_quest_link: raffle.galxe_quest_link || '',
      discord_link: raffle.discord_link || '',
      twitter_link: raffle.twitter_link || '',
      start_date: raffle.start_date ? format(new Date(raffle.start_date), "yyyy-MM-dd'T'HH:mm") : '',
      end_date: raffle.end_date ? format(new Date(raffle.end_date), "yyyy-MM-dd'T'HH:mm") : '',
      status: raffle.status || 'upcoming',
      is_featured: raffle.is_featured || false,
    });
    setIsEditing(true);
    setShowRaffleDialog(true);
  };

  const handleSubmitRaffle = async () => {
    try {
      if (isEditing && selectedRaffle) {
        await updateRaffle.mutateAsync({
          id: selectedRaffle.id,
          updates: raffleForm,
        });
        toast({ title: 'Raffle updated successfully' });
      } else {
        await createRaffle.mutateAsync(raffleForm);
        toast({ title: 'Raffle created successfully' });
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
    if (!confirm('Delete this raffle? This will also delete all entries and winners.')) return;
    try {
      await deleteRaffle.mutateAsync(id);
      toast({ title: 'Raffle deleted successfully' });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  const handleAddWinner = async () => {
    if (!selectedRaffle || !winnerForm.winner_name) {
      toast({ title: 'Error', description: 'Winner name is required', variant: 'destructive' });
      return;
    }

    try {
      await addWinner.mutateAsync({
        raffleId: selectedRaffle.id,
        winnerName: winnerForm.winner_name,
        winnerWallet: winnerForm.winner_wallet || undefined,
        prizeShare: winnerForm.prize_share || undefined,
      });
      toast({ title: 'Winner added successfully' });
      setWinnerForm(defaultWinnerForm);
      queryClient.invalidateQueries({ queryKey: ['raffle-winners', selectedRaffle.id] });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  const prizePool = raffleForm.ticket_mint_price * raffleForm.total_tickets_minted;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Ticket className="w-5 h-5 text-amber-500" />
              NFT Raffle Manager (Galxe)
            </CardTitle>
            <CardDescription>
              NFT ticket-based raffles with prize pool calculation
            </CardDescription>
          </div>
          <Button onClick={() => {
            setIsEditing(false);
            setSelectedRaffle(null);
            setRaffleForm(defaultRaffleForm);
            setShowRaffleDialog(true);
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
                <TableHead>Collection</TableHead>
                <TableHead>Prize Pool</TableHead>
                <TableHead>Entries</TableHead>
                <TableHead>Winners</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {raffles.map((raffle) => {
                const pool = (raffle.ticket_mint_price || 0) * (raffle.total_tickets_minted || 0);
                return (
                  <TableRow key={raffle.id}>
                    <TableCell className="font-medium">{raffle.title}</TableCell>
                    <TableCell className="text-sm font-mono">
                      {raffle.ticket_collection_name || `${raffle.ticket_collection_address?.slice(0, 6)}...`}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <DollarSign className="w-3 h-3" />
                        {pool.toFixed(2)} G
                      </div>
                    </TableCell>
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
                        {raffle.total_entries || 0}
                      </Button>
                    </TableCell>
                    <TableCell>
                      <Button 
                        variant="ghost" 
                        size="sm"
                        onClick={() => {
                          setSelectedRaffle(raffle);
                          setShowWinnerDialog(true);
                        }}
                      >
                        <Trophy className="w-4 h-4 mr-1" />
                        View
                      </Button>
                    </TableCell>
                    <TableCell>
                      <Badge variant={raffle.status === 'active' ? 'default' : 'secondary'}>
                        {raffle.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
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
          </div>
        )}
      </CardContent>

      {/* Raffle Form Dialog */}
      <Dialog open={showRaffleDialog} onOpenChange={setShowRaffleDialog}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{isEditing ? 'Edit Raffle' : 'Create Raffle'}</DialogTitle>
            <DialogDescription>NFT ticket-based raffle configuration</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* Basic Info */}
            <div className="space-y-4">
              <h3 className="font-semibold">Basic Information</h3>
              <div>
                <Label>Title *</Label>
                <Input
                  value={raffleForm.title}
                  onChange={(e) => setRaffleForm({ ...raffleForm, title: e.target.value })}
                  placeholder="Monthly Golden Ticket"
                />
              </div>
              <div>
                <Label>Description</Label>
                <Textarea
                  value={raffleForm.description}
                  onChange={(e) => setRaffleForm({ ...raffleForm, description: e.target.value })}
                  placeholder="Enter for a chance to win..."
                />
              </div>
              <div>
                <Label>Prize Description *</Label>
                <Input
                  value={raffleForm.prize_description}
                  onChange={(e) => setRaffleForm({ ...raffleForm, prize_description: e.target.value })}
                  placeholder="10,000 G Tokens + Exclusive NFT"
                />
              </div>
            </div>

            {/* Images */}
            <div className="space-y-4">
              <h3 className="font-semibold flex items-center gap-2">
                <ImageIcon className="w-4 h-4" />
                Images
              </h3>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label>Banner Image URL</Label>
                  <Input
                    value={raffleForm.banner_image_url}
                    onChange={(e) => setRaffleForm({ ...raffleForm, banner_image_url: e.target.value })}
                    placeholder="https://..."
                  />
                </div>
                <div>
                  <Label>Prize Image URL</Label>
                  <Input
                    value={raffleForm.prize_image_url}
                    onChange={(e) => setRaffleForm({ ...raffleForm, prize_image_url: e.target.value })}
                    placeholder="https://..."
                  />
                </div>
                <div>
                  <Label>Ticket Image URL</Label>
                  <Input
                    value={raffleForm.ticket_image_url}
                    onChange={(e) => setRaffleForm({ ...raffleForm, ticket_image_url: e.target.value })}
                    placeholder="https://..."
                  />
                </div>
              </div>
            </div>

            {/* Ticket NFT Configuration */}
            <div className="space-y-4">
              <h3 className="font-semibold flex items-center gap-2">
                <Ticket className="w-4 h-4" />
                Ticket NFT Configuration
              </h3>
              <div>
                <Label>NFT Collection Address *</Label>
                <Input
                  value={raffleForm.ticket_collection_address}
                  onChange={(e) => setRaffleForm({ ...raffleForm, ticket_collection_address: e.target.value })}
                  placeholder="0x..."
                  className="font-mono"
                />
              </div>
              <div>
                <Label>Collection Name</Label>
                <Input
                  value={raffleForm.ticket_collection_name}
                  onChange={(e) => setRaffleForm({ ...raffleForm, ticket_collection_name: e.target.value })}
                  placeholder="Golden Ticket NFT"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Mint Price (G Tokens)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={raffleForm.ticket_mint_price}
                    onChange={(e) => setRaffleForm({ ...raffleForm, ticket_mint_price: parseFloat(e.target.value) || 0 })}
                  />
                </div>
                <div>
                  <Label>Total NFTs Minted</Label>
                  <Input
                    type="number"
                    value={raffleForm.total_tickets_minted}
                    onChange={(e) => setRaffleForm({ ...raffleForm, total_tickets_minted: parseInt(e.target.value) || 0 })}
                  />
                </div>
              </div>
              <div className="bg-muted p-3 rounded-lg">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Prize Pool:</span>
                  <span className="text-lg font-bold text-lumio-primary">
                    {prizePool.toFixed(2)} G Tokens
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  = {raffleForm.ticket_mint_price} × {raffleForm.total_tickets_minted}
                </p>
              </div>
            </div>

            {/* External Links */}
            <div className="space-y-4">
              <h3 className="font-semibold">External Links</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Mint Link</Label>
                  <Input
                    value={raffleForm.mint_link}
                    onChange={(e) => setRaffleForm({ ...raffleForm, mint_link: e.target.value })}
                    placeholder="https://..."
                  />
                </div>
                <div>
                  <Label>Galxe Quest Link</Label>
                  <Input
                    value={raffleForm.galxe_quest_link}
                    onChange={(e) => setRaffleForm({ ...raffleForm, galxe_quest_link: e.target.value })}
                    placeholder="https://app.galxe.com/..."
                  />
                </div>
                <div>
                  <Label>Discord Link</Label>
                  <Input
                    value={raffleForm.discord_link}
                    onChange={(e) => setRaffleForm({ ...raffleForm, discord_link: e.target.value })}
                    placeholder="https://discord.gg/..."
                  />
                </div>
                <div>
                  <Label>Twitter Link</Label>
                  <Input
                    value={raffleForm.twitter_link}
                    onChange={(e) => setRaffleForm({ ...raffleForm, twitter_link: e.target.value })}
                    placeholder="https://x.com/..."
                  />
                </div>
              </div>
            </div>

            {/* Schedule */}
            <div className="space-y-4">
              <h3 className="font-semibold">Schedule & Status</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Start Date</Label>
                  <Input
                    type="datetime-local"
                    value={raffleForm.start_date}
                    onChange={(e) => setRaffleForm({ ...raffleForm, start_date: e.target.value })}
                  />
                </div>
                <div>
                  <Label>End Date</Label>
                  <Input
                    type="datetime-local"
                    value={raffleForm.end_date}
                    onChange={(e) => setRaffleForm({ ...raffleForm, end_date: e.target.value })}
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={raffleForm.is_featured}
                  onCheckedChange={(checked) => setRaffleForm({ ...raffleForm, is_featured: checked })}
                />
                <Label>Featured (show on main page)</Label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setShowRaffleDialog(false)}>
                Cancel
              </Button>
              <Button onClick={handleSubmitRaffle} disabled={createRaffle.isPending || updateRaffle.isPending}>
                {(createRaffle.isPending || updateRaffle.isPending) && (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                )}
                {isEditing ? 'Update' : 'Create'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Winners Dialog */}
      <Dialog open={showWinnerDialog} onOpenChange={setShowWinnerDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Winners - {selectedRaffle?.title}</DialogTitle>
            <DialogDescription>
              Prize Pool: {((selectedRaffle?.ticket_mint_price || 0) * (selectedRaffle?.total_tickets_minted || 0)).toFixed(2)} G
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* Add Winner Form */}
            <div className="border rounded-lg p-4 space-y-3">
              <h4 className="font-semibold">Add Winner</h4>
              <div>
                <Label>Winner Name * (Twitter/Discord)</Label>
                <Input
                  value={winnerForm.winner_name}
                  onChange={(e) => setWinnerForm({ ...winnerForm, winner_name: e.target.value })}
                  placeholder="@username or Discord#1234"
                />
              </div>
              <div>
                <Label>Wallet Address (optional)</Label>
                <Input
                  value={winnerForm.winner_wallet}
                  onChange={(e) => setWinnerForm({ ...winnerForm, winner_wallet: e.target.value })}
                  placeholder="0x..."
                  className="font-mono"
                />
              </div>
              <div>
                <Label>Prize Share (G Tokens)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={winnerForm.prize_share}
                  onChange={(e) => setWinnerForm({ ...winnerForm, prize_share: parseFloat(e.target.value) || 0 })}
                />
              </div>
              <Button onClick={handleAddWinner} disabled={addWinner.isPending} className="w-full">
                {addWinner.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Add Winner
              </Button>
            </div>

            {/* Winners List */}
            {winners && winners.length > 0 ? (
              <div className="space-y-2">
                <h4 className="font-semibold">Previous Winners</h4>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Prize Share</TableHead>
                      <TableHead>Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {winners.map((winner) => (
                      <TableRow key={winner.id}>
                        <TableCell className="font-medium">{winner.winner_name}</TableCell>
                        <TableCell>
                          {winner.prize_share ? `${winner.prize_share.toFixed(2)} G` : '-'}
                        </TableCell>
                        <TableCell>{format(new Date(winner.won_at), 'MMM d, yyyy')}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="text-center p-8">
                <Trophy className="w-12 h-12 mx-auto mb-4 text-muted-foreground/50" />
                <p className="text-muted-foreground">No winners added yet</p>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Entries Dialog */}
      <Dialog open={showEntriesDialog} onOpenChange={setShowEntriesDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Entries - {selectedRaffle?.title}</DialogTitle>
          </DialogHeader>

          {entries && entries.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Wallet</TableHead>
                  <TableHead className="text-right">Tickets</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {entries.map((entry: any) => (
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
    </Card>
  );
}

export default AdminRaffleManagerNew;
