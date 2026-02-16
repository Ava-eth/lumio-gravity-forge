import { useState, useRef, useCallback, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { useToast } from '@/hooks/use-toast';
import { useWallet } from '@/hooks/useWallet';
import { 
  Trash2, Upload, UserPlus, Loader2, Shield, FileUp, AlertCircle, 
  CheckCircle2, Search, Copy, Download, Users, ChevronRight, Link2, Database,
  Layers, Plus
} from 'lucide-react';
import { useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { isAddress } from 'viem';
import { cn } from '@/lib/utils';
import { useNFTCollectionV3, PhaseData } from '@/hooks/useNFTCollectionV3';
import { usePhaseAllowlist } from '@/hooks/usePhaseAllowlist';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

// =============================================
// TYPES
// =============================================
interface PhaseWhitelistManagerProps {
  contractAddress: string;
  contractName: string;
}

// =============================================
// HELPER FUNCTIONS
// =============================================
function parseAddresses(text: string): { valid: string[]; invalid: string[] } {
  const lines = text.split(/[\n,]/);
  const valid: string[] = [];
  const invalid: string[] = [];

  for (const line of lines) {
    const addr = line.trim();
    if (!addr || addr.toLowerCase() === 'address' || addr.toLowerCase() === 'wallet_address') {
      continue;
    }
    if (/^0x[a-fA-F0-9]{40}$/i.test(addr)) {
      const normalized = addr.toLowerCase();
      if (!valid.includes(normalized)) {
        valid.push(normalized);
      }
    } else if (addr.length > 0) {
      invalid.push(addr);
    }
  }

  return { valid, invalid };
}

// =============================================
// PHASE ALLOWLIST CARD COMPONENT
// =============================================
function PhaseAllowlistCard({ 
  phase, 
  contractAddress 
}: { 
  phase: PhaseData; 
  contractAddress: string;
}) {
  const { toast } = useToast();
  const { address } = useWallet();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [showDialog, setShowDialog] = useState(false);
  const [addressInput, setAddressInput] = useState('');
  const [syncMode, setSyncMode] = useState<'database' | 'blockchain'>('database');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAddresses, setSelectedAddresses] = useState<Set<string>>(new Set());

  // Use the parent hook to get access to inner hooks and mutations
  const phaseId = Number(phase.id);
  const {
    usePhaseAllowlistEntries,
    useAllowlistCount,
    bulkAddToAllowlistAsync,
    removeFromAllowlistAsync,
    clearPhaseAllowlistAsync,
    isBulkAdding,
    isRemovingFromAllowlist: isRemoving,
    isClearingAllowlist: isClearing,
  } = usePhaseAllowlist(contractAddress);

  // Get entries and count for this specific phase
  const { data: allowlistEntries = [], isLoading: isLoadingEntries, refetch: refetchEntries } = 
    usePhaseAllowlistEntries(phaseId);
  const { data: allowlistCount = 0 } = useAllowlistCount(phaseId);

  // V3 blockchain hook for syncing
  const { addToAllowlist: addToBlockchain, isLoading: isBlockchainLoading } = useNFTCollectionV3(contractAddress);

  const validAddresses = useMemo(() => {
    return parseAddresses(addressInput).valid;
  }, [addressInput]);

  const filteredEntries = useMemo(() => {
    if (!searchQuery) return allowlistEntries;
    const query = searchQuery.toLowerCase();
    return allowlistEntries.filter(e => e.wallet_address.toLowerCase().includes(query));
  }, [allowlistEntries, searchQuery]);

  const handleAddAddresses = async () => {
    if (validAddresses.length === 0) {
      toast({ title: 'No valid addresses', description: 'Please enter valid Ethereum addresses', variant: 'destructive' });
      return;
    }

    try {
      if (syncMode === 'database') {
        // Add to database only
        await bulkAddToAllowlistAsync({
          phaseId,
          addresses: validAddresses,
        });
        toast({ 
          title: 'Success', 
          description: `Added ${validAddresses.length} addresses to database for ${phase.name}` 
        });
      } else {
        // Add directly to blockchain
        await addToBlockchain(phaseId, validAddresses);
        toast({ 
          title: 'Transaction Sent', 
          description: `Adding ${validAddresses.length} addresses to blockchain...` 
        });
      }
      setAddressInput('');
      refetchEntries();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message || 'Failed to add addresses', variant: 'destructive' });
    }
  };

  const handleSyncToBlockchain = async () => {
    if (allowlistEntries.length === 0) return;
    
    try {
      const addresses = allowlistEntries.map(e => e.wallet_address);
      await addToBlockchain(phaseId, addresses);
      toast({ 
        title: 'Transaction Sent', 
        description: `Syncing ${addresses.length} addresses to blockchain...` 
      });
    } catch (error: any) {
      toast({ title: 'Error', description: error.message || 'Failed to sync', variant: 'destructive' });
    }
  };

  const handleRemoveAddress = async (walletAddress: string) => {
    try {
      await removeFromAllowlistAsync({ phaseId, walletAddress });
      refetchEntries();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message || 'Failed to remove', variant: 'destructive' });
    }
  };

  const handleClearAll = async () => {
    if (!confirm(`Are you sure you want to remove all ${allowlistCount} addresses from ${phase.name}?`)) return;
    
    try {
      await clearPhaseAllowlistAsync(phaseId);
      refetchEntries();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message || 'Failed to clear', variant: 'destructive' });
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      setAddressInput(content);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExport = () => {
    const csv = ['wallet_address', ...allowlistEntries.map(e => e.wallet_address)].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${phase.name.toLowerCase().replace(/\s+/g, '_')}_allowlist.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const phaseColor = {
    'OG': 'bg-purple-500/20 text-purple-400 border-purple-500/50',
    'Whitelist': 'bg-blue-500/20 text-blue-400 border-blue-500/50',
    'WL': 'bg-blue-500/20 text-blue-400 border-blue-500/50',
    'Partner': 'bg-amber-500/20 text-amber-400 border-amber-500/50',
    'Public': 'bg-green-500/20 text-green-400 border-green-500/50',
  }[phase.name] || 'bg-muted text-muted-foreground';

  return (
    <>
      <div 
        onClick={() => setShowDialog(true)}
        className="flex items-center justify-between p-4 rounded-lg border bg-card hover:bg-accent/50 cursor-pointer transition-colors"
      >
        <div className="flex items-center gap-3">
          <Badge className={cn("font-medium", phaseColor)}>
            {phase.name}
          </Badge>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Users className="w-4 h-4" />
            <span>{allowlistCount} addresses</span>
          </div>
          {phase.requiresAllowlist && (
            <Badge variant="outline" className="text-xs">
              <Shield className="w-3 h-3 mr-1" />
              Required
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm">
            Manage
            <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        </div>
      </div>

      {/* Allowlist Management Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Badge className={cn("font-medium", phaseColor)}>{phase.name}</Badge>
              Allowlist Management
            </DialogTitle>
            <DialogDescription>
              Manage allowlisted addresses for {phase.name} phase • {allowlistCount} addresses in database
            </DialogDescription>
          </DialogHeader>

          <Tabs defaultValue="add" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="add">Add Addresses</TabsTrigger>
              <TabsTrigger value="view">View Allowlist ({allowlistCount})</TabsTrigger>
            </TabsList>

            <TabsContent value="add" className="space-y-4 mt-4">
              {/* Sync Mode Toggle */}
              <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-2">
                  <Label className="text-sm">Save to:</Label>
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
                <input
                  type="file"
                  ref={fileInputRef}
                  accept=".csv,.txt"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                  <FileUp className="w-4 h-4 mr-1" />
                  Import CSV
                </Button>
              </div>

              {syncMode === 'database' && (
                <div className="text-xs text-muted-foreground p-2 bg-blue-500/10 rounded-lg">
                  💡 Database mode is faster for bulk uploads. Sync to blockchain when ready to enable minting.
                </div>
              )}

              <Textarea
                placeholder="0x123...&#10;0x456...&#10;0x789...&#10;&#10;Paste addresses, one per line or comma-separated"
                rows={8}
                value={addressInput}
                onChange={(e) => setAddressInput(e.target.value)}
              />
              <div className="flex items-center justify-between">
                <p className="text-xs text-muted-foreground">
                  {validAddresses.length} valid addresses detected
                </p>
                <Button 
                  onClick={handleAddAddresses} 
                  disabled={isBulkAdding || isBlockchainLoading || validAddresses.length === 0}
                >
                  {(isBulkAdding || isBlockchainLoading) ? (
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

            <TabsContent value="view" className="space-y-4 mt-4">
              {/* Action Bar */}
              <div className="flex items-center justify-between gap-4">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder="Search addresses..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9"
                  />
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={handleExport} disabled={allowlistCount === 0}>
                    <Download className="w-4 h-4 mr-1" />
                    Export
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={handleSyncToBlockchain}
                    disabled={isBlockchainLoading || allowlistCount === 0}
                  >
                    {isBlockchainLoading ? (
                      <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                    ) : (
                      <Link2 className="w-4 h-4 mr-1" />
                    )}
                    Sync to Chain
                  </Button>
                  <Button 
                    variant="destructive" 
                    size="sm" 
                    onClick={handleClearAll}
                    disabled={isClearing || allowlistCount === 0}
                  >
                    {isClearing ? (
                      <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4 mr-1" />
                    )}
                    Clear All
                  </Button>
                </div>
              </div>

              {/* Allowlist Entries */}
              {isLoadingEntries ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                </div>
              ) : filteredEntries.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Users className="w-12 h-12 mx-auto mb-2 opacity-50" />
                  <p>{searchQuery ? 'No matching addresses' : 'No addresses in allowlist'}</p>
                </div>
              ) : (
                <div className="max-h-[300px] overflow-y-auto space-y-1 border rounded-lg p-2">
                  {filteredEntries.map((entry) => (
                    <div 
                      key={entry.id}
                      className="flex items-center justify-between p-2 bg-muted/30 rounded text-sm font-mono hover:bg-muted/50"
                    >
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <span className="truncate">
                          {entry.wallet_address}
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 w-6 p-0"
                          onClick={() => navigator.clipboard.writeText(entry.wallet_address)}
                        >
                          <Copy className="w-3 h-3" />
                        </Button>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0 text-destructive hover:text-destructive"
                        onClick={() => handleRemoveAddress(entry.wallet_address)}
                        disabled={isRemoving}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialog(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

// =============================================
// MAIN COMPONENT
// =============================================
export function PhaseWhitelistManager({ contractAddress, contractName }: PhaseWhitelistManagerProps) {
  const { toast } = useToast();
  const collectionData = useNFTCollectionV3(contractAddress);
  const phases = (collectionData as any).phases;
  const isLoading = collectionData.isLoading ?? false;
  const refetch = (collectionData as any).refetch ?? collectionData.refetchAll;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        <span className="ml-2 text-muted-foreground">Loading phases...</span>
      </div>
    );
  }

  if (!phases || phases.length === 0) {
    return (
      <div className="text-center py-8">
        <Layers className="w-12 h-12 mx-auto mb-3 text-muted-foreground/50" />
        <p className="text-muted-foreground mb-4">No phases configured yet</p>
        <p className="text-sm text-muted-foreground">
          Create phases in the "Mint Phases" tab to manage per-phase allowlists
        </p>
      </div>
    );
  }

  // Filter phases that require allowlist or show all for management
  const phasesWithAllowlist = phases.filter(p => p.requiresAllowlist);
  const publicPhases = phases.filter(p => !p.requiresAllowlist);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Manage allowlists for each mint phase. Phases with allowlist requirement need addresses before users can mint.
        </p>
      </div>

      {phasesWithAllowlist.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-sm font-medium flex items-center gap-2">
            <Shield className="w-4 h-4" />
            Allowlist Required ({phasesWithAllowlist.length})
          </h4>
          <div className="space-y-2">
            {phasesWithAllowlist.map((phase) => (
              <PhaseAllowlistCard 
                key={phase.id.toString()} 
                phase={phase} 
                contractAddress={contractAddress}
              />
            ))}
          </div>
        </div>
      )}

      {publicPhases.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-sm font-medium flex items-center gap-2 text-muted-foreground">
            <Users className="w-4 h-4" />
            Public Phases ({publicPhases.length})
          </h4>
          <div className="space-y-2">
            {publicPhases.map((phase) => (
              <PhaseAllowlistCard 
                key={phase.id.toString()} 
                phase={phase} 
                contractAddress={contractAddress}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
