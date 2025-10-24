import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from '@/hooks/use-toast';
import { CheckCircle, XCircle, Clock, Coins } from 'lucide-react';

export function CommissionWithdrawalsManager() {
  const queryClient = useQueryClient();
  const [selectedRequest, setSelectedRequest] = useState<any>(null);
  const [adminNotes, setAdminNotes] = useState('');
  const [txHash, setTxHash] = useState('');

  // Fetch all withdrawal requests
  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['admin-withdrawal-requests'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('commission_withdrawals')
        .select('*')
        .order('requested_at', { ascending: false });

      if (error) throw error;
      return data;
    },
  });

  // Update request status
  const updateStatus = useMutation({
    mutationFn: async ({ id, status, notes, hash }: { id: string; status: string; notes?: string; hash?: string }) => {
      const { error } = await supabase
        .from('commission_withdrawals')
        .update({
          status,
          admin_notes: notes,
          transaction_hash: hash,
          processed_at: new Date().toISOString(),
        })
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-withdrawal-requests'] });
      setSelectedRequest(null);
      setAdminNotes('');
      setTxHash('');
      toast({ title: 'Request updated successfully' });
    },
    onError: (error) => {
      toast({
        title: 'Failed to update request',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const handleApprove = (request: any) => {
    setSelectedRequest(request);
  };

  const confirmApprove = () => {
    if (!selectedRequest) return;
    updateStatus.mutate({
      id: selectedRequest.id,
      status: 'approved',
      notes: adminNotes,
    });
  };

  const handleReject = (request: any) => {
    setSelectedRequest(request);
  };

  const confirmReject = () => {
    if (!selectedRequest) return;
    updateStatus.mutate({
      id: selectedRequest.id,
      status: 'rejected',
      notes: adminNotes,
    });
  };

  const handleMarkPaid = () => {
    if (!selectedRequest || !txHash) return;
    updateStatus.mutate({
      id: selectedRequest.id,
      status: 'paid',
      notes: adminNotes,
      hash: txHash,
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="outline" className="gap-1"><Clock className="w-3 h-3" />Pending</Badge>;
      case 'approved':
        return <Badge variant="outline" className="gap-1 border-green-500 text-green-500"><CheckCircle className="w-3 h-3" />Approved</Badge>;
      case 'paid':
        return <Badge variant="outline" className="gap-1 border-blue-500 text-blue-500"><CheckCircle className="w-3 h-3" />Paid</Badge>;
      case 'rejected':
        return <Badge variant="destructive" className="gap-1"><XCircle className="w-3 h-3" />Rejected</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  const pendingRequests = requests.filter(r => r.status === 'pending');
  const approvedRequests = requests.filter(r => r.status === 'approved');
  const processedRequests = requests.filter(r => ['paid', 'rejected'].includes(r.status));

  if (isLoading) {
    return <div>Loading...</div>;
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Coins className="w-5 h-5" />
            Commission Withdrawal Requests
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="pending">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="pending">
                Pending ({pendingRequests.length})
              </TabsTrigger>
              <TabsTrigger value="approved">
                Approved ({approvedRequests.length})
              </TabsTrigger>
              <TabsTrigger value="processed">
                Processed ({processedRequests.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="pending" className="space-y-4 mt-4">
              {pendingRequests.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No pending requests</p>
              ) : (
                pendingRequests.map((request) => (
                  <Card key={request.id}>
                    <CardContent className="pt-6">
                      <div className="flex items-start justify-between mb-4">
                        <div>
                          <p className="font-bold text-lg">{Number(request.amount).toFixed(4)} G</p>
                          <p className="text-sm text-muted-foreground font-mono">
                            {request.user_wallet.slice(0, 10)}...{request.user_wallet.slice(-8)}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(request.requested_at).toLocaleString()}
                          </p>
                        </div>
                        {getStatusBadge(request.status)}
                      </div>
                      <div className="flex gap-2">
                        <Button onClick={() => handleApprove(request)} variant="default" size="sm">
                          Approve
                        </Button>
                        <Button onClick={() => handleReject(request)} variant="destructive" size="sm">
                          Reject
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </TabsContent>

            <TabsContent value="approved" className="space-y-4 mt-4">
              {approvedRequests.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No approved requests</p>
              ) : (
                approvedRequests.map((request) => (
                  <Card key={request.id}>
                    <CardContent className="pt-6">
                      <div className="flex items-start justify-between mb-4">
                        <div>
                          <p className="font-bold text-lg">{Number(request.amount).toFixed(4)} G</p>
                          <p className="text-sm text-muted-foreground font-mono">
                            {request.user_wallet.slice(0, 10)}...{request.user_wallet.slice(-8)}
                          </p>
                        </div>
                        {getStatusBadge(request.status)}
                      </div>
                      <Button onClick={() => { setSelectedRequest(request); }} size="sm">
                        Mark as Paid
                      </Button>
                    </CardContent>
                  </Card>
                ))
              )}
            </TabsContent>

            <TabsContent value="processed" className="space-y-4 mt-4">
              {processedRequests.map((request) => (
                <Card key={request.id}>
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-bold text-lg">{Number(request.amount).toFixed(4)} G</p>
                        <p className="text-sm text-muted-foreground font-mono">
                          {request.user_wallet.slice(0, 10)}...{request.user_wallet.slice(-8)}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {new Date(request.requested_at).toLocaleString()}
                        </p>
                        {request.admin_notes && (
                          <p className="text-sm mt-2">Note: {request.admin_notes}</p>
                        )}
                        {request.transaction_hash && (
                          <a 
                            href={`https://explorer.gravity.xyz/tx/${request.transaction_hash}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-primary hover:underline mt-1 block"
                          >
                            View TX
                          </a>
                        )}
                      </div>
                      {getStatusBadge(request.status)}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Action Modal */}
      {selectedRequest && (
        <Card className="border-primary">
          <CardHeader>
            <CardTitle>Process Withdrawal Request</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm text-muted-foreground">Amount</p>
              <p className="font-bold text-lg">{Number(selectedRequest.amount).toFixed(4)} G</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">User Wallet</p>
              <p className="font-mono text-sm">{selectedRequest.user_wallet}</p>
            </div>
            <div className="space-y-2">
              <Label>Admin Notes</Label>
              <Textarea
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder="Add notes about this request..."
              />
            </div>
            {selectedRequest.status === 'approved' && (
              <div className="space-y-2">
                <Label>Transaction Hash</Label>
                <Input
                  value={txHash}
                  onChange={(e) => setTxHash(e.target.value)}
                  placeholder="0x..."
                />
              </div>
            )}
            <div className="flex gap-2">
              {selectedRequest.status === 'pending' && (
                <>
                  <Button onClick={confirmApprove} className="flex-1">
                    Approve
                  </Button>
                  <Button onClick={confirmReject} variant="destructive" className="flex-1">
                    Reject
                  </Button>
                </>
              )}
              {selectedRequest.status === 'approved' && (
                <Button onClick={handleMarkPaid} disabled={!txHash} className="flex-1">
                  Mark as Paid
                </Button>
              )}
              <Button onClick={() => { setSelectedRequest(null); setAdminNotes(''); setTxHash(''); }} variant="outline">
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
