import { useState } from 'react';
import {
  Diamond,
  Plus,
  RefreshCw,
  Loader2,
  Clock,
  AlertCircle,
  Pencil,
  Trash2,
  Sparkles,
  Image as ImageIcon,
  ExternalLink,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useWallet } from '@/hooks/useWallet';
import {
  useNFTClaimsAdmin,
  NFTClaimSystemAdmin,
  CreateNFTClaimSystemParams,
  UpdateNFTClaimSystemParams,
} from '@/hooks/useNFTClaimsAdmin';
import { cn } from '@/lib/utils';
import { Link } from 'react-router-dom';

// Default form data
interface SystemFormData {
  collection: string;
  collection_name: string;
  points: string;
  interval: 'hourly' | 'daily' | 'weekly' | 'custom';
  interval_value: string;
}

const defaultFormData: SystemFormData = {
  collection: '',
  collection_name: '',
  points: '50',
  interval: 'daily',
  interval_value: '24',
};

// Shorten address helper
function shortenAddress(address: string): string {
  if (!address) return '';
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

// Get interval hours based on type
function getIntervalHours(interval: string, value: number): number {
  switch (interval) {
    case 'hourly':
      return 1;
    case 'daily':
      return 24;
    case 'weekly':
      return 168;
    case 'custom':
      return value;
    default:
      return 24;
  }
}

// Format interval for display
function formatInterval(interval: string, value: number): string {
  switch (interval) {
    case 'hourly':
      return 'Every hour';
    case 'daily':
      return 'Daily';
    case 'weekly':
      return 'Weekly';
    case 'custom':
      return `Every ${value}h`;
    default:
      return interval;
  }
}

// Create System Dialog
function CreateSystemDialog({
  onSubmit,
  isLoading,
}: {
  onSubmit: (data: CreateNFTClaimSystemParams) => Promise<void>;
  isLoading: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState<SystemFormData>(defaultFormData);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.collection.startsWith('0x') || formData.collection.length !== 42) {
      return;
    }

    await onSubmit({
      collection: formData.collection.toLowerCase(),
      collection_name: formData.collection_name || undefined,
      points: parseInt(formData.points, 10),
      interval: formData.interval,
      interval_value:
        formData.interval === 'custom' ? parseInt(formData.interval_value, 10) : undefined,
    });

    setFormData(defaultFormData);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2">
          <Plus className="w-4 h-4" />
          Add Collection
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Create NFT Holder Bonus</DialogTitle>
            <DialogDescription>
              Set up LP rewards for users who minted NFTs from a specific collection.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="collection">Collection Address *</Label>
              <Input
                id="collection"
                value={formData.collection}
                onChange={(e) => setFormData({ ...formData, collection: e.target.value })}
                placeholder="0x..."
                pattern="^0x[a-fA-F0-9]{40}$"
                required
              />
              <p className="text-xs text-muted-foreground">
                Contract address of the NFT collection
              </p>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="collection_name">Collection Name (Optional)</Label>
              <Input
                id="collection_name"
                value={formData.collection_name}
                onChange={(e) => setFormData({ ...formData, collection_name: e.target.value })}
                placeholder="e.g., Lumio Genesis"
                maxLength={50}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="points">LP Amount</Label>
                <Input
                  id="points"
                  type="number"
                  min="1"
                  max="10000"
                  value={formData.points}
                  onChange={(e) => setFormData({ ...formData, points: e.target.value })}
                  required
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="interval">Cooldown</Label>
                <Select
                  value={formData.interval}
                  onValueChange={(value: 'hourly' | 'daily' | 'weekly' | 'custom') =>
                    setFormData({ ...formData, interval: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="hourly">Hourly</SelectItem>
                    <SelectItem value="daily">Daily</SelectItem>
                    <SelectItem value="weekly">Weekly</SelectItem>
                    <SelectItem value="custom">Custom</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {formData.interval === 'custom' && (
              <div className="grid gap-2">
                <Label htmlFor="interval_value">Custom Interval (hours)</Label>
                <Input
                  id="interval_value"
                  type="number"
                  min="1"
                  max="720"
                  value={formData.interval_value}
                  onChange={(e) => setFormData({ ...formData, interval_value: e.target.value })}
                  required
                />
              </div>
            )}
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

// Edit System Dialog
function EditSystemDialog({
  system,
  onSubmit,
  isLoading,
}: {
  system: NFTClaimSystemAdmin;
  onSubmit: (systemId: number, data: UpdateNFTClaimSystemParams) => Promise<void>;
  isLoading: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState<SystemFormData>({
    collection: system.collection,
    collection_name: system.collection_name || '',
    points: String(system.points),
    interval: system.interval,
    interval_value: String(system.intervalValue),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    await onSubmit(system.id, {
      collection_name: formData.collection_name || undefined,
      points: parseInt(formData.points, 10),
      interval: formData.interval,
      interval_value:
        formData.interval === 'custom' ? parseInt(formData.interval_value, 10) : undefined,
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
            <DialogTitle>Edit NFT Holder Bonus</DialogTitle>
            <DialogDescription>
              Update the configuration for this collection's LP rewards.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Collection</Label>
              <div className="flex items-center gap-2 p-2 bg-muted rounded-md">
                <ImageIcon className="w-4 h-4 text-muted-foreground" />
                <code className="text-sm">{shortenAddress(system.collection)}</code>
                <Link
                  to={`/collection/${system.collection}`}
                  className="ml-auto text-cyan-400 hover:underline"
                  target="_blank"
                >
                  <ExternalLink className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="edit_collection_name">Collection Name</Label>
              <Input
                id="edit_collection_name"
                value={formData.collection_name}
                onChange={(e) => setFormData({ ...formData, collection_name: e.target.value })}
                placeholder="e.g., Lumio Genesis"
                maxLength={50}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="edit_points">LP Amount</Label>
                <Input
                  id="edit_points"
                  type="number"
                  min="1"
                  max="10000"
                  value={formData.points}
                  onChange={(e) => setFormData({ ...formData, points: e.target.value })}
                  required
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="edit_interval">Cooldown</Label>
                <Select
                  value={formData.interval}
                  onValueChange={(value: 'hourly' | 'daily' | 'weekly' | 'custom') =>
                    setFormData({ ...formData, interval: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="hourly">Hourly</SelectItem>
                    <SelectItem value="daily">Daily</SelectItem>
                    <SelectItem value="weekly">Weekly</SelectItem>
                    <SelectItem value="custom">Custom</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {formData.interval === 'custom' && (
              <div className="grid gap-2">
                <Label htmlFor="edit_interval_value">Custom Interval (hours)</Label>
                <Input
                  id="edit_interval_value"
                  type="number"
                  min="1"
                  max="720"
                  value={formData.interval_value}
                  onChange={(e) => setFormData({ ...formData, interval_value: e.target.value })}
                  required
                />
              </div>
            )}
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

// Main Admin Component
export function AdminNFTClaims() {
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
  } = useNFTClaimsAdmin(address);

  const handleCreate = async (params: CreateNFTClaimSystemParams) => {
    try {
      await createSystem(params);
      toast({
        title: 'System Created',
        description: `NFT holder bonus for collection ${shortenAddress(params.collection)} created successfully.`,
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

  const handleUpdate = async (systemId: number, params: UpdateNFTClaimSystemParams) => {
    try {
      await updateSystem(systemId, params);
      toast({
        title: 'System Updated',
        description: 'NFT holder bonus configuration updated successfully.',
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

  const handleToggleEnabled = async (system: NFTClaimSystemAdmin) => {
    try {
      if (system.enabled !== false) {
        await disableSystem(system.id);
        toast({
          title: 'System Disabled',
          description: `NFT holder bonus for ${system.collection_name || shortenAddress(system.collection)} has been disabled.`,
        });
      } else {
        await enableSystem(system.id);
        toast({
          title: 'System Enabled',
          description: `NFT holder bonus for ${system.collection_name || shortenAddress(system.collection)} has been enabled.`,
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
          Please connect your wallet to manage NFT claim systems.
        </AlertDescription>
      </Alert>
    );
  }

  if (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const isPermissionError =
      errorMessage.includes('admin') ||
      errorMessage.includes('permission') ||
      errorMessage.includes('Forbidden');

    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          {isPermissionError ? (
            <>
              <strong>Permission Denied:</strong> Your wallet must be linked to Discord and have
              admin permissions in the Lumio Discord server to manage NFT claim systems.
            </>
          ) : (
            <>Failed to load NFT claim systems: {errorMessage}</>
          )}
        </AlertDescription>
      </Alert>
    );
  }

  const enabledSystems = systems.filter((s) => s.enabled !== false);
  const disabledSystems = systems.filter((s) => s.enabled === false);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold flex items-center gap-3">
            <Sparkles className="w-8 h-8 text-amber-500" />
            NFT Holder Bonuses
          </h2>
          <p className="text-muted-foreground mt-1">
            Configure LP rewards for users who minted NFTs from specific collections
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => refetch()}>
            <RefreshCw className={cn('w-4 h-4', isLoading && 'animate-spin')} />
          </Button>
          <CreateSystemDialog onSubmit={handleCreate} isLoading={isCreating} />
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Active Systems</p>
                <p className="text-2xl font-bold mt-1">{enabledSystems.length}</p>
              </div>
              <Sparkles className="w-8 h-8 text-amber-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Collections</p>
                <p className="text-2xl font-bold mt-1">{systems.length}</p>
              </div>
              <ImageIcon className="w-8 h-8 text-purple-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Max LP/Day (Active)</p>
                <p className="text-2xl font-bold mt-1">
                  {enabledSystems
                    .filter((s) => s.interval === 'daily')
                    .reduce((sum, s) => sum + s.points, 0)}{' '}
                  LP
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
          <CardTitle>All NFT Holder Bonuses</CardTitle>
          <CardDescription>
            Users must have minted (not bought) an NFT from these collections to claim rewards.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
          ) : systems.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Sparkles className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>No NFT holder bonuses configured yet.</p>
              <p className="text-sm mt-1">Add your first collection to get started.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[60px]">ID</TableHead>
                  <TableHead>Collection</TableHead>
                  <TableHead>Reward</TableHead>
                  <TableHead>Cooldown</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {systems.map((system) => (
                  <TableRow key={system.id} className={cn(system.enabled === false && 'opacity-50')}>
                    <TableCell className="font-mono text-sm">#{system.id}</TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium">
                          {system.collection_name || shortenAddress(system.collection)}
                        </span>
                        <Link
                          to={`/collection/${system.collection}`}
                          className="text-xs text-cyan-400 hover:underline flex items-center gap-1"
                        >
                          {shortenAddress(system.collection)}
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="gap-1">
                        <Diamond className="w-3 h-3" />
                        {system.points} LP
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 text-sm">
                        <Clock className="w-3 h-3 text-muted-foreground" />
                        {formatInterval(system.interval, system.intervalValue)}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={system.enabled !== false}
                          onCheckedChange={() => handleToggleEnabled(system)}
                          disabled={isUpdating || isDisabling}
                        />
                        <span
                          className={cn(
                            'text-sm',
                            system.enabled !== false ? 'text-green-600' : 'text-muted-foreground'
                          )}
                        >
                          {system.enabled !== false ? 'Active' : 'Disabled'}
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
          <strong>Mint-Based Verification:</strong> Only users who have minted an NFT from the
          collection can claim rewards. Buying or receiving NFTs via transfer does not count. This
          is sybil-resistant and rewards genuine minters.
        </AlertDescription>
      </Alert>
    </div>
  );
}
