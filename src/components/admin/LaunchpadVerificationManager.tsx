import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { 
  CheckCircle, 
  XCircle, 
  Loader2, 
  ExternalLink, 
  Search,
  Shield,
  ShieldOff,
  Rocket,
  Users,
  Calendar,
  RefreshCw,
  EyeOff,
  Eye
} from 'lucide-react';
import { format } from 'date-fns';
import { Link } from 'react-router-dom';
import { usePublicClient } from 'wagmi';
import { LAUNCHPAD_FACTORY_ADDRESS, LAUNCHPAD_FACTORY_ABI } from '@/hooks/useLaunchpadFactory';
import { gravityChain, monadChain } from '@/config/chains';
import { MONAD_CONTRACTS } from '@/config/contracts';
import { formatEther } from 'viem';
interface LaunchpadProject {
  id: string;
  token_name: string;
  token_symbol: string;
  token_address: string | null;
  creator_wallet: string;
  status: string;
  mode: string;
  is_verified: boolean;
  is_featured: boolean;
  raised_amount: number;
  hard_cap: number;
  participants_count: number;
  start_time: string | null;
  end_time: string | null;
  created_at: string;
  chain_project_id?: number;
  factory_address?: string;
  _previous_status?: string; // stored in token_description prefix when hidden
}

