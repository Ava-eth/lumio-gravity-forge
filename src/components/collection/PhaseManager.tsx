import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Layers, Plus, Loader2, Clock, Users, Coins, Edit, Pause, Play, 
  CheckCircle, XCircle, Calendar, AlertTriangle, RefreshCw, Upload, Trash2, Database, Link2
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useNFTCollectionV3, PhaseData, PhaseConfig } from "@/hooks/useNFTCollectionV3";
import { usePhaseAllowlist } from "@/hooks/usePhaseAllowlist";
import { formatEther, parseEther } from 'viem';
import { cn } from "@/lib/utils";

interface PhaseManagerProps {
  collectionAddress: string;
  currencySymbol?: string;
  chainId?: number;
  className?: string;
}

interface NewPhaseForm {
  name: string;
  price: string;
  maxPerWallet: string;
  maxSupply: string;
  startTime: string;
  endTime: string;
  allowlistOnly: boolean;
}

const DEFAULT_PHASE: NewPhaseForm = {
  name: "",
  price: "0",
  maxPerWallet: "5",
  maxSupply: "1000",
  startTime: "",
  endTime: "",
  allowlistOnly: false,
};

/**
 * Phase Management Component for V3 Collections
 * 
 * Allows collection owners to:
 * - View all existing phases
 * - Create new phases (OG, WL, Public, custom)
 * - Update phase settings
 * - Activate/deactivate phases
 * - Pause/unpause all minting
 * - Manage allowlists
 */
