import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Slider } from '@/components/ui/slider';
import {
  Package,
  Plus,
  Trash2,
  Edit2,
  Loader2,
  Gift,
  Star,
  Sparkles,
  Coins,
  Zap,
  Settings,
  Link2,
  ClipboardCopy,
  Check,
  Clock,
  User,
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
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import { cn } from '@/lib/utils';

// Types - match actual DB schema
interface MysteryBox {
  id: string;
  name: string;
  description: string | null;
  lp_cost: number;
  theme_color: string | null;
  image_url: string | null;
  is_active: boolean;
  stock_limit: number | null;
  stock_remaining: number | null;
  priority: number;
  created_at: string;
  updated_at: string;
}

interface RewardPoolItem {
  id: string;
  name: string;
  description: string | null;
  reward_type: string;
  rarity: string;
  value_data: any;
  image_url: string | null;
  glow_color: string | null;
  is_active: boolean;
  stock_limit: number | null;
  stock_remaining: number | null;
  display_order: number;
}

interface BoxRewardWeight {
  id: string;
  box_id: string;
  reward_id: string;
  drop_weight: number;
  is_enabled: boolean;
  reward_pool?: RewardPoolItem;
}

interface FulfillmentQueueItem {
  id: string;
  created_at: string;
  user_wallet: string;
  purchase_id: string;
  reward_name: string;
  reward_type: string;
  value_data: any;
  status: string;
  fulfilled_by: string | null;
  fulfilled_at: string | null;
  fulfillment_notes: string | null;
  transaction_hash: string | null;
}

const RARITY_COLORS: Record<string, string> = {
  common: 'bg-gray-500/20 text-gray-400 border-gray-500/50',
  uncommon: 'bg-green-500/20 text-green-400 border-green-500/50',
  rare: 'bg-blue-500/20 text-blue-400 border-blue-500/50',
  epic: 'bg-purple-500/20 text-purple-400 border-purple-500/50',
  legendary: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/50',
};

const REWARD_TYPE_ICONS: Record<string, string> = {
  lp_boost: '⚡',
  lp_gain: '💎',
  g_token: '🪙',
  nft: '🖼️',
  mystery_box: '📦',
  merchandise: '👕',
  discord_role: '🎭',
  nothing: '💨',
};

const defaultBoxForm = {
  name: '',
  description: '',
  lp_cost: 300,
  theme_color: '#F97316',
  image_url: '',
  is_active: true,
  stock_limit: null as number | null,
  priority: 0,
};

const defaultRewardForm = {
  name: '',
  description: '',
  reward_type: 'lp_gain',
  rarity: 'common',
  value_data: '{"amount": 200}',
  image_url: '',
  glow_color: '#F97316',
  is_active: true,
  stock_limit: null as number | null,
  display_order: 0,
};

export function AdminMysteryBoxManagerV2() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [activeTab, setActiveTab] = useState('boxes');
  const [selectedBox, setSelectedBox] = useState<MysteryBox | null>(null);
  const [showBoxDialog, setShowBoxDialog] = useState(false);
  const [showRewardDialog, setShowRewardDialog] = useState(false);
  const [showWeightsDialog, setShowWeightsDialog] = useState(false);
  const [editingBox, setEditingBox] = useState<MysteryBox | null>(null);
  const [editingReward, setEditingReward] = useState<RewardPoolItem | null>(null);
  const [boxForm, setBoxForm] = useState(defaultBoxForm);
  const [rewardForm, setRewardForm] = useState(defaultRewardForm);

  // Fetch mystery boxes
  const { data: boxes, isLoading: boxesLoading } = useQuery({
    queryKey: ['admin-mystery-boxes'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('mystery_boxes')
        .select('*')
        .order('priority', { ascending: false });
      if (error) throw error;
      return data as MysteryBox[];
    },
  });

  // Fetch reward pool
  const { data: rewardPool, isLoading: rewardsLoading } = useQuery({
    queryKey: ['admin-reward-pool'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('reward_pool')
        .select('*')
        .order('rarity', { ascending: false });
      if (error) throw error;
      return data as RewardPoolItem[];
    },
  });

  // Fetch box reward weights for selected box
  const { data: boxWeights } = useQuery({
    queryKey: ['admin-box-weights', selectedBox?.id],
    queryFn: async () => {
      if (!selectedBox?.id) return [];
      const { data, error } = await supabase
        .from('box_reward_weights')
        .select('*, reward_pool(*)')
        .eq('box_id', selectedBox.id);
      if (error) throw error;
      return data as BoxRewardWeight[];
    },
    enabled: !!selectedBox?.id,
  });

  // Fetch fulfillment queue
  const { data: fulfillmentQueue, isLoading: fulfillmentLoading } = useQuery({
    queryKey: ['admin-fulfillment-queue'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('mystery_box_fulfillment_queue')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as FulfillmentQueueItem[];
    },
  });

  // Fulfill reward mutation
  const fulfillReward = useMutation({
    mutationFn: async ({ id, notes, txHash }: { id: string; notes?: string; txHash?: string }) => {
      const { data, error } = await (supabase as any).rpc('fulfill_mystery_box_reward', {
        p_admin_wallet: 'admin',
        p_fulfillment_id: id,
        p_transaction_hash: txHash || null,
        p_notes: notes || null,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-fulfillment-queue'] });
      toast({ title: 'Reward fulfilled!', description: 'The reward has been marked as completed.' });
    },
    onError: (error: any) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  // Box mutations
  const createBox = useMutation({
    mutationFn: async (form: typeof defaultBoxForm) => {
      const { data, error } = await supabase
        .from('mystery_boxes')
        .insert({
          name: form.name,
          description: form.description || null,
          lp_cost: form.lp_cost,
          theme_color: form.theme_color,
          image_url: form.image_url || null,
          is_active: form.is_active,
          stock_limit: form.stock_limit,
          stock_remaining: form.stock_limit,
          priority: form.priority,
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-mystery-boxes'] });
      toast({ title: '📦 Mystery Box created!' });
      setShowBoxDialog(false);
      setBoxForm(defaultBoxForm);
    },
  });

  const updateBox = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<MysteryBox> }) => {
      const { error } = await supabase
        .from('mystery_boxes')
        .update(updates)
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-mystery-boxes'] });
      toast({ title: 'Box updated!' });
      setShowBoxDialog(false);
      setEditingBox(null);
    },
  });

  const deleteBox = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('mystery_boxes').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-mystery-boxes'] });
      toast({ title: 'Box deleted' });
    },
  });

  // Reward pool mutations
  const createReward = useMutation({
    mutationFn: async (form: typeof defaultRewardForm) => {
      let valueData;
      try {
        valueData = JSON.parse(form.value_data);
      } catch {
        throw new Error('Invalid JSON in value_data');
      }

      const { data, error } = await supabase
        .from('reward_pool')
        .insert({
          name: form.name,
          description: form.description || null,
          reward_type: form.reward_type,
          rarity: form.rarity,
          value_data: valueData,
          image_url: form.image_url || null,
          glow_color: form.glow_color,
          is_active: form.is_active,
          stock_limit: form.stock_limit,
          stock_remaining: form.stock_limit,
          display_order: form.display_order,
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-reward-pool'] });
      toast({ title: '🎁 Reward added to pool!' });
      setShowRewardDialog(false);
      setRewardForm(defaultRewardForm);
    },
  });

  const updateReward = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: any }) => {
      const { error } = await supabase
        .from('reward_pool')
        .update(updates)
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-reward-pool'] });
      toast({ title: 'Reward updated!' });
      setShowRewardDialog(false);
      setEditingReward(null);
    },
  });

  const deleteReward = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('reward_pool').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-reward-pool'] });
      toast({ title: 'Reward deleted' });
    },
  });

  // Box weight mutations
  const updateWeight = useMutation({
    mutationFn: async ({ boxId, rewardId, weight, enabled }: { boxId: string; rewardId: string; weight: number; enabled: boolean }) => {
      // Upsert the weight
      const { error } = await supabase
        .from('box_reward_weights')
        .upsert({
          box_id: boxId,
          reward_id: rewardId,
          drop_weight: weight,
          is_enabled: enabled,
        }, { onConflict: 'box_id,reward_id' });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-box-weights', selectedBox?.id] });
    },
  });

  // Handlers
  const handleOpenBoxEdit = (box: MysteryBox) => {
    setEditingBox(box);
    setBoxForm({
      name: box.name,
      description: box.description || '',
      lp_cost: box.lp_cost,
      theme_color: box.theme_color || '#F97316',
      image_url: box.image_url || '',
      is_active: box.is_active,
      stock_limit: box.stock_limit,
      priority: box.priority,
    });
    setShowBoxDialog(true);
  };

  const handleOpenRewardEdit = (reward: RewardPoolItem) => {
    setEditingReward(reward);
    setRewardForm({
      name: reward.name,
      description: reward.description || '',
      reward_type: reward.reward_type,
      rarity: reward.rarity,
      value_data: JSON.stringify(reward.value_data, null, 2),
      image_url: reward.image_url || '',
      glow_color: reward.glow_color || '#F97316',
      is_active: reward.is_active,
      stock_limit: reward.stock_limit,
      display_order: reward.display_order,
    });
    setShowRewardDialog(true);
  };

  const handleSubmitBox = async () => {
    if (!boxForm.name) {
      toast({ title: 'Error', description: 'Name is required', variant: 'destructive' });
      return;
    }
    try {
      if (editingBox) {
        await updateBox.mutateAsync({
          id: editingBox.id,
          updates: {
            name: boxForm.name,
            description: boxForm.description || null,
            lp_cost: boxForm.lp_cost,
            theme_color: boxForm.theme_color,
            image_url: boxForm.image_url || null,
            is_active: boxForm.is_active,
            stock_limit: boxForm.stock_limit,
            priority: boxForm.priority,
          },
        });
      } else {
        await createBox.mutateAsync(boxForm);
      }
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    }
  };

  const handleSubmitReward = async () => {
    if (!rewardForm.name) {
      toast({ title: 'Error', description: 'Name is required', variant: 'destructive' });
      return;
    }
    try {
      let valueData;
      try {
        valueData = JSON.parse(rewardForm.value_data);
      } catch {
        toast({ title: 'Error', description: 'Invalid JSON in value data', variant: 'destructive' });
        return;
      }

      if (editingReward) {
        await updateReward.mutateAsync({
          id: editingReward.id,
          updates: {
            name: rewardForm.name,
            description: rewardForm.description || null,
            reward_type: rewardForm.reward_type,
            rarity: rewardForm.rarity,
            value_data: valueData,
            image_url: rewardForm.image_url || null,
            glow_color: rewardForm.glow_color,
            is_active: rewardForm.is_active,
            stock_limit: rewardForm.stock_limit,
            display_order: rewardForm.display_order,
          },
        });
      } else {
        await createReward.mutateAsync(rewardForm);
      }
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    }
  };

  const getWeightForReward = (rewardId: string) => {
    return boxWeights?.find(w => w.reward_id === rewardId);
  };

  return (
    <Card className="border-lumio-primary/20">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Package className="w-5 h-5 text-lumio-primary" />
          Mystery Box Manager V2
        </CardTitle>
        <CardDescription>
          Shared reward pool system • Configure boxes and link rewards with drop weights
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-4">
            <TabsTrigger value="boxes" className="gap-2">
              <Package className="w-4 h-4" />
              Boxes ({boxes?.length || 0})
            </TabsTrigger>
            <TabsTrigger value="rewards" className="gap-2">
              <Gift className="w-4 h-4" />
              Reward Pool ({rewardPool?.length || 0})
            </TabsTrigger>
            <TabsTrigger value="fulfillment" className="gap-2">
              <Clock className="w-4 h-4" />
              Fulfillment
            </TabsTrigger>
          </TabsList>

          {/* BOXES TAB */}
          <TabsContent value="boxes">
            <div className="flex justify-end mb-4">
              <Button
                onClick={() => {
                  setEditingBox(null);
                  setBoxForm(defaultBoxForm);
                  setShowBoxDialog(true);
                }}
                className="bg-lumio-primary hover:bg-lumio-primary/90"
              >
                <Plus className="w-4 h-4 mr-2" />
                New Box
              </Button>
            </div>

            {boxesLoading ? (
              <div className="flex justify-center p-8">
                <Loader2 className="w-8 h-8 animate-spin text-lumio-primary" />
              </div>
            ) : boxes && boxes.length > 0 ? (
              <div className="space-y-3">
                {boxes.map((box) => (
                  <div
                    key={box.id}
                    className="border border-border/50 rounded-lg p-4 bg-card/50 hover:bg-card/80 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-12 h-12 rounded-lg flex items-center justify-center text-2xl"
                          style={{ backgroundColor: box.theme_color + '20' }}
                        >
                          📦
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-bold">{box.name}</h3>
                            <Badge variant={box.is_active ? 'default' : 'secondary'}>
                              {box.is_active ? 'Active' : 'Inactive'}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-4 text-sm text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <Coins className="w-3 h-3" />
                              {box.lp_cost} LP
                            </span>
                            {box.stock_limit && (
                              <span>Stock: {box.stock_remaining}/{box.stock_limit}</span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSelectedBox(box);
                            setShowWeightsDialog(true);
                          }}
                        >
                          <Link2 className="w-4 h-4 mr-1" />
                          Rewards
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleOpenBoxEdit(box)}
                        >
                          <Edit2 className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            if (confirm('Delete this box?')) {
                              deleteBox.mutate(box.id);
                            }
                          }}
                          className="text-destructive"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center p-12 border border-dashed rounded-lg">
                <Package className="w-16 h-16 mx-auto mb-4 text-muted-foreground/30" />
                <p className="text-muted-foreground">No mystery boxes yet</p>
              </div>
            )}
          </TabsContent>

          {/* REWARDS TAB */}
          <TabsContent value="rewards">
            <div className="flex justify-end mb-4">
              <Button
                onClick={() => {
                  setEditingReward(null);
                  setRewardForm(defaultRewardForm);
                  setShowRewardDialog(true);
                }}
                className="bg-lumio-primary hover:bg-lumio-primary/90"
              >
                <Plus className="w-4 h-4 mr-2" />
                New Reward
              </Button>
            </div>

            {rewardsLoading ? (
              <div className="flex justify-center p-8">
                <Loader2 className="w-8 h-8 animate-spin text-lumio-primary" />
              </div>
            ) : rewardPool && rewardPool.length > 0 ? (
              <ScrollArea className="h-[500px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Reward</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Rarity</TableHead>
                      <TableHead>Value</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rewardPool.map((reward) => (
                      <TableRow key={reward.id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="text-lg">{REWARD_TYPE_ICONS[reward.reward_type] || '🎁'}</span>
                            <span className="font-medium">{reward.name}</span>
                          </div>
                        </TableCell>
                        <TableCell className="capitalize">{reward.reward_type.replace('_', ' ')}</TableCell>
                        <TableCell>
                          <Badge className={cn('capitalize', RARITY_COLORS[reward.rarity])}>
                            {reward.rarity}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-mono text-xs max-w-[150px] truncate">
                          {JSON.stringify(reward.value_data)}
                        </TableCell>
                        <TableCell>
                          <Badge variant={reward.is_active ? 'default' : 'secondary'}>
                            {reward.is_active ? 'Active' : 'Inactive'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleOpenRewardEdit(reward)}
                          >
                            <Edit2 className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              if (confirm('Delete this reward?')) {
                                deleteReward.mutate(reward.id);
                              }
                            }}
                            className="text-destructive"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            ) : (
              <div className="text-center p-12 border border-dashed rounded-lg">
                <Gift className="w-16 h-16 mx-auto mb-4 text-muted-foreground/30" />
                <p className="text-muted-foreground">No rewards in pool yet</p>
              </div>
            )}
          </TabsContent>

          {/* FULFILLMENT TAB */}
          <TabsContent value="fulfillment">
            {fulfillmentLoading ? (
              <div className="flex justify-center p-8">
                <Loader2 className="w-8 h-8 animate-spin text-lumio-primary" />
              </div>
            ) : fulfillmentQueue && fulfillmentQueue.length > 0 ? (
              <div className="space-y-3">
                {fulfillmentQueue.filter(item => item.status === 'pending').length > 0 && (
                  <div className="mb-4 p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
                    <p className="text-sm text-yellow-500">
                      <Clock className="w-4 h-4 inline mr-2" />
                      {fulfillmentQueue.filter(item => item.status === 'pending').length} pending rewards to fulfill
                    </p>
                  </div>
                )}
                {fulfillmentQueue.map((item) => (
                  <div
                    key={item.id}
                    className={cn(
                      "border rounded-lg p-4 transition-colors",
                      item.status === 'pending' ? 'border-yellow-500/50 bg-yellow-500/5' : 'border-border/50 bg-card/50'
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="text-2xl">
                          {REWARD_TYPE_ICONS[item.reward_type] || '🎁'}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold">{item.reward_name}</span>
                            <Badge variant={item.status === 'pending' ? 'outline' : 'default'} className={
                              item.status === 'completed' ? 'bg-green-500/20 text-green-500 border-green-500/50' :
                              item.status === 'pending' ? 'border-yellow-500/50 text-yellow-500' : ''
                            }>
                              {item.status}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-4 text-sm text-muted-foreground mt-1">
                            <span className="flex items-center gap-1">
                              <User className="w-3 h-3" />
                              {item.user_wallet.slice(0, 6)}...{item.user_wallet.slice(-4)}
                            </span>
                            {item.value_data?.amount && (
                              <span className="flex items-center gap-1">
                                <Coins className="w-3 h-3" />
                                {item.value_data.amount} {item.reward_type === 'g_token' ? 'G' : ''}
                              </span>
                            )}
                            <span>{new Date(item.created_at).toLocaleDateString()}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            navigator.clipboard.writeText(item.user_wallet);
                            toast({ title: 'Copied!', description: 'Wallet address copied to clipboard' });
                          }}
                        >
                          <ClipboardCopy className="w-4 h-4" />
                        </Button>
                        {item.status === 'pending' && (
                          <Button
                            size="sm"
                            onClick={() => {
                              if (confirm(`Mark "${item.reward_name}" for ${item.user_wallet.slice(0, 6)}... as fulfilled?`)) {
                                fulfillReward.mutate({ id: item.id });
                              }
                            }}
                            disabled={fulfillReward.isPending}
                            className="bg-green-600 hover:bg-green-700"
                          >
                            {fulfillReward.isPending ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <>
                                <Check className="w-4 h-4 mr-1" />
                                Fulfill
                              </>
                            )}
                          </Button>
                        )}
                      </div>
                    </div>
                    {item.fulfilled_at && (
                      <div className="mt-2 pt-2 border-t border-border/30 text-xs text-muted-foreground">
                        Fulfilled on {new Date(item.fulfilled_at).toLocaleString()}
                        {item.transaction_hash && (
                          <span className="ml-2">| TX: {item.transaction_hash.slice(0, 10)}...</span>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center p-12 border border-dashed rounded-lg">
                <Check className="w-16 h-16 mx-auto mb-4 text-green-500/30" />
                <p className="text-muted-foreground">No pending fulfillments</p>
                <p className="text-sm text-muted-foreground/60 mt-1">
                  LP rewards are auto-credited. G Tokens and NFTs will appear here.
                </p>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>

      {/* BOX DIALOG */}
      <Dialog open={showBoxDialog} onOpenChange={setShowBoxDialog}>
        <DialogContent className="max-w-lg max-h-[90vh] flex flex-col">
          <DialogHeader className="flex-shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <Package className="w-5 h-5 text-lumio-primary" />
              {editingBox ? 'Edit Box' : 'Create Mystery Box'}
            </DialogTitle>
          </DialogHeader>

          <ScrollArea className="flex-1 pr-4 -mr-4">
            <div className="space-y-4 pb-4">
              <div>
                <Label>Name *</Label>
                <Input
                  value={boxForm.name}
                  onChange={(e) => setBoxForm({ ...boxForm, name: e.target.value })}
                  placeholder="Bronze Box"
                />
              </div>
              <div>
                <Label>Description</Label>
                <Textarea
                  value={boxForm.description}
                  onChange={(e) => setBoxForm({ ...boxForm, description: e.target.value })}
                  placeholder="Entry-level mystery box..."
                  rows={2}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>LP Cost</Label>
                  <Input
                    type="number"
                    value={boxForm.lp_cost}
                    onChange={(e) => setBoxForm({ ...boxForm, lp_cost: parseInt(e.target.value) || 0 })}
                  />
                </div>
                <div>
                  <Label>Theme Color</Label>
                  <Input
                    type="color"
                    value={boxForm.theme_color}
                    onChange={(e) => setBoxForm({ ...boxForm, theme_color: e.target.value })}
                    className="h-10"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Priority (higher = first)</Label>
                  <Input
                    type="number"
                    value={boxForm.priority}
                    onChange={(e) => setBoxForm({ ...boxForm, priority: parseInt(e.target.value) || 0 })}
                  />
                </div>
                <div>
                  <Label>Stock Limit (empty = unlimited)</Label>
                  <Input
                    type="number"
                    value={boxForm.stock_limit || ''}
                    onChange={(e) => setBoxForm({ ...boxForm, stock_limit: e.target.value ? parseInt(e.target.value) : null })}
                    placeholder="Unlimited"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between">
                <Label>Active</Label>
                <Switch
                  checked={boxForm.is_active}
                  onCheckedChange={(checked) => setBoxForm({ ...boxForm, is_active: checked })}
                />
              </div>
            </div>
          </ScrollArea>

          <div className="flex justify-end gap-2 pt-4 border-t flex-shrink-0">
            <Button variant="outline" onClick={() => setShowBoxDialog(false)}>Cancel</Button>
            <Button
              onClick={handleSubmitBox}
              disabled={createBox.isPending || updateBox.isPending}
              className="bg-lumio-primary"
            >
              {(createBox.isPending || updateBox.isPending) && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editingBox ? 'Update' : 'Create'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* REWARD DIALOG */}
      <Dialog open={showRewardDialog} onOpenChange={setShowRewardDialog}>
        <DialogContent className="max-w-lg max-h-[90vh] flex flex-col">
          <DialogHeader className="flex-shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <Gift className="w-5 h-5 text-lumio-primary" />
              {editingReward ? 'Edit Reward' : 'Add Reward to Pool'}
            </DialogTitle>
          </DialogHeader>

          <ScrollArea className="flex-1 pr-4 -mr-4">
            <div className="space-y-4 pb-4">
              <div>
                <Label>Name *</Label>
                <Input
                  value={rewardForm.name}
                  onChange={(e) => setRewardForm({ ...rewardForm, name: e.target.value })}
                  placeholder="500 LP"
                />
              </div>
              <div>
                <Label>Description</Label>
                <Textarea
                  value={rewardForm.description}
                  onChange={(e) => setRewardForm({ ...rewardForm, description: e.target.value })}
                  rows={2}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Type</Label>
                  <Select
                    value={rewardForm.reward_type}
                    onValueChange={(v) => setRewardForm({ ...rewardForm, reward_type: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="lp_gain">💎 LP Gain</SelectItem>
                      <SelectItem value="lp_boost">⚡ LP Boost</SelectItem>
                      <SelectItem value="g_token">🪙 G Token</SelectItem>
                      <SelectItem value="nft">🖼️ NFT</SelectItem>
                      <SelectItem value="mystery_box">📦 Mystery Box</SelectItem>
                      <SelectItem value="merchandise">👕 Merchandise</SelectItem>
                      <SelectItem value="discord_role">🎭 Discord Role</SelectItem>
                      <SelectItem value="nothing">💨 Nothing</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Rarity</Label>
                  <Select
                    value={rewardForm.rarity}
                    onValueChange={(v) => setRewardForm({ ...rewardForm, rarity: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="common">Common</SelectItem>
                      <SelectItem value="uncommon">Uncommon</SelectItem>
                      <SelectItem value="rare">Rare</SelectItem>
                      <SelectItem value="epic">Epic</SelectItem>
                      <SelectItem value="legendary">Legendary</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label>Value Data (JSON)</Label>
                <Textarea
                  value={rewardForm.value_data}
                  onChange={(e) => setRewardForm({ ...rewardForm, value_data: e.target.value })}
                  placeholder='{"amount": 200}'
                  rows={3}
                  className="font-mono text-sm"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  {rewardForm.reward_type === 'lp_gain' && 'Format: {"amount": 200}'}
                  {rewardForm.reward_type === 'lp_boost' && 'Format: {"multiplier": 2, "duration_days": 7}'}
                  {rewardForm.reward_type === 'g_token' && 'Format: {"amount": 5}'}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Glow Color</Label>
                  <Input
                    type="color"
                    value={rewardForm.glow_color}
                    onChange={(e) => setRewardForm({ ...rewardForm, glow_color: e.target.value })}
                    className="h-10"
                  />
                </div>
                <div>
                  <Label>Stock (empty = unlimited)</Label>
                  <Input
                    type="number"
                    value={rewardForm.stock_limit || ''}
                    onChange={(e) => setRewardForm({ ...rewardForm, stock_limit: e.target.value ? parseInt(e.target.value) : null })}
                  />
                </div>
              </div>
              <div className="flex items-center justify-between">
                <Label>Active</Label>
                <Switch
                  checked={rewardForm.is_active}
                  onCheckedChange={(checked) => setRewardForm({ ...rewardForm, is_active: checked })}
                />
              </div>
            </div>
          </ScrollArea>

          <div className="flex justify-end gap-2 pt-4 border-t flex-shrink-0">
            <Button variant="outline" onClick={() => setShowRewardDialog(false)}>Cancel</Button>
            <Button
              onClick={handleSubmitReward}
              disabled={createReward.isPending || updateReward.isPending}
              className="bg-lumio-primary"
            >
              {(createReward.isPending || updateReward.isPending) && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editingReward ? 'Update' : 'Add to Pool'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* WEIGHTS DIALOG */}
      <Dialog open={showWeightsDialog} onOpenChange={setShowWeightsDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
          <DialogHeader className="flex-shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <Settings className="w-5 h-5 text-lumio-primary" />
              Configure Rewards for "{selectedBox?.name}"
            </DialogTitle>
            <DialogDescription>
              Set drop weights for each reward. Higher weight = more likely to drop.
            </DialogDescription>
          </DialogHeader>

          <ScrollArea className="flex-1">
            {rewardPool && rewardPool.length > 0 ? (
              <div className="space-y-3 pr-4">
                {rewardPool.map((reward) => {
                  const weight = getWeightForReward(reward.id);
                  const currentWeight = weight?.drop_weight ?? 0;
                  const isEnabled = weight?.is_enabled ?? false;

                  return (
                    <div
                      key={reward.id}
                      className={cn(
                        "border rounded-lg p-3 transition-colors",
                        isEnabled ? "border-lumio-primary/30 bg-lumio-primary/5" : "border-border/50 opacity-60"
                      )}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-lg">{REWARD_TYPE_ICONS[reward.reward_type]}</span>
                          <span className="font-medium">{reward.name}</span>
                          <Badge className={cn('text-xs', RARITY_COLORS[reward.rarity])}>
                            {reward.rarity}
                          </Badge>
                        </div>
                        <Switch
                          checked={isEnabled}
                          onCheckedChange={(checked) => {
                            updateWeight.mutate({
                              boxId: selectedBox!.id,
                              rewardId: reward.id,
                              weight: currentWeight || 10,
                              enabled: checked,
                            });
                          }}
                        />
                      </div>
                      {isEnabled && (
                        <div className="flex items-center gap-4">
                          <span className="text-sm text-muted-foreground w-16">Weight:</span>
                          <Slider
                            value={[currentWeight]}
                            onValueChange={([value]) => {
                              updateWeight.mutate({
                                boxId: selectedBox!.id,
                                rewardId: reward.id,
                                weight: value,
                                enabled: true,
                              });
                            }}
                            max={100}
                            step={1}
                            className="flex-1"
                          />
                          <span className="font-mono text-sm w-12 text-right">{currentWeight}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center p-8">
                <Gift className="w-12 h-12 mx-auto mb-4 text-muted-foreground/30" />
                <p className="text-muted-foreground">Add rewards to the pool first</p>
              </div>
            )}
          </ScrollArea>

          <div className="flex justify-end pt-4 border-t flex-shrink-0">
            <Button onClick={() => setShowWeightsDialog(false)}>Done</Button>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

export default AdminMysteryBoxManagerV2;
