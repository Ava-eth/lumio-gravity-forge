import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CheckCircle, XCircle, Clock, ExternalLink, Shield, AlertTriangle, Check } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useWriteContract, useAccount, useReadContract, usePublicClient, useSwitchChain } from 'wagmi';
import { OPEN_MARKET_CONFIG, getOpenMarketConfigForChain } from '@/config/contracts';
import { gravityChain } from '@/config/wagmi';
import { monadChain } from '@/config/chains';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

interface VerificationRequest {
  id: string;
  contract_address: string;
  contract_name: string;
  contract_symbol: string | null;
  owner_wallet: string;
  mint_price: number;
  total_supply: number;
  status: string;
  admin_notes: string | null;
  requested_at: string | null;
  reviewed_at: string | null;
  reviewed_by_wallet: string | null;
  chain_id?: number;
}

export function VerificationRequestsAdmin() {
  const { toast } = useToast();
  const { address, chain } = useAccount();
  const { writeContractAsync } = useWriteContract();
  const { switchChainAsync } = useSwitchChain();
  const publicClient = usePublicClient();
  const [requests, setRequests] = useState<VerificationRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedRequest, setSelectedRequest] = useState<VerificationRequest | null>(null);
  const [adminNotes, setAdminNotes] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [actionType, setActionType] = useState<'approve' | 'reject' | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  // Check Open Market owner per chain (Gravity + Monad)
  const { data: gravityOwner } = useReadContract({
    address: OPEN_MARKET_CONFIG.address as `0x${string}`,
    abi: OPEN_MARKET_CONFIG.abi,
    functionName: 'owner',
    chainId: gravityChain.id,
  });
  const monadOpenMarketCfg = getOpenMarketConfigForChain(monadChain.id);
  const { data: monadOwner } = useReadContract({
    address: monadOpenMarketCfg.address,
    abi: monadOpenMarketCfg.abi,
    functionName: 'owner',
    chainId: monadChain.id,
  });

  const isOwnerForChain = (chainId: number): boolean => {
    if (!address) return false;
    const owner = chainId === monadChain.id ? monadOwner : gravityOwner;
    return !!owner && address.toLowerCase() === (owner as string).toLowerCase();
  };
  // Backwards-compat: any-chain owner
  const isContractOwner = isOwnerForChain(gravityChain.id) || isOwnerForChain(monadChain.id);

  // Fetch all verification requests
  useEffect(() => {
    fetchRequests();

    // Subscribe to realtime updates
    const subscription = supabase
      .channel('verification_requests_admin')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'collection_verification_requests',
        },
        () => {
          fetchRequests();
        }
      )
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const fetchRequests = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('collection_verification_requests')
        .select('*')
        .order('requested_at', { ascending: false });

      if (error) throw error;

      // Enrich with chain_id from user_contracts
      const addresses = (data || []).map(r => r.contract_address.toLowerCase());
      let chainMap = new Map<string, number>();
      if (addresses.length > 0) {
        const { data: ucData } = await supabase
          .from('user_contracts')
          .select('contract_address, chain_id')
          .in('contract_address', addresses);
        chainMap = new Map((ucData || []).map(u => [u.contract_address, u.chain_id as number]));
      }
      setRequests(((data || []) as any[]).map(r => ({
        ...r,
        chain_id: chainMap.get(r.contract_address.toLowerCase()) ?? gravityChain.id,
      })));
    } catch (error) {
      console.error('Error fetching verification requests:', error);
      toast({
        title: 'Error',
        description: 'Failed to fetch verification requests',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const openReviewDialog = (request: VerificationRequest, action: 'approve' | 'reject') => {
    setSelectedRequest(request);
    setActionType(action);
    setAdminNotes(request.admin_notes || '');
    setIsDialogOpen(true);
  };

  const handleReview = async () => {
    if (!selectedRequest || !actionType || !address) return;

    setIsProcessing(true);
    try {
      // Update database status first
      const { error: dbError } = await supabase
        .from('collection_verification_requests')
        .update({
          status: actionType === 'approve' ? 'approved' : 'rejected',
          admin_notes: adminNotes,
          reviewed_at: new Date().toISOString(),
          reviewed_by_wallet: address.toLowerCase(),
        })
        .eq('id', selectedRequest.id);

      if (dbError) throw dbError;

      toast({
        title: 'Database Updated',
        description: `Request ${actionType === 'approve' ? 'approved' : 'rejected'} in database`,
      });

      // Resolve target chain from request
      const targetChainId = selectedRequest.chain_id ?? gravityChain.id;
      const targetChain = targetChainId === monadChain.id ? monadChain : gravityChain;
      const omCfg = getOpenMarketConfigForChain(targetChainId);

      // If approving AND user is contract owner on that chain, also verify on-chain
      if (actionType === 'approve' && isOwnerForChain(targetChainId) && publicClient) {
        toast({
          title: 'Verifying On-Chain',
          description: `Please confirm the transaction on ${targetChain.name}...`,
        });

        try {
          if (chain?.id !== targetChainId) {
            await switchChainAsync({ chainId: targetChainId });
          }

          const hash = await writeContractAsync({
            address: omCfg.address,
            abi: omCfg.abi,
            functionName: 'setCollectionVerified',
            args: [selectedRequest.contract_address as `0x${string}`, true],
            account: address as `0x${string}`,
            chain: targetChain,
            chainId: targetChainId,
          } as any);

          toast({
            title: 'Transaction Submitted',
            description: `Waiting for confirmation... Hash: ${hash.slice(0, 10)}...`,
          });

          // Wait for transaction to be confirmed
          const receipt = await publicClient.waitForTransactionReceipt({ hash });
          
          if (receipt.status === 'reverted') {
            throw new Error('Transaction reverted on-chain');
          }

          console.log('[VerificationRequestsAdmin] Transaction confirmed:', receipt.transactionHash);

          // Update status to 'verified' after CONFIRMED on-chain verification
          console.log('[VerificationRequestsAdmin] Updating status to verified for request:', selectedRequest.id);
          const { data: updateData, error: updateError } = await supabase
            .from('collection_verification_requests')
            .update({
              status: 'verified',
              updated_at: new Date().toISOString(),
            })
            .eq('id', selectedRequest.id)
            .select();

          console.log('[VerificationRequestsAdmin] Update result:', { updateData, updateError });
          if (updateError) {
            console.error('Error updating verified status:', updateError);
          } else if (!updateData || updateData.length === 0) {
            console.error('Update returned empty - RLS may be blocking');
          } else {
            console.log('[VerificationRequestsAdmin] Successfully updated to verified:', updateData[0]);
          }

          toast({
            title: 'Success!',
            description: 'Collection approved and verified on-chain',
          });
        } catch (contractError: any) {
          console.error('Contract error:', contractError);
          
          toast({
            title: 'On-Chain Verification Failed',
            description: contractError.shortMessage || contractError.message || 'Failed to verify on-chain. The request is approved in database but needs manual on-chain verification.',
            variant: 'destructive',
          });
          // Don't throw - allow dialog to close, request is approved in DB
        }
      } else if (actionType === 'approve' && !isOwnerForChain(targetChainId)) {
        // Approved in database but not contract owner
        toast({
          title: 'Approved in Database',
          description: 'Request approved. Contract owner needs to verify on-chain.',
        });
      } else {
        toast({
          title: 'Request Rejected',
          description: 'Verification request has been rejected',
        });
      }

      setIsDialogOpen(false);
      setSelectedRequest(null);
      setAdminNotes('');
      setActionType(null);
      fetchRequests(); // Refresh the list
    } catch (error: any) {
      console.error('Error reviewing request:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to process request',
        variant: 'destructive',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleVerifyOnChain = async (request: VerificationRequest) => {
    if (!address) {
      toast({
        title: 'Connect Wallet',
        description: 'Please connect your wallet',
        variant: 'destructive',
      });
      return;
    }

    if (!publicClient) {
      toast({
        title: 'Error',
        description: 'Public client not available',
        variant: 'destructive',
      });
      return;
    }

    setIsProcessing(true);
    try {
      const targetChainId = request.chain_id ?? gravityChain.id;
      const targetChain = targetChainId === monadChain.id ? monadChain : gravityChain;
      const omCfg = getOpenMarketConfigForChain(targetChainId);

      toast({
        title: 'Verifying Collection',
        description: `Please confirm the transaction on ${targetChain.name}...`,
      });

      if (chain?.id !== targetChainId) {
        await switchChainAsync({ chainId: targetChainId });
      }

      const hash = await writeContractAsync({
        address: omCfg.address,
        abi: omCfg.abi,
        functionName: 'setCollectionVerified',
        args: [request.contract_address as `0x${string}`, true],
        account: address as `0x${string}`,
        chain: targetChain,
        chainId: targetChainId,
      } as any);

      toast({
        title: 'Transaction Submitted',
        description: `Waiting for confirmation... Hash: ${hash.slice(0, 10)}...`,
      });

      // Wait for transaction to be confirmed
      const receipt = await publicClient.waitForTransactionReceipt({ hash });
      
      if (receipt.status === 'reverted') {
        throw new Error('Transaction reverted on-chain');
      }

      console.log('[VerificationRequestsAdmin] Transaction confirmed:', receipt.transactionHash);
      
      // Update status to 'verified' after CONFIRMED on-chain verification
      console.log('[VerificationRequestsAdmin] handleVerifyOnChain - Updating status to verified for request:', request.id);
      const { data: updateData, error: updateError } = await supabase
        .from('collection_verification_requests')
        .update({
          status: 'verified',
          updated_at: new Date().toISOString(),
        })
        .eq('id', request.id)
        .select();

      console.log('[VerificationRequestsAdmin] handleVerifyOnChain - Update result:', { updateData, updateError });
      if (updateError) {
        console.error('Error updating verified status:', updateError);
      } else if (!updateData || updateData.length === 0) {
        console.error('Update returned empty - RLS may be blocking');
      } else {
        console.log('[VerificationRequestsAdmin] Successfully updated to verified:', updateData[0]);
      }

      toast({
        title: 'Success',
        description: `Collection verified on-chain! Transaction: ${hash.slice(0, 10)}...`,
      });
      
      fetchRequests(); // Refresh to show updated status
    } catch (error: any) {
      console.error('Error verifying on-chain:', error);
      
      // Check if it's an ownership error
      if (error.message?.includes('Ownable') || error.message?.includes('owner') || error.message?.includes('caller is not the owner')) {
        toast({
          title: 'Permission Denied',
          description: `Only the Open Marketplace contract owner can verify collections. Connected wallet: ${address.slice(0, 6)}...${address.slice(-4)}`,
          variant: 'destructive',
        });
      } else if (error.message?.includes('User rejected')) {
        toast({
          title: 'Transaction Rejected',
          description: 'You rejected the transaction',
          variant: 'destructive',
        });
      } else {
        toast({
          title: 'Verification Failed',
          description: error.shortMessage || error.message || 'Failed to verify on-chain',
          variant: 'destructive',
        });
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteRequest = async (requestId: string) => {
    if (!confirm('Are you sure you want to delete this verification request? This action cannot be undone.')) {
      return;
    }

    setIsProcessing(true);
    
    // Store the deleted request for potential rollback
    const deletedRequest = requests.find(r => r.id === requestId);
    
    // Optimistically remove from UI
    const previousRequests = requests;
    setRequests(requests.filter(r => r.id !== requestId));
    
    try {
      console.log('Attempting to delete request:', requestId);
      
      const { error } = await supabase
        .from('collection_verification_requests')
        .delete()
        .eq('id', requestId);

      if (error) {
        console.error('Supabase delete error:', error);
        // Restore the request if deletion failed
        setRequests(previousRequests);
        throw error;
      }

      console.log('Request deleted successfully:', requestId);

      toast({
        title: 'Request Deleted',
        description: 'Verification request has been removed',
      });
    } catch (error: any) {
      console.error('Error deleting request:', error);
      console.error('Request ID:', requestId);
      console.error('Error message:', error.message);
      
      // Restore the request on error
      if (deletedRequest) {
        setRequests(previousRequests);
      }
      
      toast({
        title: 'Delete Failed',
        description: error.message || 'Failed to delete request. Check console for details.',
        variant: 'destructive',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="outline" className="bg-yellow-500/10 text-yellow-600 border-yellow-500/20">
          <Clock className="w-3 h-3 mr-1" />
          Pending
        </Badge>;
      case 'approved':
        return <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/20">
          <CheckCircle className="w-3 h-3 mr-1" />
          Approved
        </Badge>;
      case 'verified':
        return <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-500/20">
          <CheckCircle className="w-3 h-3 mr-1" />
          Verified
        </Badge>;
      case 'rejected':
        return <Badge variant="outline" className="bg-red-500/10 text-red-600 border-red-500/20">
          <XCircle className="w-3 h-3 mr-1" />
          Rejected
        </Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const renderRequestCard = (request: VerificationRequest) => (
    <Card key={request.id} className="bg-lumio-surface border-border">
      <CardHeader>
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              {request.contract_name}
              {getStatusBadge(request.status)}
            </CardTitle>
            <CardDescription className="mt-1">
              <a
                href={`https://explorer.gravity.xyz/address/${request.contract_address}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-xs hover:text-primary flex items-center gap-1"
              >
                {request.contract_address}
                <ExternalLink className="w-3 h-3" />
              </a>
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-muted-foreground">Symbol:</span>
            <span className="ml-2 font-medium">{request.contract_symbol || 'N/A'}</span>
          </div>
          <div>
            <span className="text-muted-foreground">Total Supply:</span>
            <span className="ml-2 font-medium">{request.total_supply}</span>
          </div>
          <div className="col-span-2">
            <span className="text-muted-foreground">Owner:</span>
            <span className="ml-2 font-mono text-xs">{request.owner_wallet}</span>
          </div>
          <div className="col-span-2">
            <span className="text-muted-foreground">Requested:</span>
            <span className="ml-2 text-xs">
              {request.requested_at ? new Date(request.requested_at).toLocaleString() : 'N/A'}
            </span>
          </div>
        </div>

        {request.admin_notes && (
          <div className="text-sm p-3 bg-muted rounded-md">
            <strong className="text-muted-foreground">Admin Notes:</strong>
            <p className="mt-1">{request.admin_notes}</p>
          </div>
        )}

        {request.reviewed_at && (
          <div className="text-xs text-muted-foreground">
            Reviewed on {new Date(request.reviewed_at).toLocaleString()}
            {request.reviewed_by_wallet && (
              <span className="ml-1">by {request.reviewed_by_wallet.slice(0, 6)}...{request.reviewed_by_wallet.slice(-4)}</span>
            )}
          </div>
        )}

        <div className="flex gap-2">
          {request.status === 'pending' && (
            <>
              <Button
                variant="default"
                size="sm"
                onClick={() => openReviewDialog(request, 'approve')}
                className="flex-1"
                disabled={isProcessing}
                title="Approve collection"
              >
                <CheckCircle className="w-4 h-4 mr-2" />
                Approve
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => openReviewDialog(request, 'reject')}
                className="flex-1"
                disabled={isProcessing}
                title="Reject collection"
              >
                <XCircle className="w-4 h-4 mr-2" />
                Reject
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleDeleteRequest(request.id)}
                disabled={isProcessing}
                className="text-muted-foreground hover:text-destructive"
                title="Close this request"
              >
                <XCircle className="w-4 h-4" />
              </Button>
            </>
          )}
          {request.status === 'approved' && (
            <div className="flex gap-2 w-full">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleVerifyOnChain(request)}
                disabled={isProcessing || !isContractOwner}
                className="flex-1"
                title={!isContractOwner ? 'Only contract owner can verify on-chain' : 'Verify collection on blockchain'}
              >
                <Shield className="w-4 h-4 mr-2" />
                {isProcessing ? 'Verifying...' : 'Verify On-Chain'}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleDeleteRequest(request.id)}
                disabled={isProcessing}
                className="text-destructive hover:text-destructive"
                title="Delete this request"
              >
                <XCircle className="w-4 h-4" />
              </Button>
            </div>
          )}
          {(request.status === 'rejected') && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleDeleteRequest(request.id)}
              disabled={isProcessing}
              className="w-full text-destructive hover:text-destructive"
            >
              <XCircle className="w-4 h-4 mr-2" />
              Delete Request
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );

  const pendingRequests = requests.filter(r => r.status === 'pending');
  const approvedRequests = requests.filter(r => r.status === 'approved');
  const verifiedRequests = requests.filter(r => r.status === 'verified');
  const rejectedRequests = requests.filter(r => r.status === 'rejected');

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <>
      {/* Contract Owner Warning */}
      {!isContractOwner && address && (
        <Alert className="mb-4 bg-orange-500/10 border-orange-500/20">
          <AlertTriangle className="h-4 w-4 text-orange-500" />
          <AlertTitle className="text-orange-600 dark:text-orange-400">Contract Owner Required</AlertTitle>
          <AlertDescription className="text-sm text-muted-foreground">
            <div className="mt-2 space-y-1">
              <p>Only the Open Marketplace contract owner can verify collections on-chain.</p>
              <p className="font-mono text-xs">
                <strong>Your wallet:</strong> {address.slice(0, 10)}...{address.slice(-8)}
              </p>
              <p className="font-mono text-xs">
                <strong>Owners:</strong> {gravityOwner ? `Gravity ${(gravityOwner as string).slice(0,6)}...${(gravityOwner as string).slice(-4)}` : 'Gravity loading'} · {monadOwner ? `Monad ${(monadOwner as string).slice(0,6)}...${(monadOwner as string).slice(-4)}` : 'Monad loading'}
              </p>
              <p className="mt-2 text-xs">
                ℹ️ You can still approve/reject requests in the database, but on-chain verification requires the contract owner wallet.
              </p>
            </div>
          </AlertDescription>
        </Alert>
      )}

      {isContractOwner && (
        <Alert className="mb-4 bg-green-500/10 border-green-500/20">
          <CheckCircle className="h-4 w-4 text-green-500" />
          <AlertDescription className="text-sm">
            <span className="font-semibold text-green-600 dark:text-green-400">Contract Owner Connected</span>
            <span className="text-muted-foreground ml-2">
              You can approve and verify collections on-chain
            </span>
          </AlertDescription>
        </Alert>
      )}

      <Tabs defaultValue="pending" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="pending">
            Pending ({pendingRequests.length})
          </TabsTrigger>
          <TabsTrigger value="approved">
            Approved ({approvedRequests.length})
          </TabsTrigger>
          <TabsTrigger value="verified">
            Verified ({verifiedRequests.length})
          </TabsTrigger>
          <TabsTrigger value="rejected">
            Rejected ({rejectedRequests.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pending" className="space-y-4 mt-4">
          {pendingRequests.length === 0 ? (
            <Card className="bg-muted/50">
              <CardContent className="p-8 text-center text-muted-foreground">
                No pending verification requests
              </CardContent>
            </Card>
          ) : (
            pendingRequests.map(renderRequestCard)
          )}
        </TabsContent>

        <TabsContent value="approved" className="space-y-4 mt-4">
          {approvedRequests.length === 0 ? (
            <Card className="bg-muted/50">
              <CardContent className="p-8 text-center text-muted-foreground">
                No approved requests
              </CardContent>
            </Card>
          ) : (
            approvedRequests.map(renderRequestCard)
          )}
        </TabsContent>

        <TabsContent value="verified" className="space-y-4 mt-4">
          {verifiedRequests.length === 0 ? (
            <Card className="bg-muted/50">
              <CardContent className="p-8 text-center text-muted-foreground">
                No verified collections
              </CardContent>
            </Card>
          ) : (
            verifiedRequests.map(renderRequestCard)
          )}
        </TabsContent>

        <TabsContent value="rejected" className="space-y-4 mt-4">
          {rejectedRequests.length === 0 ? (
            <Card className="bg-muted/50">
              <CardContent className="p-8 text-center text-muted-foreground">
                No rejected requests
              </CardContent>
            </Card>
          ) : (
            rejectedRequests.map(renderRequestCard)
          )}
        </TabsContent>
      </Tabs>

      {/* Review Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {actionType === 'approve' ? 'Approve' : 'Reject'} Verification Request
            </DialogTitle>
            <DialogDescription>
              {selectedRequest?.contract_name} ({selectedRequest?.contract_address})
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Admin Notes</label>
              <Textarea
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder="Add notes about this decision..."
                rows={4}
              />
            </div>

            {actionType === 'approve' && (
              <div className="text-sm bg-blue-500/10 border border-blue-500/20 rounded-md p-3 space-y-2">
                <div>
                  <strong className="text-blue-600 dark:text-blue-400">Open Marketplace Verification:</strong>
                  <p className="text-muted-foreground mt-1">
                    This will approve the collection for the <strong>Open Marketplace</strong> (external NFT collections).
                  </p>
                </div>
                {isContractOwner ? (
                  <p className="text-xs text-green-600 dark:text-green-400">
                    ✓ You are the contract owner - Collection will be verified on-chain immediately
                  </p>
                ) : (
                  <p className="text-xs text-orange-600 dark:text-orange-400">
                    ⚠️ Request will be approved in database. Contract owner must verify on-chain separately.
                  </p>
                )}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleReview}
              disabled={isProcessing}
              variant={actionType === 'approve' ? 'default' : 'destructive'}
            >
              {isProcessing ? 'Processing...' : actionType === 'approve' ? 'Approve & Verify' : 'Reject'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