export function PhaseManager({ collectionAddress, currencySymbol = 'G', chainId, className }: PhaseManagerProps) {
  const { toast } = useToast();
  const [phases, setPhases] = useState<PhaseData[]>([]);
  const [isLoadingPhases, setIsLoadingPhases] = useState(false);
  const [showNewPhaseDialog, setShowNewPhaseDialog] = useState(false);
  const [newPhase, setNewPhase] = useState<NewPhaseForm>(DEFAULT_PHASE);
  const [showAllowlistDialog, setShowAllowlistDialog] = useState(false);
  const [selectedPhaseId, setSelectedPhaseId] = useState<number | null>(null);
  const [allowlistText, setAllowlistText] = useState("");
  const [syncMode, setSyncMode] = useState<'database' | 'blockchain'>('database');
  const [showEditPhaseDialog, setShowEditPhaseDialog] = useState(false);
  const [editPhase, setEditPhase] = useState<NewPhaseForm & { id: number } | null>(null);

  // Blockchain hooks for on-chain phase management
  const {
    isOwner,
    mintingPaused,
    globalMaxPerWallet,
    totalSupply,
    maxSupply,
    phaseCount,
    isLoading,
    isSuccess,
    createPhase,
    updatePhase,
    setPhaseActive,
    setAllowlist,
    setMintingPaused,
    setGlobalMaxPerWallet,
    getAllPhases,
    refetchAll,
  } = useNFTCollectionV3(collectionAddress, chainId);

  // Database hooks for allowlist management
  const {
    usePhaseAllowlistEntries,
    useAllowlistCount,
    bulkAddToAllowlist,
    isBulkAdding,
    removeFromAllowlist,
    isRemovingFromAllowlist,
    clearPhaseAllowlist,
    isClearingAllowlist,
    upsertPhase,
  } = usePhaseAllowlist(collectionAddress);

  // Get allowlist entries for selected phase
  const { data: allowlistEntries = [], isLoading: isLoadingAllowlist } = 
    usePhaseAllowlistEntries(selectedPhaseId ?? undefined);
  
  // Get allowlist count for selected phase
  const { data: allowlistCount = 0 } = useAllowlistCount(selectedPhaseId ?? undefined);

  // Load phases on mount and after successful transactions
  useEffect(() => {
    const loadPhases = async () => {
      if (!collectionAddress) return;
      setIsLoadingPhases(true);
      try {
        const loadedPhases = await getAllPhases();
        setPhases(loadedPhases);
      } catch (error) {
        console.error('Error loading phases:', error);
      } finally {
        setIsLoadingPhases(false);
      }
    };
    loadPhases();
  }, [collectionAddress, phaseCount]);

  // Refresh phases after successful transaction
  useEffect(() => {
    if (isSuccess) {
      const refreshPhases = async () => {
        refetchAll();
        const loadedPhases = await getAllPhases();
        setPhases(loadedPhases);
      };
      // Wait a moment for blockchain state to update
      setTimeout(refreshPhases, 2000);
    }
  }, [isSuccess]);

  const handleCreatePhase = async () => {
    if (!newPhase.name) {
      toast({
        title: "Missing phase name",
        description: "Please enter a name for the phase",
        variant: "destructive",
      });
      return;
    }

    // Convert start/end times to unix timestamps
    const startTime = newPhase.startTime ? Math.floor(new Date(newPhase.startTime).getTime() / 1000) : 0;
    const endTime = newPhase.endTime ? Math.floor(new Date(newPhase.endTime).getTime() / 1000) : 0;

    await createPhase({
      name: newPhase.name,
      price: newPhase.price,
      maxPerWallet: parseInt(newPhase.maxPerWallet) || 0,
      maxSupply: parseInt(newPhase.maxSupply) || 0,
      startTime,
      endTime,
      allowlistOnly: newPhase.allowlistOnly,
    });

    setShowNewPhaseDialog(false);
    setNewPhase(DEFAULT_PHASE);
  };

  const handleOpenEditPhase = (phase: PhaseData) => {
    // Convert timestamps to datetime-local format
    const formatDateTimeLocal = (timestamp: bigint) => {
      if (Number(timestamp) === 0) return "";
      const date = new Date(Number(timestamp) * 1000);
      return date.toISOString().slice(0, 16);
    };

    setEditPhase({
      id: phase.id,
      name: phase.name,
      price: formatEther(phase.price),
      maxPerWallet: String(Number(phase.maxPerWallet)),
      maxSupply: String(Number(phase.maxSupply)),
      startTime: formatDateTimeLocal(phase.startTime),
      endTime: formatDateTimeLocal(phase.endTime),
      allowlistOnly: phase.requiresAllowlist,
    });
    setShowEditPhaseDialog(true);
  };

  const handleUpdatePhase = async () => {
    if (!editPhase) return;

    // Convert start/end times to unix timestamps
    const startTime = editPhase.startTime ? Math.floor(new Date(editPhase.startTime).getTime() / 1000) : 0;
    const endTime = editPhase.endTime ? Math.floor(new Date(editPhase.endTime).getTime() / 1000) : 0;

    await updatePhase(editPhase.id, {
      name: editPhase.name,
      price: editPhase.price,
      maxPerWallet: parseInt(editPhase.maxPerWallet) || 0,
      maxSupply: parseInt(editPhase.maxSupply) || 0,
      startTime,
      endTime,
      allowlistOnly: editPhase.allowlistOnly,
    });

    setShowEditPhaseDialog(false);
    setEditPhase(null);
    
    toast({
      title: "Phase updated",
      description: "Phase settings have been updated on-chain",
    });
  };

  const handleAddAllowlist = async () => {
    if (selectedPhaseId === null) return;

    // Parse addresses from text (one per line or comma-separated)
    const addresses = allowlistText
      .split(/[\n,]/)
      .map(addr => addr.trim())
      .filter(addr => addr.startsWith('0x') && addr.length === 42);

    if (addresses.length === 0) {
      toast({
        title: "No valid addresses",
        description: "Please enter valid Ethereum addresses (0x...)",
        variant: "destructive",
      });
      return;
    }

    if (syncMode === 'database') {
      // Save to database (fast, for managing large lists)
      bulkAddToAllowlist({ phaseId: selectedPhaseId, addresses });
    } else {
      // Sync to blockchain (required for on-chain verification during mint)
      await setAllowlist(selectedPhaseId, addresses, true);
    }
    
    setShowAllowlistDialog(false);
    setAllowlistText("");
  };

  const handleSyncToBlockchain = async () => {
    if (selectedPhaseId === null || allowlistEntries.length === 0) return;
    
    // Get addresses from database and sync to blockchain
    const addresses = allowlistEntries.map(e => e.wallet_address);
    await setAllowlist(selectedPhaseId, addresses, true);
    
    toast({
      title: "Synced to blockchain",
      description: `${addresses.length} addresses synced on-chain for Phase ${selectedPhaseId}`,
    });
  };

  const handleRemoveFromAllowlist = (walletAddress: string) => {
    if (selectedPhaseId === null) return;
    removeFromAllowlist({ phaseId: selectedPhaseId, walletAddress });
  };

  const handleClearAllowlist = () => {
    if (selectedPhaseId === null) return;
    clearPhaseAllowlist(selectedPhaseId);
  };

  const formatDate = (timestamp: bigint) => {
    if (timestamp === BigInt(0)) return "Not set";
    const date = new Date(Number(timestamp) * 1000);
    return date.toLocaleString();
  };

  const getPhaseStatus = (phase: PhaseData) => {
    const now = Math.floor(Date.now() / 1000);
    const start = Number(phase.startTime);
    const end = Number(phase.endTime);

    if (!phase.isActive) return { label: "Inactive", color: "bg-gray-500" };
    if (start > 0 && now < start) return { label: "Scheduled", color: "bg-blue-500" };
    if (end > 0 && now > end) return { label: "Ended", color: "bg-red-500" };
    if (Number(phase.totalMinted) >= Number(phase.maxSupply) && Number(phase.maxSupply) > 0) {
      return { label: "Sold Out", color: "bg-orange-500" };
    }
    return { label: "Active", color: "bg-green-500" };
  };

  // Preset phase templates
  const applyPreset = (preset: 'og' | 'whitelist' | 'public') => {
    const presets = {
      og: {
        name: "OG Phase",
        price: "0",
        maxPerWallet: "2",
        maxSupply: "100",
      },
      whitelist: {
        name: "Whitelist",
        price: "10",
        maxPerWallet: "3",
        maxSupply: "500",
      },
      public: {
        name: "Public Mint",
        price: "50",
        maxPerWallet: "10",
        maxSupply: "0", // 0 = no limit (uses remaining supply)
      },
    };
    setNewPhase(prev => ({ ...prev, ...presets[preset] }));
  };

  if (!isOwner) {
    return null; // Only show to collection owner
  }

  return (
    <Card className={cn("w-full", className)}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Layers className="w-5 h-5" />
              Mint Phase Manager
            </CardTitle>
            <CardDescription>
              Configure multi-phase minting for your V3 collection
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetchAll()}
              disabled={isLoadingPhases}
            >
              <RefreshCw className={cn("w-4 h-4 mr-1", isLoadingPhases && "animate-spin")} />
              Refresh
            </Button>
            <Dialog open={showNewPhaseDialog} onOpenChange={setShowNewPhaseDialog}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="w-4 h-4 mr-1" />
                  New Phase
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>Create New Mint Phase</DialogTitle>
                  <DialogDescription>
                    Add a new mint phase with custom pricing, limits, and timing.
                  </DialogDescription>
                </DialogHeader>
                
                {/* Preset buttons */}
                <div className="flex gap-2 pb-2">
                  <Button variant="outline" size="sm" onClick={() => applyPreset('og')}>
                    🏆 OG Phase
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => applyPreset('whitelist')}>
                    📋 Whitelist
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => applyPreset('public')}>
                    🌐 Public
                  </Button>
                </div>

                <div className="grid gap-4 py-4">
                  <div className="space-y-2">
                    <Label>Phase Name</Label>
                    <Input
                      placeholder="e.g., OG Phase, Whitelist, Public Mint"
                      value={newPhase.name}
                      onChange={(e) => setNewPhase(prev => ({ ...prev, name: e.target.value }))}
                    />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Price ({currencySymbol})</Label>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={newPhase.price}
                        onChange={(e) => setNewPhase(prev => ({ ...prev, price: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Max Per Wallet</Label>
                      <Input
                        type="number"
                        min="0"
                        value={newPhase.maxPerWallet}
                        onChange={(e) => setNewPhase(prev => ({ ...prev, maxPerWallet: e.target.value }))}
                      />
                      <p className="text-xs text-muted-foreground">0 = unlimited</p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Phase Supply Limit</Label>
                    <Input
                      type="number"
                      min="0"
                      value={newPhase.maxSupply}
                      onChange={(e) => setNewPhase(prev => ({ ...prev, maxSupply: e.target.value }))}
                    />
                    <p className="text-xs text-muted-foreground">0 = use remaining collection supply</p>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Start Time (optional)</Label>
                      <Input
                        type="datetime-local"
                        value={newPhase.startTime}
                        onChange={(e) => setNewPhase(prev => ({ ...prev, startTime: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>End Time (optional)</Label>
                      <Input
                        type="datetime-local"
                        value={newPhase.endTime}
                        onChange={(e) => setNewPhase(prev => ({ ...prev, endTime: e.target.value }))}
                      />
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id="allowlistOnly"
                      checked={newPhase.allowlistOnly}
                      onChange={(e) => setNewPhase(prev => ({ ...prev, allowlistOnly: e.target.checked }))}
                      className="w-4 h-4 rounded border-gray-300"
                    />
                    <Label htmlFor="allowlistOnly" className="cursor-pointer">
                      Require Allowlist (only allowlisted addresses can mint)
                    </Label>
                  </div>
                </div>

                <DialogFooter>
                  <Button variant="outline" onClick={() => setShowNewPhaseDialog(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleCreatePhase} disabled={isLoading}>
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Creating...
                      </>
                    ) : (
                      "Create Phase"
                    )}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Global Controls */}
        <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Label className="font-medium">Global Minting Status</Label>
              <Badge variant={mintingPaused ? "destructive" : "default"}>
                {mintingPaused ? "Paused" : "Active"}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Supply: {totalSupply ?? 0} / {maxSupply ?? '∞'} • 
              Global Max: {globalMaxPerWallet ?? '∞'} per wallet •
              Phases: {phaseCount}
            </p>
          </div>
          <Button
            variant={mintingPaused ? "default" : "destructive"}
            size="sm"
            onClick={() => setMintingPaused(!mintingPaused)}
            disabled={isLoading}
          >
            {mintingPaused ? (
              <>
                <Play className="w-4 h-4 mr-1" /> Resume Minting
              </>
            ) : (
              <>
                <Pause className="w-4 h-4 mr-1" /> Pause All
              </>
            )}
          </Button>
        </div>

        {/* Phases List */}
        {isLoadingPhases ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin mr-2" />
            Loading phases...
          </div>
        ) : phases.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Layers className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p className="font-medium">No mint phases configured</p>
            <p className="text-sm mt-1">Create your first phase to enable minting</p>
          </div>
        ) : (
          <div className="space-y-4">
            {phases.map((phase) => {
              const status = getPhaseStatus(phase);
              return (
                <div
                  key={phase.id}
                  className="border rounded-lg p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Badge className={status.color}>{status.label}</Badge>
                      <h4 className="font-medium">{phase.name || `Phase ${phase.id}`}</h4>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedPhaseId(phase.id);
                          setShowAllowlistDialog(true);
                        }}
                      >
                        <Users className="w-4 h-4 mr-1" />
                        Allowlist
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenEditPhase(phase)}
                      >
                        <Edit className="w-4 h-4 mr-1" />
                        Edit
                      </Button>
                      <Button
                        variant={phase.isActive ? "destructive" : "default"}
                        size="sm"
                        onClick={() => setPhaseActive(phase.id, !phase.isActive)}
                        disabled={isLoading}
                      >
                        {phase.isActive ? (
                          <>
                            <XCircle className="w-4 h-4 mr-1" /> Deactivate
                          </>
                        ) : (
                          <>
                            <CheckCircle className="w-4 h-4 mr-1" /> Activate
                          </>
                        )}
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    <div className="flex items-center gap-2">
                      <Coins className="w-4 h-4 text-muted-foreground" />
                      <span>{formatEther(phase.price)}{currencySymbol} per mint</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-muted-foreground" />
                      <span>
                        {Number(phase.maxPerWallet) === 0 ? '∞' : Number(phase.maxPerWallet)} per wallet
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Layers className="w-4 h-4 text-muted-foreground" />
                      <span>
                        {Number(phase.totalMinted)} / {Number(phase.maxSupply) === 0 ? '∞' : Number(phase.maxSupply)} minted
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-muted-foreground" />
                      <span className="truncate">
                        {formatDate(phase.startTime)} - {formatDate(phase.endTime)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Allowlist Dialog - Enhanced with database support */}
        <Dialog open={showAllowlistDialog} onOpenChange={setShowAllowlistDialog}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Users className="w-5 h-5" />
                Manage Allowlist - Phase {selectedPhaseId}
              </DialogTitle>
              <DialogDescription>
                {phases.find(p => Number(p.id) === selectedPhaseId)?.name || `Phase ${selectedPhaseId}`} •{' '}
                {allowlistCount} addresses in database
              </DialogDescription>
            </DialogHeader>
            
            <Tabs defaultValue="add" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="add">Add Addresses</TabsTrigger>
                <TabsTrigger value="view">View Allowlist ({allowlistCount})</TabsTrigger>
              </TabsList>
              
              <TabsContent value="add" className="space-y-4">
                <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                  <div className="flex items-center gap-2">
                    <Label>Save to:</Label>
                    <div className="flex items-center gap-2">
                      <Button
                        variant={syncMode === 'database' ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setSyncMode('database')}
                      >
                        <Database className="w-4 h-4 mr-1" />
                        Database
                      </Button>
                      <Button
                        variant={syncMode === 'blockchain' ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setSyncMode('blockchain')}
                      >
                        <Link2 className="w-4 h-4 mr-1" />
                        Blockchain
                      </Button>
                    </div>
                  </div>
                </div>
                
                {syncMode === 'database' && (
                  <div className="text-xs text-muted-foreground p-2 bg-blue-500/10 rounded-lg">
                    💡 Database mode is faster for bulk uploads. Sync to blockchain when ready to enable minting.
                  </div>
                )}
                
                <Textarea
                  placeholder="0x123...&#10;0x456...&#10;0x789...&#10;&#10;Paste addresses, one per line or comma-separated"
                  rows={8}
                  value={allowlistText}
                  onChange={(e) => setAllowlistText(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  {allowlistText.split(/[\n,]/).filter(a => a.trim().startsWith('0x') && a.trim().length === 42).length} valid addresses detected
                </p>
                
                <div className="flex gap-2">
                  <Button 
                    onClick={handleAddAllowlist} 
                    disabled={isLoading || isBulkAdding}
                    className="flex-1"
                  >
                    {(isLoading || isBulkAdding) ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Adding...
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4 mr-2" />
                        Add to {syncMode === 'database' ? 'Database' : 'Blockchain'}
                      </>
                    )}
                  </Button>
                </div>
              </TabsContent>
              
              <TabsContent value="view" className="space-y-4">
                {/* Sync to blockchain button */}
                {allowlistCount > 0 && (
                  <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                    <span className="text-sm">{allowlistCount} addresses in database</span>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleSyncToBlockchain}
                        disabled={isLoading}
                      >
                        {isLoading ? (
                          <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                        ) : (
                          <Link2 className="w-4 h-4 mr-1" />
                        )}
                        Sync to Blockchain
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={handleClearAllowlist}
                        disabled={isClearingAllowlist}
                      >
                        {isClearingAllowlist ? (
                          <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                        ) : (
                          <Trash2 className="w-4 h-4 mr-1" />
                        )}
                        Clear All
                      </Button>
                    </div>
                  </div>
                )}
                
                {/* Allowlist entries */}
                {isLoadingAllowlist ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                  </div>
                ) : allowlistEntries.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Users className="w-12 h-12 mx-auto mb-2 opacity-50" />
                    <p>No addresses in allowlist</p>
                  </div>
                ) : (
                  <div className="max-h-[300px] overflow-y-auto space-y-1">
                    {allowlistEntries.map((entry) => (
                      <div 
                        key={entry.id}
                        className="flex items-center justify-between p-2 bg-muted/30 rounded text-sm font-mono"
                      >
                        <span className="truncate flex-1">
                          {entry.wallet_address.slice(0, 10)}...{entry.wallet_address.slice(-8)}
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 w-6 p-0 text-destructive hover:text-destructive"
                          onClick={() => handleRemoveFromAllowlist(entry.wallet_address)}
                          disabled={isRemovingFromAllowlist}
                        >
                          <XCircle className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>
            </Tabs>
            
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowAllowlistDialog(false)}>
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit Phase Dialog */}
        <Dialog open={showEditPhaseDialog} onOpenChange={setShowEditPhaseDialog}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Edit className="w-5 h-5" />
                Edit Phase
              </DialogTitle>
              <DialogDescription>
                Update phase settings. Changes will be saved on-chain.
              </DialogDescription>
            </DialogHeader>

            {editPhase && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Phase Name</Label>
                  <Input
                    value={editPhase.name}
                    onChange={(e) => setEditPhase(prev => prev ? { ...prev, name: e.target.value } : null)}
                    placeholder="e.g., OG Mint, Whitelist, Public"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Price ({currencySymbol})</Label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      value={editPhase.price}
                      onChange={(e) => setEditPhase(prev => prev ? { ...prev, price: e.target.value } : null)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Max Per Wallet</Label>
                    <Input
                      type="number"
                      min="0"
                      value={editPhase.maxPerWallet}
                      onChange={(e) => setEditPhase(prev => prev ? { ...prev, maxPerWallet: e.target.value } : null)}
                    />
                    <p className="text-xs text-muted-foreground">0 = unlimited</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Phase Supply Limit</Label>
                  <Input
                    type="number"
                    min="0"
                    value={editPhase.maxSupply}
                    onChange={(e) => setEditPhase(prev => prev ? { ...prev, maxSupply: e.target.value } : null)}
                  />
                  <p className="text-xs text-muted-foreground">0 = use remaining collection supply</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Start Time (optional)</Label>
                    <Input
                      type="datetime-local"
                      value={editPhase.startTime}
                      onChange={(e) => setEditPhase(prev => prev ? { ...prev, startTime: e.target.value } : null)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>End Time (optional)</Label>
                    <Input
                      type="datetime-local"
                      value={editPhase.endTime}
                      onChange={(e) => setEditPhase(prev => prev ? { ...prev, endTime: e.target.value } : null)}
                    />
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="editAllowlistOnly"
                    checked={editPhase.allowlistOnly}
                    onChange={(e) => setEditPhase(prev => prev ? { ...prev, allowlistOnly: e.target.checked } : null)}
                    className="w-4 h-4 rounded border-gray-300"
                  />
                  <Label htmlFor="editAllowlistOnly" className="cursor-pointer">
                    Require Allowlist (only allowlisted addresses can mint)
                  </Label>
                </div>
              </div>
            )}

            <DialogFooter>
              <Button variant="outline" onClick={() => setShowEditPhaseDialog(false)}>
                Cancel
              </Button>
              <Button onClick={handleUpdatePhase} disabled={isLoading}>
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Updating...
                  </>
                ) : (
                  "Update Phase"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}

export default PhaseManager;
