import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CheckCircle, XCircle, Clock, ExternalLink, Shield } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useWriteContract, useAccount } from 'wagmi';
import { OPEN_MARKET_CONFIG } from '@/config/contracts';
import { gravityChain } from '@/config/wagmi';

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
}

export function VerificationRequestsAdmin() {
  const { toast } = useToast();
  const { address } = useAccount();
  const { writeContractAsync } = useWriteContract();
  const [requests, setRequests] = useState<VerificationRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedRequest, setSelectedRequest] = useState<VerificationRequest | null>(null);
  const [adminNotes, setAdminNotes] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [actionType, setActionType] = useState<'approve' | 'reject' | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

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
      setRequests(data || []);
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
      // Update database status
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

      // If approving, also verify on-chain
      if (actionType === 'approve') {
        toast({
          title: 'Approving...',
          description: 'Verifying collection on-chain...',
        });

        await writeContractAsync({
          address: OPEN_MARKET_CONFIG.address as `0x${string}`,
          abi: OPEN_MARKET_CONFIG.abi,
          functionName: 'setCollectionVerified',
          args: [selectedRequest.contract_address as `0x${string}`, true],
          account: address as `0x${string}`,
          chain: gravityChain,
        });
      }

      toast({
        title: 'Success',
        description: `Verification request ${actionType === 'approve' ? 'approved and verified on-chain' : 'rejected'}`,
      });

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

    setIsProcessing(true);
    try {
      toast({
        title: 'Verifying Collection',
        description: 'Sending transaction to blockchain...',
      });

      await writeContractAsync({
        address: OPEN_MARKET_CONFIG.address as `0x${string}`,
        abi: OPEN_MARKET_CONFIG.abi,
        functionName: 'setCollectionVerified',
        args: [request.contract_address as `0x${string}`, true],
        account: address as `0x${string}`,
        chain: gravityChain,
      });
      
      toast({
        title: 'Success',
        description: 'Collection verified on-chain',
      });
    } catch (error: any) {
      console.error('Error verifying on-chain:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to verify on-chain',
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
              >
                <CheckCircle className="w-4 h-4 mr-2" />
                Approve
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => openReviewDialog(request, 'reject')}
                className="flex-1"
              >
                <XCircle className="w-4 h-4 mr-2" />
                Reject
              </Button>
            </>
          )}
          {request.status === 'approved' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleVerifyOnChain(request)}
              disabled={isProcessing}
              className="w-full"
            >
              <Shield className="w-4 h-4 mr-2" />
              {isProcessing ? 'Verifying...' : 'Verify On-Chain'}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );

  const pendingRequests = requests.filter(r => r.status === 'pending');
  const approvedRequests = requests.filter(r => r.status === 'approved');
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
      <Tabs defaultValue="pending" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="pending">
            Pending ({pendingRequests.length})
          </TabsTrigger>
          <TabsTrigger value="approved">
            Approved ({approvedRequests.length})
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
              <div className="text-sm bg-blue-500/10 border border-blue-500/20 rounded-md p-3">
                <strong className="text-blue-600 dark:text-blue-400">Note:</strong>
                <p className="text-muted-foreground mt-1">
                  Approving this request will update the database and verify the collection on-chain.
                </p>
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