export function LaunchpadVerificationManager() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const publicClient = usePublicClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'live' | 'ended'>('all');
  const [verificationFilter, setVerificationFilter] = useState<'all' | 'verified' | 'unverified'>('all');
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [hideDialogProject, setHideDialogProject] = useState<LaunchpadProject | null>(null);
  const [hideReason, setHideReason] = useState('');

  // Fetch launchpad projects
  const { data: projects = [], isLoading, refetch } = useQuery({
    queryKey: ['admin-launchpad-projects', statusFilter, verificationFilter, searchQuery],
    queryFn: async () => {
      let query = supabase
        .from('launchpad_projects')
        .select('*')
        .order('created_at', { ascending: false });

      if (statusFilter !== 'all') {
        query = query.eq('status', statusFilter);
      }

      if (verificationFilter === 'verified') {
        query = query.eq('is_verified', true);
      } else if (verificationFilter === 'unverified') {
        query = query.eq('is_verified', false);
      }

      if (searchQuery) {
        query = query.or(`token_name.ilike.%${searchQuery}%,token_symbol.ilike.%${searchQuery}%,creator_wallet.ilike.%${searchQuery}%`);
      }

      const { data, error } = await query.limit(100);

      if (error) throw error;
      return data as LaunchpadProject[];
    }
  });

  // Toggle verification status
  const toggleVerification = async (project: LaunchpadProject) => {
    try {
      const newStatus = !project.is_verified;
      
      const { error } = await supabase
        .from('launchpad_projects')
        .update({ 
          is_verified: newStatus,
          updated_at: new Date().toISOString()
        })
        .eq('id', project.id)
        .select();

      if (error) throw error;

      toast({
        title: newStatus ? "Project Verified" : "Verification Removed",
        description: `${project.token_name} (${project.token_symbol}) has been ${newStatus ? 'verified' : 'unverified'}.`,
      });

      queryClient.invalidateQueries({ queryKey: ['admin-launchpad-projects'] });
      queryClient.invalidateQueries({ queryKey: ['launchpad'] });
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message || "Failed to update verification status",
        variant: "destructive",
      });
    }
  };

  // Toggle featured status
  const toggleFeatured = async (project: LaunchpadProject) => {
    try {
      const newStatus = !project.is_featured;
      
      const { error } = await supabase
        .from('launchpad_projects')
        .update({ 
          is_featured: newStatus,
          updated_at: new Date().toISOString()
        })
        .eq('id', project.id)
        .select();

      if (error) throw error;

      toast({
        title: newStatus ? "Project Featured" : "Feature Removed",
        description: `${project.token_name} is ${newStatus ? 'now' : 'no longer'} featured.`,
      });

      queryClient.invalidateQueries({ queryKey: ['admin-launchpad-projects'] });
      queryClient.invalidateQueries({ queryKey: ['launchpad'] });
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message || "Failed to update featured status",
        variant: "destructive",
      });
    }
  };

  // Hide/unhide project using status field
  const toggleHideProject = async (project: LaunchpadProject, reason?: string) => {
    try {
      const isCurrentlyHidden = project.status === 'hidden';
      
      if (isCurrentlyHidden) {
        // Unhide: restore to 'pending' (normalizeProjectStatus will handle live/upcoming)
        const { error } = await supabase
          .from('launchpad_projects')
          .update({ 
            status: 'pending',
            updated_at: new Date().toISOString(),
          })
          .eq('id', project.id);

        if (error) throw error;
      } else {
        // Hide: set status to 'hidden'
        const { error } = await supabase
          .from('launchpad_projects')
          .update({ 
            status: 'hidden',
            updated_at: new Date().toISOString(),
          })
          .eq('id', project.id);

        if (error) throw error;
      }

      toast({
        title: isCurrentlyHidden ? "Project Unhidden" : "Project Hidden",
        description: `${project.token_name} is ${isCurrentlyHidden ? 'now visible' : 'hidden from public view'}. ${!isCurrentlyHidden && reason ? `Reason: ${reason}` : ''}`,
      });

      queryClient.invalidateQueries({ queryKey: ['admin-launchpad-projects'] });
      queryClient.invalidateQueries({ queryKey: ['launchpad'] });
      setHideDialogProject(null);
      setHideReason('');
    } catch (err: any) {
      toast({
        title: "Error",
        description: err.message || "Failed to update hidden status",
        variant: "destructive",
      });
    }
  };

  const syncRaisedAmount = async (project: LaunchpadProject) => {
    if (!publicClient || !project.chain_project_id) {
      toast({
        title: "Cannot Sync",
        description: "No chain project ID available for this project.",
        variant: "destructive",
      });
      return;
    }

    setSyncingId(project.id);
    try {
      const readAddress = (project as any).factory_address || LAUNCHPAD_FACTORY_ADDRESS;
      const readChainId = readAddress === MONAD_CONTRACTS.LAUNCHPAD ? monadChain.id : gravityChain.id;
      const data = await publicClient.readContract({
        address: readAddress,
        abi: LAUNCHPAD_FACTORY_ABI as any,
        functionName: 'projects',
        args: [BigInt(project.chain_project_id)],
      } as any);

      const result = data as any;
      const totalRaised = Number(formatEther(result[5]));
      const participants = Number(result[6]);

      const { error } = await supabase
        .from('launchpad_projects')
        .update({
          raised_amount: totalRaised,
          participants_count: participants,
          updated_at: new Date().toISOString(),
        })
        .eq('id', project.id);

      if (error) throw error;

      toast({
        title: "Synced",
        description: `${project.token_name}: ${totalRaised.toFixed(2)} G raised, ${participants} participants`,
      });

      queryClient.invalidateQueries({ queryKey: ['admin-launchpad-projects'] });
      queryClient.invalidateQueries({ queryKey: ['launchpad'] });
    } catch (err: any) {
      toast({
        title: "Sync Failed",
        description: err.message || "Failed to sync on-chain data",
        variant: "destructive",
      });
    } finally {
      setSyncingId(null);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'live':
        return <Badge className="bg-green-500/20 text-green-400">Live</Badge>;
      case 'upcoming':
        return <Badge className="bg-blue-500/20 text-blue-400">Upcoming</Badge>;
      case 'ended':
        return <Badge className="bg-gray-500/20 text-gray-400">Ended</Badge>;
      case 'cancelled':
        return <Badge className="bg-red-500/20 text-red-400">Cancelled</Badge>;
      case 'hidden':
        return <Badge className="bg-red-500/20 text-red-400">🚫 Hidden</Badge>;
      default:
        return <Badge className="bg-yellow-500/20 text-yellow-400">{status}</Badge>;
    }
  };

  const formatAddress = (address: string) => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  return (
    <>
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Shield className="h-5 w-5" />
          Launchpad Project Verification
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name, symbol, or creator..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <Tabs value={statusFilter} onValueChange={(v) => setStatusFilter(v as any)}>
            <TabsList>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="pending">Pending</TabsTrigger>
              <TabsTrigger value="live">Live</TabsTrigger>
              <TabsTrigger value="ended">Ended</TabsTrigger>
            </TabsList>
          </Tabs>
          <Tabs value={verificationFilter} onValueChange={(v) => setVerificationFilter(v as any)}>
            <TabsList>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="unverified">Unverified</TabsTrigger>
              <TabsTrigger value="verified">Verified</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div className="p-4 rounded-lg bg-muted/50">
            <p className="text-sm text-muted-foreground">Total Projects</p>
            <p className="text-2xl font-bold">{projects.length}</p>
          </div>
          <div className="p-4 rounded-lg bg-muted/50">
            <p className="text-sm text-muted-foreground">Verified</p>
            <p className="text-2xl font-bold text-green-500">
              {projects.filter(p => p.is_verified).length}
            </p>
          </div>
          <div className="p-4 rounded-lg bg-muted/50">
            <p className="text-sm text-muted-foreground">Unverified</p>
            <p className="text-2xl font-bold text-yellow-500">
              {projects.filter(p => !p.is_verified).length}
            </p>
          </div>
          <div className="p-4 rounded-lg bg-muted/50">
            <p className="text-sm text-muted-foreground">Featured</p>
            <p className="text-2xl font-bold text-primary">
              {projects.filter(p => p.is_featured).length}
            </p>
          </div>
          <div className="p-4 rounded-lg bg-muted/50">
            <p className="text-sm text-muted-foreground">Hidden</p>
            <p className="text-2xl font-bold text-red-500">
              {projects.filter(p => p.status === 'hidden').length}
            </p>
          </div>
        </div>

        {/* Table */}
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : projects.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            No projects found matching your filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Project</TableHead>
                  <TableHead>Creator</TableHead>
                  <TableHead>Mode</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Visibility</TableHead>
                  <TableHead>Raised</TableHead>
                  <TableHead>Chain ID</TableHead>
                  <TableHead>Verification</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {projects.map((project) => (
                  <TableRow key={project.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Rocket className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="font-medium">{project.token_name}</p>
                          <p className="text-sm text-muted-foreground">${project.token_symbol}</p>
                        </div>
                        {project.is_featured && (
                          <Badge variant="secondary" className="ml-2">Featured</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <a 
                        href={`https://explorer.gravity.xyz/address/${project.creator_wallet}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:underline flex items-center gap-1"
                      >
                        {formatAddress(project.creator_wallet)}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{project.mode}</Badge>
                    </TableCell>
                    <TableCell>{getStatusBadge(project.status)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Users className="h-3 w-3 text-muted-foreground" />
                        <span className="text-sm">
                          {project.raised_amount?.toFixed(2) || '0'} / {project.hard_cap?.toFixed(2) || '0'} G
                        </span>
                        {project.chain_project_id != null && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-5 w-5 ml-1"
                            onClick={() => syncRaisedAmount(project)}
                            disabled={syncingId === project.id}
                            title="Sync from on-chain"
                          >
                            <RefreshCw className={`h-3 w-3 ${syncingId === project.id ? 'animate-spin' : ''}`} />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {project.chain_project_id !== undefined ? (
                        <Badge variant="outline">#{project.chain_project_id}</Badge>
                      ) : (
                        <span className="text-muted-foreground text-sm">N/A</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {project.is_verified ? (
                        <Badge className="bg-green-500/20 text-green-400">
                          <CheckCircle className="h-3 w-3 mr-1" />
                          Verified
                        </Badge>
                      ) : (
                        <Badge className="bg-yellow-500/20 text-yellow-400">
                          <XCircle className="h-3 w-3 mr-1" />
                          Unverified
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {project.status === 'hidden' ? (
                        <Badge className="bg-red-500/20 text-red-400">
                          <EyeOff className="h-3 w-3 mr-1" />
                          Hidden
                        </Badge>
                      ) : (
                        <Badge className="bg-green-500/20 text-green-400">
                          <Eye className="h-3 w-3 mr-1" />
                          Visible
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant={project.is_verified ? "outline" : "default"}
                          onClick={() => toggleVerification(project)}
                        >
                          {project.is_verified ? (
                            <>
                              <ShieldOff className="h-4 w-4 mr-1" />
                              Unverify
                            </>
                          ) : (
                            <>
                              <Shield className="h-4 w-4 mr-1" />
                              Verify
                            </>
                          )}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => toggleFeatured(project)}
                        >
                          {project.is_featured ? 'Unfeature' : 'Feature'}
                        </Button>
                        <Button
                          size="sm"
                          variant={project.status === 'hidden' ? "default" : "destructive"}
                          onClick={() => {
                            if (project.status === 'hidden') {
                              toggleHideProject(project);
                            } else {
                              setHideDialogProject(project);
                              setHideReason('');
                            }
                          }}
                        >
                          {project.status === 'hidden' ? (
                            <>
                              <Eye className="h-4 w-4 mr-1" />
                              Unhide
                            </>
                          ) : (
                            <>
                              <EyeOff className="h-4 w-4 mr-1" />
                              Hide
                            </>
                          )}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          asChild
                        >
                          <Link to={`/launchpad/project/${project.id}`}>
                            View
                          </Link>
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>

    {/* Hide Confirmation Dialog */}
    <Dialog open={!!hideDialogProject} onOpenChange={(open) => { if (!open) setHideDialogProject(null); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Hide Project: {hideDialogProject?.token_name}</DialogTitle>
          <DialogDescription>
            This will hide the project from public view. Users will not be able to see or contribute to it. Provide a reason for transparency.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <label className="text-sm font-medium">Reason for hiding</label>
          <Textarea
            placeholder="e.g. Community violation, suspected scam, terms of service breach..."
            value={hideReason}
            onChange={(e) => setHideReason(e.target.value)}
            rows={3}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setHideDialogProject(null)}>
            Cancel
          </Button>
          <Button 
            variant="destructive" 
            onClick={() => hideDialogProject && toggleHideProject(hideDialogProject, hideReason)}
            disabled={!hideReason.trim()}
          >
            <EyeOff className="h-4 w-4 mr-1" />
            Hide Project
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
}

export default LaunchpadVerificationManager;
