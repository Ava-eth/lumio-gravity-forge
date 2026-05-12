import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useWriteContract, useWaitForTransactionReceipt, useAccount, useSwitchChain } from 'wagmi';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { CheckCircle, XCircle, Clock, Loader2, Network, EyeOff, Eye } from 'lucide-react';
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI, getMarketplaceConfigForChain } from '@/config/contracts';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { gravityChain } from '@/config/wagmi';
import { monadChain } from '@/config/chains';

interface VerificationRequest {
  id: string;
  contract_address: string;
  contract_name: string;
  contract_symbol: string;
  owner_wallet: string;
  mint_price: number;
  total_supply: number;
  status: 'pending' | 'approved' | 'rejected' | 'verified';
  admin_notes: string | null;
  requested_at: string;
  reviewed_at: string | null;
  reviewed_by_wallet: string | null;
  is_hidden?: boolean; // From marketplace_collections join
  chain_id?: number; // From user_contracts join
}

export default function CollectionVerificationManager() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { address, chain } = useAccount();
  const { switchChain, switchChainAsync } = useSwitchChain();
  const [selectedRequest, setSelectedRequest] = useState<VerificationRequest | null>(null);
  const [rejectRequest, setRejectRequest] = useState<VerificationRequest | null>(null);
  const [adminNotes, setAdminNotes] = useState('');
  const [statusFilter, setStatusFilter] = useState<'pending' | 'approved' | 'rejected' | 'verified'>('pending');
  
  const isOnGravityChain = chain?.id === gravityChain.id;

  // Fetch verification requests
  const { data: requests = [], isLoading, refetch } = useQuery({
    queryKey: ['verification-requests', statusFilter],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('collection_verification_requests')
        .select('*')
        .eq('status', statusFilter)
        .order('requested_at', { ascending: false });

      if (error) throw error;
      
      // Fetch is_hidden status from marketplace_collections + chain_id from user_contracts
      const addresses = data?.map(r => r.contract_address.toLowerCase()) || [];
      if (addresses.length > 0) {
        const [{ data: mcData }, { data: ucData }] = await Promise.all([
          supabase
            .from('marketplace_collections')
            .select('collection_address, is_hidden')
            .in('collection_address', addresses),
          supabase
            .from('user_contracts')
            .select('contract_address, chain_id')
            .in('contract_address', addresses),
        ]);

        const hiddenMap = new Map(mcData?.map(m => [m.collection_address, m.is_hidden]) || []);
        const chainMap = new Map(ucData?.map(u => [u.contract_address, u.chain_id]) || []);

        return data.map(r => ({
          ...r,
          is_hidden: hiddenMap.get(r.contract_address.toLowerCase()) || false,
          chain_id: chainMap.get(r.contract_address.toLowerCase()) ?? gravityChain.id,
        })) as VerificationRequest[];
      }

      return data as VerificationRequest[];
    }
  });

  // Contract write for setting collection allowed
  const { writeContract, data: hash, isPending: isWriting } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  // Update request status mutation
  const updateStatusMutation = useMutation({
    mutationFn: async ({ 
      requestId, 
      status, 
      notes,
      reviewerWallet,
      contractAddress
    }: { 
      requestId: string; 
      status: 'approved' | 'rejected' | 'verified';
      notes: string;
      reviewerWallet: string;
      contractAddress: string;
    }) => {
      console.log('🔄 [updateStatusMutation] Starting update for:', { requestId, status, contractAddress });
      
      // Update verification request status to 'verified' since blockchain tx already succeeded
      const { data: updateData, error: requestError } = await supabase
        .from('collection_verification_requests')
        .update({
          status: 'verified', // Always set to verified after blockchain success
          admin_notes: notes,
          reviewed_at: new Date().toISOString(),
          reviewed_by_wallet: reviewerWallet
        })
        .eq('id', requestId)
        .select();

      console.log('🔄 [updateStatusMutation] Update result:', { updateData, requestError });

      if (requestError) {
        console.error('❌ [updateStatusMutation] Database update failed:', requestError);
        throw requestError;
      }

      // If approved/verified, update user_contracts to set is_verified = true
      if (status === 'approved' || status === 'verified') {
        const { error: contractError } = await supabase
          .from('user_contracts')
          .update({ is_verified: true })
          .eq('contract_address', contractAddress.toLowerCase());

        if (contractError) {
          console.error('Failed to update user_contracts:', contractError);
          throw contractError;
        }
      }

      return { status: 'verified' };
    },
    onSuccess: (data) => {
      // Invalidate all verification-requests queries (all status filters)
      queryClient.invalidateQueries({ queryKey: ['verification-requests'] });
      // Force immediate refetch of current status filter
      if (refetch) {
        refetch();
      }
      const isVerified = data.status === 'verified' || data.status === 'approved';
      toast({
        title: isVerified ? "Collection Verified" : "Request Rejected",
        description: isVerified 
          ? "Collection has been verified and added to marketplace" 
          : "Verification request has been rejected",
        variant: isVerified ? "default" : "destructive",
      });
      // These will be cleared by the useEffect watching updateStatusMutation.isSuccess
    },
    onError: (error: any) => {
      toast({
        title: "Update Failed",
        description: error.message,
        variant: "destructive",
      });
    }
  });

  // Unverify collection mutation - removes verified badge only
  const unverifyMutation = useMutation({
    mutationFn: async ({ contractAddress }: { contractAddress: string }) => {
      console.log('🔄 [unverifyMutation] Unverifying collection:', contractAddress);
      
      // Step 1: Update user_contracts to set is_verified = false
      const { error: contractError } = await supabase
        .from('user_contracts')
        .update({ is_verified: false })
        .eq('contract_address', contractAddress.toLowerCase());

      if (contractError) {
        console.error('Failed to update user_contracts:', contractError);
        throw contractError;
      }

      // Step 2: Update marketplace_collections is_verified only (NOT is_hidden)
      const { error: mcError } = await supabase
        .from('marketplace_collections')
        .update({ is_verified: false })
        .eq('collection_address', contractAddress.toLowerCase());

      if (mcError) {
        console.warn('Failed to update marketplace_collections:', mcError);
      }

      // Step 3: Call the sync function to update marketplace items (denormalized field)
      const { error: syncError } = await supabase.rpc('sync_collection_verification_status', {
        p_collection_address: contractAddress.toLowerCase(),
        p_is_verified: false
      });

      if (syncError) {
        console.warn('Sync function call failed (may not exist yet):', syncError);
      }

      return { success: true };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['verification-requests'] });
      queryClient.invalidateQueries({ queryKey: ['marketplace-listings'] });
      refetch();
      toast({
        title: "Collection Unverified",
        description: "Verified badge has been removed from the collection",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Unverify Failed",
        description: error.message,
        variant: "destructive",
      });
    }
  });

  // Hide/Unhide collection mutation - controls marketplace visibility
  const hideMutation = useMutation({
    mutationFn: async ({ contractAddress, hide }: { contractAddress: string; hide: boolean }) => {
      console.log(`🔄 [hideMutation] ${hide ? 'Hiding' : 'Unhiding'} collection:`, contractAddress);
      
      const { error } = await supabase
        .from('marketplace_collections')
        .update({ is_hidden: hide })
        .eq('collection_address', contractAddress.toLowerCase());

      if (error) {
        console.error('Failed to update is_hidden:', error);
        throw error;
      }

      return { success: true, hide };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['verification-requests'] });
      queryClient.invalidateQueries({ queryKey: ['marketplace-listings'] });
      queryClient.invalidateQueries({ queryKey: ['recent-listings-v2'] });
      refetch();
      toast({
        title: data.hide ? "Collection Hidden" : "Collection Visible",
        description: data.hide 
          ? "Collection listings are now hidden from marketplace" 
          : "Collection listings are now visible on marketplace",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Update Failed",
        description: error.message,
        variant: "destructive",
      });
    }
  });

  const handleUnverify = async (request: VerificationRequest) => {
    if (!confirm(`Are you sure you want to unverify "${request.contract_name}"?\n\nThis will:\n- Remove the verified badge\n- Listings will still be visible on marketplace`)) {
      return;
    }

    unverifyMutation.mutate({ contractAddress: request.contract_address });
  };

  const handleHide = async (request: VerificationRequest, hide: boolean) => {
    const action = hide ? 'hide' : 'unhide';
    if (!confirm(`Are you sure you want to ${action} "${request.contract_name}"?\n\n${hide ? 'This will hide all NFT listings from marketplace.' : 'This will make NFT listings visible on marketplace again.'}`)) {
      return;
    }

    hideMutation.mutate({ contractAddress: request.contract_address, hide });
  };

  const handleApprove = async (request: VerificationRequest) => {
    try {
      if (!address) {
        toast({
          title: "Wallet Not Connected",
          description: "Please connect your wallet to approve collections",
          variant: "destructive",
        });
        return;
      }

      const targetChainId = request.chain_id ?? gravityChain.id;
      const targetChain = targetChainId === monadChain.id ? monadChain : gravityChain;
      const marketplaceCfg = getMarketplaceConfigForChain(targetChainId);

      // Switch chain if needed (Gravity vs Monad)
      if (chain?.id !== targetChainId) {
        try {
          await switchChainAsync({ chainId: targetChainId });
        } catch (e) {
          toast({
            title: "Wrong Network",
            description: `Please switch to ${targetChain.name} to approve this collection`,
            variant: "destructive",
            action: switchChain ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => switchChain({ chainId: targetChainId })}
              >
                <Network className="w-4 h-4 mr-2" />
                Switch Network
              </Button>
            ) : undefined,
          });
          return;
        }
      }

      console.log('Approving collection on chain', targetChainId, ':', request.contract_address);

      // Set selected request before blockchain call so we know which request is being processed
      setSelectedRequest(request);

      // Call setCollectionAllowed on the appropriate marketplace contract
      writeContract({
        address: marketplaceCfg.address,
        abi: marketplaceCfg.abi,
        functionName: 'setCollectionAllowed',
        args: [request.contract_address as `0x${string}`, true],
        account: address,
        chain: targetChain,
        chainId: targetChainId,
      } as any);

      toast({
        title: "Transaction Pending",
        description: `Please confirm the transaction on ${targetChain.name}...`,
      });
    } catch (error: any) {
      console.error('Approval error:', error);
      toast({
        title: "Approval Failed",
        description: error.message || "Failed to approve collection on blockchain",
        variant: "destructive",
      });
      setSelectedRequest(null);
    }
  };

  // Update status after successful blockchain transaction
  const handleStatusUpdate = async (requestId: string, status: 'approved' | 'rejected' | 'verified') => {
    console.log('📝 [handleStatusUpdate] Called with:', { requestId, status });
    
    // Use connected wallet address directly instead of requiring Supabase auth
    if (!address) {
      console.error('❌ [handleStatusUpdate] No wallet connected');
      toast({
        title: "Error",
        description: "Please connect your wallet",
        variant: "destructive",
      });
      return;
    }
    console.log('📝 [handleStatusUpdate] Using connected wallet:', address);
    console.log('📝 [handleStatusUpdate] Calling mutation with contract:', selectedRequest?.contract_address);

    updateStatusMutation.mutate({
      requestId,
      status,
      notes: adminNotes,
      reviewerWallet: address,
      contractAddress: selectedRequest?.contract_address || rejectRequest?.contract_address || ''
    });
  };

  const handleDeleteRequest = async (requestId: string) => {
    if (!confirm('Are you sure you want to delete this verification request? This action cannot be undone.')) {
      return;
    }

    try {
      console.log('Attempting to delete request:', requestId);
      console.log('Current status filter:', statusFilter);
      
      const { error } = await supabase
        .from('collection_verification_requests')
        .delete()
        .eq('id', requestId);

      if (error) {
        console.error('Supabase delete error:', error);
        throw error;
      }

      console.log('Request deleted successfully:', requestId);
      
      toast({
        title: 'Success',
        description: 'Verification request has been deleted',
      });

      // Refetch the data immediately to remove the deleted item from the UI
      await refetch();
    } catch (error: any) {
      console.error('Error deleting request:', error);
      console.error('Request ID:', requestId);
      console.error('Error message:', error.message);
      
      toast({
        title: 'Error',
        description: error.message || 'Failed to delete request. Check console for details.',
        variant: 'destructive',
      });
    }
  };

  // Handle successful blockchain transaction
  useEffect(() => {
    if (isSuccess && selectedRequest && !updateStatusMutation.isPending) {
      console.log('✅ [useEffect] Blockchain transaction successful for request:', selectedRequest.id);
      console.log('✅ [useEffect] Calling handleStatusUpdate with status: verified');
      handleStatusUpdate(selectedRequest.id, 'verified');
      // Clear selected request after successful update
      // This will remove the spinning state and refresh the list
    }
  }, [isSuccess, selectedRequest?.id, updateStatusMutation.isPending]);

  // Clear selected request when mutation succeeds
  useEffect(() => {
    if (updateStatusMutation.isSuccess) {
      console.log('Status update mutation successful, clearing selected request');
      setSelectedRequest(null);
      setAdminNotes('');
    }
  }, [updateStatusMutation.isSuccess]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="secondary"><Clock className="w-3 h-3 mr-1" /> Pending</Badge>;
      case 'approved':
        return <Badge variant="default" className="bg-green-500"><CheckCircle className="w-3 h-3 mr-1" /> Approved</Badge>;
      case 'verified':
        return <Badge variant="default" className="bg-blue-500"><CheckCircle className="w-3 h-3 mr-1" /> Verified</Badge>;
      case 'rejected':
        return <Badge variant="destructive"><XCircle className="w-3 h-3 mr-1" /> Rejected</Badge>;
      default:
        return null;
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Collection Verification Requests</CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs value={statusFilter} onValueChange={(v) => setStatusFilter(v as any)}>
          <TabsList className="mb-4">
            <TabsTrigger value="pending">Pending</TabsTrigger>
            <TabsTrigger value="verified">Verified</TabsTrigger>
            <TabsTrigger value="rejected">Rejected</TabsTrigger>
          </TabsList>

          <TabsContent value={statusFilter}>
            {isLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
            ) : requests.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No {statusFilter} requests found
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Collection</TableHead>
                    <TableHead>Contract Address</TableHead>
                    <TableHead>Owner</TableHead>
                    <TableHead>Mint Price</TableHead>
                    <TableHead>Supply</TableHead>
                    <TableHead>Requested</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {requests.map((request) => (
                    <TableRow key={request.id} className={request.is_hidden ? 'opacity-60 bg-muted/30' : ''}>
                      <TableCell>
                        <div>
                          <div className="font-medium flex items-center gap-2">
                            {request.contract_name}
                            {request.is_hidden && (
                              <Badge variant="destructive" className="text-xs">
                                <EyeOff className="w-3 h-3 mr-1" />
                                Hidden
                              </Badge>
                            )}
                          </div>
                          <div className="text-sm text-muted-foreground">{request.contract_symbol}</div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <code className="text-xs">{request.contract_address.slice(0, 10)}...</code>
                      </TableCell>
                      <TableCell>
                        <code className="text-xs">{request.owner_wallet.slice(0, 10)}...</code>
                      </TableCell>
                      <TableCell>{request.mint_price} G</TableCell>
                      <TableCell>{request.total_supply}</TableCell>
                      <TableCell>{formatDate(request.requested_at)}</TableCell>
                      <TableCell>{getStatusBadge(request.status)}</TableCell>
                      <TableCell>
                        {request.status === 'pending' && (
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="default"
                              onClick={() => {
                                handleApprove(request);
                              }}
                              disabled={isWriting || isConfirming}
                              title="Approve collection"
                            >
                              {(isWriting || isConfirming) && selectedRequest?.id === request.id ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <CheckCircle className="w-4 h-4" />
                              )}
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => {
                                setRejectRequest(request);
                                setAdminNotes('');
                              }}
                              title="Reject collection"
                            >
                              <XCircle className="w-4 h-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleDeleteRequest(request.id)}
                              className="text-muted-foreground hover:text-destructive"
                              title="Close this request"
                            >
                              <XCircle className="w-4 h-4" />
                            </Button>
                          </div>
                        )}
                        {(request.status === 'approved' || request.status === 'rejected') && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDeleteRequest(request.id)}
                            className="text-destructive hover:text-destructive"
                            title="Delete this request"
                          >
                            <XCircle className="w-4 h-4" />
                          </Button>
                        )}
                        {request.status === 'verified' && (
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleUnverify(request)}
                              disabled={unverifyMutation.isPending}
                              title="Remove verified badge"
                            >
                              {unverifyMutation.isPending ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <>
                                  <XCircle className="w-4 h-4 mr-1" />
                                  Unverify
                                </>
                              )}
                            </Button>
                            <Button
                              size="sm"
                              variant={request.is_hidden ? "default" : "destructive"}
                              onClick={() => handleHide(request, !request.is_hidden)}
                              disabled={hideMutation.isPending}
                              title={request.is_hidden ? "Show collection on marketplace" : "Hide collection from marketplace"}
                            >
                              {hideMutation.isPending ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : request.is_hidden ? (
                                <>
                                  <Eye className="w-4 h-4 mr-1" />
                                  Unhide
                                </>
                              ) : (
                                <>
                                  <EyeOff className="w-4 h-4 mr-1" />
                                  Hide
                                </>
                              )}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleDeleteRequest(request.id)}
                              className="text-muted-foreground hover:text-destructive"
                              title="Delete this request"
                            >
                              <XCircle className="w-4 h-4" />
                            </Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </TabsContent>
        </Tabs>

        {/* Rejection Dialog */}
        <Dialog open={!!rejectRequest} onOpenChange={() => setRejectRequest(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Reject Verification Request</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <p className="text-sm text-muted-foreground mb-2">
                  Collection: <strong>{rejectRequest?.contract_name}</strong>
                </p>
                <p className="text-sm text-muted-foreground">
                  Please provide a reason for rejection:
                </p>
              </div>
              <Textarea
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder="Enter reason for rejection..."
                rows={4}
              />
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setRejectRequest(null)}>
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => {
                    if (rejectRequest) {
                      handleStatusUpdate(rejectRequest.id, 'rejected');
                      setRejectRequest(null);
                    }
                  }}
                  disabled={!adminNotes.trim() || updateStatusMutation.isPending}
                >
                  {updateStatusMutation.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    'Reject Request'
                  )}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
