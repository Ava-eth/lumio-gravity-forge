import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, CheckCircle, RefreshCw, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useSyncMetadata } from "@/hooks/useNFTMetadata";
import { z } from "zod";

const contractSchema = z.object({
  contract_address: z.string().regex(/^0x[a-fA-F0-9]{40}$/, "Invalid Ethereum address"),
  contract_name: z.string().min(1).max(100),
  contract_type: z.string().min(1),
  network: z.string().min(1),
  description: z.string().max(500).optional(),
});

export function ContractsManager() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [syncingContract, setSyncingContract] = useState<string | null>(null);
  const { syncMetadataFull, isSyncing } = useSyncMetadata();
  const [formData, setFormData] = useState({
    contract_address: "",
    contract_name: "",
    contract_type: "ERC721",
    network: "ethereum",
    description: "",
  });

  // Fetch all external contracts
  const { data: contracts = [] } = useQuery({
    queryKey: ['external-contracts-admin'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('external_contracts')
        .select(`
          *,
          users (
            display_name,
            wallet_address
          )
        `)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data;
    }
  });

  // Add contract mutation
  const addMutation = useMutation({
    mutationFn: async (data: any) => {
      const { data: userData } = await supabase
        .from('users')
        .select('id')
        .limit(1)
        .single();

      const { error } = await supabase
        .from('external_contracts')
        .insert({
          ...data,
          user_id: userData?.id,
          added_by_admin: true,
          is_verified: true,
        });
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['external-contracts-admin'] });
      toast({ title: "Contract added successfully" });
      setIsOpen(false);
      setFormData({
        contract_address: "",
        contract_name: "",
        contract_type: "ERC721",
        network: "ethereum",
        description: "",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to add contract",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  // Delete contract mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('external_contracts')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['external-contracts-admin'] });
      toast({ title: "Contract deleted" });
    },
    onError: () => {
      toast({ title: "Failed to delete contract", variant: "destructive" });
    }
  });

  // Toggle verification - also syncs to marketplace items for filtering
  const toggleVerificationMutation = useMutation({
    mutationFn: async ({ id, isVerified, contractAddress }: { id: string; isVerified: boolean; contractAddress: string }) => {
      const newVerifiedStatus = !isVerified;
      
      // Step 1: Update external_contracts
      const { error } = await supabase
        .from('external_contracts')
        .update({ is_verified: newVerifiedStatus })
        .eq('id', id);
      
      if (error) throw error;

      // Step 2: Sync to external_marketplace_items for fast filtering
      // This is also handled by database trigger, but calling manually for immediate effect
      const { error: syncError } = await supabase.rpc('sync_collection_verification_status', {
        p_collection_address: contractAddress.toLowerCase(),
        p_is_verified: newVerifiedStatus
      });

      if (syncError) {
        console.warn('Sync function call failed (may not exist yet):', syncError);
        // Don't throw - the trigger should handle this anyway
      }

      return { newVerifiedStatus };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['external-contracts-admin'] });
      queryClient.invalidateQueries({ queryKey: ['marketplace-listings'] });
      toast({ 
        title: data.newVerifiedStatus ? "Collection Verified" : "Collection Unverified",
        description: data.newVerifiedStatus 
          ? "Collection is now visible in marketplace" 
          : "Collection has been hidden from marketplace listings"
      });
    }
  });

  const handleSyncMetadata = (contractAddress: string) => {
    setSyncingContract(contractAddress.toLowerCase());
    syncMetadataFull(contractAddress);
    // Reset after a short delay (the hook will show toast on completion)
    setTimeout(() => setSyncingContract(null), 2000);
  };

  const handleAdd = () => {
    try {
      contractSchema.parse(formData);
      addMutation.mutate(formData);
    } catch (error) {
      if (error instanceof z.ZodError) {
        toast({
          title: "Validation error",
          description: error.errors[0].message,
          variant: "destructive"
        });
      }
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>External Contracts Management</CardTitle>
            <CardDescription>
              Manage external NFT contracts and integrations
            </CardDescription>
          </div>
          <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Add Contract
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add External Contract</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label>Contract Address *</Label>
                  <Input
                    placeholder="0x..."
                    value={formData.contract_address}
                    onChange={(e) => setFormData({ ...formData, contract_address: e.target.value })}
                    className="mt-2"
                  />
                </div>
                <div>
                  <Label>Contract Name *</Label>
                  <Input
                    placeholder="My NFT Collection"
                    value={formData.contract_name}
                    onChange={(e) => setFormData({ ...formData, contract_name: e.target.value })}
                    className="mt-2"
                  />
                </div>
                <div>
                  <Label>Contract Type *</Label>
                  <select
                    className="w-full mt-2 p-2 border rounded-md"
                    value={formData.contract_type}
                    onChange={(e) => setFormData({ ...formData, contract_type: e.target.value })}
                  >
                    <option value="ERC721">ERC-721</option>
                    <option value="ERC1155">ERC-1155</option>
                    <option value="ERC721A">ERC-721A</option>
                  </select>
                </div>
                <div>
                  <Label>Network *</Label>
                  <select
                    className="w-full mt-2 p-2 border rounded-md"
                    value={formData.network}
                    onChange={(e) => setFormData({ ...formData, network: e.target.value })}
                  >
                    <option value="ethereum">Ethereum</option>
                    <option value="polygon">Polygon</option>
                    <option value="arbitrum">Arbitrum</option>
                    <option value="optimism">Optimism</option>
                  </select>
                </div>
                <div>
                  <Label>Description</Label>
                  <Textarea
                    placeholder="Brief description..."
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="mt-2"
                    rows={3}
                  />
                </div>
                <Button onClick={handleAdd} className="w-full">
                  Add Contract
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Contract Name</TableHead>
              <TableHead>Address</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Network</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {contracts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground">
                  No contracts found
                </TableCell>
              </TableRow>
            ) : (
              contracts.map((contract: any) => (
                <TableRow key={contract.id}>
                  <TableCell>
                    <div className="font-medium">{contract.contract_name}</div>
                    {contract.description && (
                      <div className="text-xs text-muted-foreground line-clamp-1">
                        {contract.description}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="font-mono text-sm">
                    {contract.contract_address.slice(0, 6)}...{contract.contract_address.slice(-4)}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{contract.contract_type}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">{contract.network}</Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {contract.is_verified && (
                        <Badge variant="default" className="gap-1">
                          <CheckCircle className="h-3 w-3" />
                          Verified
                        </Badge>
                      )}
                      {contract.added_by_admin && (
                        <Badge variant="outline">Admin</Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleSyncMetadata(contract.contract_address)}
                        disabled={isSyncing && syncingContract === contract.contract_address.toLowerCase()}
                      >
                        {isSyncing && syncingContract === contract.contract_address.toLowerCase() ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <RefreshCw className="h-4 w-4" />
                        )}
                        <span className="ml-1">Sync</span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => toggleVerificationMutation.mutate({
                          id: contract.id,
                          isVerified: contract.is_verified,
                          contractAddress: contract.contract_address
                        })}
                      >
                        {contract.is_verified ? 'Unverify' : 'Verify'}
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => deleteMutation.mutate(contract.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
