import { useState } from 'react';
import { 
  Diamond, 
  Plus, 
  Pencil, 
  Power, 
  PowerOff, 
  Loader2, 
  Clock, 
  Users, 
  Globe,
  AlertCircle,
  CheckCircle2,
  Trash2,
  RefreshCw,
  Medal,
  Shield,
  Trophy,
  Crown
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { useWallet } from '@/hooks/useWallet';
import { 
  useLPClaimsAdmin, 
  LPClaimSystemAdmin, 
  CreateSystemParams,
  UpdateSystemParams 
} from '@/hooks/useLPClaimsAdmin';
import { useBadgeLPClaims } from '@/hooks/useBadgeLPClaims';
import { supabase } from '@/integrations/supabase/client';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';

// Default Discord channel IDs (can be customized)
const DEFAULT_CHANNEL_ID = '1234567890123456789';
const DEFAULT_LOG_CHANNEL_ID = '9876543210987654321';

interface SystemFormData {
  button_text: string;
  points_amount: string;
  interval_type: 'hours' | 'days';
  interval_value: string;
  cooldown_type: 'per-user' | 'global';
  channel_id: string;
  log_channel_id: string;
}

const defaultFormData: SystemFormData = {
  button_text: 'Claim Daily LP',
  points_amount: '5',
  interval_type: 'days',
  interval_value: '1',
  cooldown_type: 'global',
  channel_id: DEFAULT_CHANNEL_ID,
  log_channel_id: DEFAULT_LOG_CHANNEL_ID,
};

function CreateSystemDialog({ 
  onSubmit, 
  isLoading 
}: { 
  onSubmit: (data: CreateSystemParams) => Promise<void>;
  isLoading: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState<SystemFormData>(defaultFormData);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    await onSubmit({
      button_text: formData.button_text,
      points_amount: parseInt(formData.points_amount),
      interval_type: formData.interval_type,
      interval_value: parseInt(formData.interval_value),
      cooldown_type: formData.cooldown_type,
      channel_id: formData.channel_id,
      log_channel_id: formData.log_channel_id,
    });
    
    setOpen(false);
    setFormData(defaultFormData);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2">
          <Plus className="w-4 h-4" />
          Create Claim System
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Create New LP Claim System</DialogTitle>
            <DialogDescription>
              Set up a new LP reward claim system. This will sync with Discord.
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="button_text">Button Text</Label>
              <Input
                id="button_text"
                value={formData.button_text}
                onChange={(e) => setFormData({ ...formData, button_text: e.target.value })}
                placeholder="Claim Daily LP"
                maxLength={80}
                required
              />
              <p className="text-xs text-muted-foreground">Max 80 characters</p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="points_amount">LP Amount</Label>
                <Input
                  id="points_amount"
                  type="number"
                  min="1"
                  max="10000"
                  value={formData.points_amount}
                  onChange={(e) => setFormData({ ...formData, points_amount: e.target.value })}
                  required
                />
              </div>
              
              <div className="grid gap-2">
                <Label htmlFor="interval_value">Interval</Label>
                <div className="flex gap-2">
                  <Input
                    id="interval_value"
                    type="number"
                    min="1"
                    max="365"
                    value={formData.interval_value}
                    onChange={(e) => setFormData({ ...formData, interval_value: e.target.value })}
                    className="w-20"
                    required
                  />
                  <Select
                    value={formData.interval_type}
                    onValueChange={(v) => setFormData({ ...formData, interval_type: v as 'hours' | 'days' })}
                  >
                    <SelectTrigger className="flex-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="hours">Hours</SelectItem>
                      <SelectItem value="days">Days</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div className="grid gap-2">
              <Label>Cooldown Type</Label>
              <Select
                value={formData.cooldown_type}
                onValueChange={(v) => setFormData({ ...formData, cooldown_type: v as 'per-user' | 'global' })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="per-user">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4" />
                      Per User
                    </div>
                  </SelectItem>
                  <SelectItem value="global">
                    <div className="flex items-center gap-2">
                      <Globe className="w-4 h-4" />
                      Global Period
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {formData.cooldown_type === 'per-user' 
                  ? 'Each user has their own cooldown timer'
                  : 'All users share the same claim period window'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="channel_id">Discord Channel ID</Label>
                <Input
                  id="channel_id"
                  value={formData.channel_id}
                  onChange={(e) => setFormData({ ...formData, channel_id: e.target.value })}
                  placeholder="Channel ID"
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="log_channel_id">Log Channel ID</Label>
                <Input
                  id="log_channel_id"
                  value={formData.log_channel_id}
                  onChange={(e) => setFormData({ ...formData, log_channel_id: e.target.value })}
                  placeholder="Log Channel ID"
                  required
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Creating...
                </>
              ) : (
                'Create System'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditSystemDialog({ 
  system,
  onSubmit, 
  isLoading 
}: { 
  system: LPClaimSystemAdmin;
  onSubmit: (systemId: number, data: UpdateSystemParams) => Promise<void>;
  isLoading: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState<SystemFormData>({
    button_text: system.button_text,
    points_amount: system.points_amount.toString(),
    interval_type: system.interval_type,
    interval_value: system.interval_value.toString(),
    cooldown_type: system.cooldown_type,
    channel_id: system.channel_id,
    log_channel_id: system.log_channel_id,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    await onSubmit(system.id, {
      button_text: formData.button_text,
      points_amount: parseInt(formData.points_amount),
      interval_type: formData.interval_type,
      interval_value: parseInt(formData.interval_value),
      cooldown_type: formData.cooldown_type,
      channel_id: formData.channel_id,
      log_channel_id: formData.log_channel_id,
    });
    
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon">
          <Pencil className="w-4 h-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Edit Claim System #{system.id}</DialogTitle>
            <DialogDescription>
              Update the LP claim system settings.
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="edit_button_text">Button Text</Label>
              <Input
                id="edit_button_text"
                value={formData.button_text}
                onChange={(e) => setFormData({ ...formData, button_text: e.target.value })}
                maxLength={80}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="edit_points_amount">LP Amount</Label>
                <Input
                  id="edit_points_amount"
                  type="number"
                  min="1"
                  max="10000"
                  value={formData.points_amount}
                  onChange={(e) => setFormData({ ...formData, points_amount: e.target.value })}
                  required
                />
              </div>
              
              <div className="grid gap-2">
                <Label htmlFor="edit_interval_value">Interval</Label>
                <div className="flex gap-2">
                  <Input
                    id="edit_interval_value"
                    type="number"
                    min="1"
                    max="365"
                    value={formData.interval_value}
                    onChange={(e) => setFormData({ ...formData, interval_value: e.target.value })}
                    className="w-20"
                    required
                  />
                  <Select
                    value={formData.interval_type}
                    onValueChange={(v) => setFormData({ ...formData, interval_type: v as 'hours' | 'days' })}
                  >
                    <SelectTrigger className="flex-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="hours">Hours</SelectItem>
                      <SelectItem value="days">Days</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div className="grid gap-2">
              <Label>Cooldown Type</Label>
              <Select
                value={formData.cooldown_type}
                onValueChange={(v) => setFormData({ ...formData, cooldown_type: v as 'per-user' | 'global' })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="per-user">Per User</SelectItem>
                  <SelectItem value="global">Global Period</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="edit_channel_id">Discord Channel ID</Label>
                <Input
                  id="edit_channel_id"
                  value={formData.channel_id}
                  onChange={(e) => setFormData({ ...formData, channel_id: e.target.value })}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit_log_channel_id">Log Channel ID</Label>
                <Input
                  id="edit_log_channel_id"
                  value={formData.log_channel_id}
                  onChange={(e) => setFormData({ ...formData, log_channel_id: e.target.value })}
                  required
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                'Save Changes'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AdminLPClaims() {
  const { toast } = useToast();
  const { address } = useWallet();
  const {
    systems,
    isLoading,
    error,
    refetch,
    createSystem,
    updateSystem,
    disableSystem,
    enableSystem,
    isCreating,
    isUpdating,
    isDisabling,
  } = useLPClaimsAdmin(address);

  const handleCreate = async (params: CreateSystemParams) => {
    try {
      await createSystem(params);
      toast({
        title: 'System Created',
        description: `LP claim system "${params.button_text}" created successfully.`,
      });
    } catch (error: any) {
      toast({
        title: 'Failed to Create System',
        description: error.message || 'An error occurred',
        variant: 'destructive',
      });
      throw error;
    }
  };

  const handleUpdate = async (systemId: number, params: UpdateSystemParams) => {
    try {
      await updateSystem(systemId, params);
      toast({
        title: 'System Updated',
        description: 'LP claim system updated successfully.',
      });
    } catch (error: any) {
      toast({
        title: 'Failed to Update System',
        description: error.message || 'An error occurred',
        variant: 'destructive',
      });
      throw error;
    }
  };

  const handleToggleEnabled = async (system: LPClaimSystemAdmin) => {
    try {
      if (system.enabled) {
        await disableSystem(system.id);
        toast({
          title: 'System Disabled',
          description: `"${system.button_text}" has been disabled.`,
        });
      } else {
        await enableSystem(system.id);
        toast({
          title: 'System Enabled',
          description: `"${system.button_text}" has been re-enabled.`,
        });
      }
    } catch (error: any) {
      toast({
        title: 'Failed to Toggle System',
        description: error.message || 'An error occurred',
        variant: 'destructive',
      });
    }
  };

  if (!address) {
    return (
      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          Please connect your wallet to manage LP claim systems.
        </AlertDescription>
      </Alert>
    );
  }

  if (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const isPermissionError = errorMessage.includes('admin') || errorMessage.includes('permission') || errorMessage.includes('Forbidden');
    
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          {isPermissionError ? (
            <>
              <strong>Permission Denied:</strong> Your wallet must be linked to Discord and have admin 
              permissions in the Lumio Discord server to manage LP claim systems.
            </>
          ) : (
            <>Failed to load LP claim systems: {errorMessage}</>
          )}
        </AlertDescription>
      </Alert>
    );
  }

  const enabledSystems = systems.filter(s => s.enabled);
  const disabledSystems = systems.filter(s => !s.enabled);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold flex items-center gap-3">
            <Diamond className="w-8 h-8 text-cyan-500" />
            LP Claims Management
          </h2>
          <p className="text-muted-foreground mt-1">
            Configure LP reward claim systems that sync with Discord
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => refetch()}>
            <RefreshCw className={cn("w-4 h-4", isLoading && "animate-spin")} />
          </Button>
          <CreateSystemDialog onSubmit={handleCreate} isLoading={isCreating} />
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Active Systems</p>
                <p className="text-2xl font-bold mt-1">{enabledSystems.length}</p>
              </div>
              <CheckCircle2 className="w-8 h-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Disabled Systems</p>
                <p className="text-2xl font-bold mt-1">{disabledSystems.length}</p>
              </div>
              <PowerOff className="w-8 h-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total LP/Day (Active)</p>
                <p className="text-2xl font-bold mt-1">
                  {enabledSystems
                    .filter(s => s.interval_type === 'days' && s.interval_value === 1)
                    .reduce((sum, s) => sum + s.points_amount, 0)} LP
                </p>
              </div>
              <Diamond className="w-8 h-8 text-cyan-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Systems Table */}
      <Card>
        <CardHeader>
          <CardTitle>All Claim Systems</CardTitle>
          <CardDescription>
            Manage LP reward systems. Changes sync with Discord automatically.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
          ) : systems.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Diamond className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>No LP claim systems configured yet.</p>
              <p className="text-sm mt-1">Create your first system to get started.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[60px]">ID</TableHead>
                  <TableHead>Button Text</TableHead>
                  <TableHead>Reward</TableHead>
                  <TableHead>Interval</TableHead>
                  <TableHead>Cooldown</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {systems.map((system) => (
                  <TableRow 
                    key={system.id} 
                    className={cn(!system.enabled && "opacity-50")}
                  >
                    <TableCell className="font-mono text-sm">#{system.id}</TableCell>
                    <TableCell className="font-medium">{system.button_text}</TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="gap-1">
                        <Diamond className="w-3 h-3" />
                        {system.points_amount} LP
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 text-sm">
                        <Clock className="w-3 h-3 text-muted-foreground" />
                        {system.interval_value} {system.interval_type}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="gap-1">
                        {system.cooldown_type === 'per-user' ? (
                          <><Users className="w-3 h-3" /> Per User</>
                        ) : (
                          <><Globe className="w-3 h-3" /> Global</>
                        )}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={system.enabled}
                          onCheckedChange={() => handleToggleEnabled(system)}
                          disabled={isUpdating || isDisabling}
                        />
                        <span className={cn(
                          "text-sm",
                          system.enabled ? "text-green-600" : "text-muted-foreground"
                        )}>
                          {system.enabled ? 'Active' : 'Disabled'}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <EditSystemDialog
                          system={system}
                          onSubmit={handleUpdate}
                          isLoading={isUpdating}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Info Card */}
      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          <strong>Discord Integration:</strong> LP claim systems are synced with the Lumio Discord bot. 
          Users can claim rewards from both the marketplace and Discord, with shared cooldowns.
          Make sure to use valid Discord channel IDs for the claim button and logging.
        </AlertDescription>
      </Alert>
      
      {/* Badge Bonuses Section */}
      <BadgeLPSection />
    </div>
  );
}

// Badge LP Bonus Management Component
function BadgeLPSection() {
  const { toast } = useToast();
  const { data: badgeClaims, isLoading, refetch } = useBadgeLPClaims();
  const [updating, setUpdating] = useState<number | null>(null);

  const badgeIcons: Record<string, any> = {
    Bronze: Medal,
    Silver: Shield,
    Gold: Trophy,
    Platinum: Crown,
  };

  const badgeColors: Record<string, string> = {
    Bronze: 'text-amber-600',
    Silver: 'text-slate-400',
    Gold: 'text-yellow-600',
    Platinum: 'text-purple-600',
  };

  const handleToggle = async (claim: any) => {
    setUpdating(claim.id);
    try {
      const { data, error } = await (supabase
        .from('badge_lp_claim_systems') as any)
        .update({ enabled: !claim.enabled, updated_at: new Date().toISOString() })
        .eq('id', claim.id)
        .select();

      if (error) throw error;
      if (!data?.length) throw new Error('Update blocked - check admin permissions');

      toast({
        title: 'Success',
        description: `${claim.tier_name} bonus ${!claim.enabled ? 'enabled' : 'disabled'}`,
      });
      
      await refetch();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to update',
        variant: 'destructive',
      });
    } finally {
      setUpdating(null);
    }
  };

  const handleUpdateAmount = async (claim: any, newAmount: number) => {
    if (newAmount < 1 || newAmount > 100) return;
    
    setUpdating(claim.id);
    try {
      const { data, error } = await (supabase
        .from('badge_lp_claim_systems') as any)
        .update({ points_amount: newAmount, updated_at: new Date().toISOString() })
        .eq('id', claim.id)
        .select();

      if (error) throw error;
      if (!data?.length) throw new Error('Update blocked - check admin permissions');

      toast({
        title: 'Success',
        description: `${claim.tier_name} bonus updated to ${newAmount} LP`,
      });
      
      await refetch();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to update',
        variant: 'destructive',
      });
    } finally {
      setUpdating(null);
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Medal className="w-5 h-5 text-cyan-500" />
          <div>
            <CardTitle>Badge Holder Bonuses</CardTitle>
            <CardDescription className="mt-1">
              Additional LP claims for NFT badge holders. Sync with Discord bot automatically.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {/* Stats */}
          <div className="grid grid-cols-3 gap-4">
            <div className="p-4 rounded-lg bg-muted/50">
              <div className="text-2xl font-bold">{badgeClaims?.filter(c => c.enabled).length || 0}</div>
              <div className="text-sm text-muted-foreground">Active</div>
            </div>
            <div className="p-4 rounded-lg bg-muted/50">
              <div className="text-2xl font-bold">{badgeClaims?.length || 0}</div>
              <div className="text-sm text-muted-foreground">Total Tiers</div>
            </div>
            <div className="p-4 rounded-lg bg-muted/50">
              <div className="text-2xl font-bold">
                {Math.max(...(badgeClaims?.map(c => c.lp_amount) || [0]))} LP
              </div>
              <div className="text-sm text-muted-foreground">Max Bonus</div>
            </div>
          </div>

          {/* Table */}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Badge Tier</TableHead>
                <TableHead>LP Bonus</TableHead>
                <TableHead>Cooldown</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {badgeClaims?.map((claim) => {
                const Icon = badgeIcons[claim.tier_name];
                const color = badgeColors[claim.tier_name];
                return (
                  <TableRow key={claim.id} className={cn(!claim.enabled && 'opacity-60')}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {Icon && <Icon className={cn('w-5 h-5', color)} />}
                        <span className="font-medium">{claim.tier_name}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          value={claim.lp_amount}
                          onChange={(e) => {
                            const val = parseInt(e.target.value);
                            if (!isNaN(val)) handleUpdateAmount(claim, val);
                          }}
                          className="w-20 h-8"
                          disabled={updating === claim.id}
                          min={1}
                          max={100}
                        />
                        <span className="text-sm text-muted-foreground">LP</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 text-sm">
                        <Clock className="w-3 h-3" />
                        {claim.cooldown_hours}h
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={claim.enabled}
                          onCheckedChange={() => handleToggle(claim)}
                          disabled={updating === claim.id}
                        />
                        <span className={cn(
                          'text-sm',
                          claim.enabled ? 'text-green-600' : 'text-muted-foreground'
                        )}>
                          {claim.enabled ? 'Active' : 'Disabled'}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant={claim.enabled ? 'default' : 'outline'}>
                        {claim.button_label}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          {/* Info */}
          <Alert>
            <Medal className="h-4 w-4" />
            <AlertDescription>
              <strong>How it works:</strong> Users with honor badges see additional claim buttons. 
              LP is awarded via Discord bot API when claimed. Cooldowns are independent from regular claims.
            </AlertDescription>
          </Alert>
        </div>
      </CardContent>
    </Card>
  );
}

export default AdminLPClaims;
