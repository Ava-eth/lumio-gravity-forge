import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Coins, CheckCircle2, XCircle, Clock, ExternalLink, Loader2, Send } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface RewardClaim {
  id: string;
  user_wallet: string;
  claim_amount: number;
  engagement_amount: number;
  staking_amount: number;
  bootcamp_amount: number;
  status: 'pending' | 'approved' | 'rejected' | 'completed';
  transaction_hash: string | null;
  notes: string | null;
  requested_at: string;
  reviewed_at: string | null;
  reviewed_by: string | null;
  completed_at: string | null;
}

export function AdminRewardClaims() {
  const [claims, setClaims] = useState<RewardClaim[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedClaim, setSelectedClaim] = useState<RewardClaim | null>(null);
  const [showCompleteDialog, setShowCompleteDialog] = useState(false);
  const [transactionHash, setTransactionHash] = useState('');
  const [notes, setNotes] = useState('');
  const [processing, setProcessing] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetchClaims();
    
    // Refresh every 2 minutes (was 30s)
    const interval = setInterval(fetchClaims, 2 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const fetchClaims = async () => {
    try {
      const { data, error } = await supabase
        .from('reward_claims')
        .select('*')
        .order('requested_at', { ascending: false });

      if (error) throw error;
      setClaims(data as RewardClaim[] || []);
    } catch (error: any) {
      console.error('Error fetching claims:', error);
      toast({
        title: 'Error',
        description: 'Failed to load reward claims',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (claimId: string) => {
    try {
      setProcessing(true);
      const { error } = await supabase
        .from('reward_claims')
        .update({
          status: 'approved',
          reviewed_at: new Date().toISOString(),
        })
        .eq('id', claimId);

      if (error) throw error;

      toast({
        title: '✅ Claim Approved',
        description: 'Claim has been approved. Now send G tokens to complete.',
      });

      await fetchClaims();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to approve claim',
        variant: 'destructive',
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleReject = async (claimId: string) => {
    try {
      setProcessing(true);
      const { error } = await supabase
        .from('reward_claims')
        .update({
          status: 'rejected',
          reviewed_at: new Date().toISOString(),
          notes: notes || 'Claim rejected by admin',
        })
        .eq('id', claimId);

      if (error) throw error;

      toast({
        title: 'Claim Rejected',
        description: 'The claim has been rejected.',
      });

      setNotes('');
      await fetchClaims();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to reject claim',
        variant: 'destructive',
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleComplete = async () => {
    if (!selectedClaim || !transactionHash.trim()) {
      toast({
        title: 'Error',
        description: 'Transaction hash is required',
        variant: 'destructive',
      });
      return;
    }

    try {
      setProcessing(true);

      // Call the database function to complete the claim
      const { error } = await supabase.rpc('complete_reward_claim', {
        p_claim_id: selectedClaim.id,
        p_transaction_hash: transactionHash,
        p_admin_wallet: 'admin', // You can replace with actual admin wallet
      });

      if (error) throw error;

      toast({
        title: '✅ Claim Completed!',
        description: 'G tokens sent and user commission updated.',
      });

      setShowCompleteDialog(false);
      setTransactionHash('');
      setSelectedClaim(null);
      await fetchClaims();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to complete claim',
        variant: 'destructive',
      });
    } finally {
      setProcessing(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="outline" className="bg-yellow-500/10 text-yellow-600 border-yellow-500/30">Pending</Badge>;
      case 'approved':
        return <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-500/30">Approved</Badge>;
      case 'completed':
        return <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/30">Completed</Badge>;
      case 'rejected':
        return <Badge variant="outline" className="bg-red-500/10 text-red-600 border-red-500/30">Rejected</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const pendingCount = claims.filter(c => c.status === 'pending').length;
  const approvedCount = claims.filter(c => c.status === 'approved').length;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold">Reward Claims</h2>
          <p className="text-muted-foreground mt-1">Review and process user reward claims</p>
        </div>
        <div className="flex gap-3">
          <Card className="px-4 py-2">
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-yellow-500" />
              <div>
                <p className="text-xs text-muted-foreground">Pending</p>
                <p className="text-xl font-bold">{pendingCount}</p>
              </div>
            </div>
          </Card>
          <Card className="px-4 py-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-blue-500" />
              <div>
                <p className="text-xs text-muted-foreground">Approved</p>
                <p className="text-xl font-bold">{approvedCount}</p>
              </div>
            </div>
          </Card>
        </div>
      </div>

      <div className="grid gap-4">
        {claims.length === 0 ? (
          <Card>
            <CardContent className="pt-6 text-center py-12">
              <Coins className="w-16 h-16 text-muted-foreground mx-auto mb-4 opacity-50" />
              <p className="text-muted-foreground">No reward claims yet</p>
            </CardContent>
          </Card>
        ) : (
          claims.map((claim) => (
            <Card key={claim.id} className={claim.status === 'pending' ? 'border-yellow-500/30' : ''}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-lg font-mono">{claim.user_wallet.slice(0, 8)}...{claim.user_wallet.slice(-6)}</CardTitle>
                      {getStatusBadge(claim.status)}
                    </div>
                    <CardDescription>
                      Requested {formatDistanceToNow(new Date(claim.requested_at), { addSuffix: true })}
                    </CardDescription>
                  </div>
                  <div className="text-right">
                    <p className="text-3xl font-bold text-primary">{claim.claim_amount.toFixed(4)}</p>
                    <p className="text-sm text-muted-foreground">G</p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Breakdown */}
                <div className="grid grid-cols-3 gap-4 p-4 rounded-lg bg-accent/30">
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground">Engagement</p>
                    <p className="font-semibold">{claim.engagement_amount.toFixed(2)} G</p>
                  </div>
                  <div className="text-center border-x border-border">
                    <p className="text-xs text-muted-foreground">Staking</p>
                    <p className="font-semibold">{claim.staking_amount.toFixed(2)} G</p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground">Bootcamp</p>
                    <p className="font-semibold">{claim.bootcamp_amount.toFixed(2)} G</p>
                  </div>
                </div>

                {/* Transaction Hash */}
                {claim.transaction_hash && (
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-green-500/10 border border-green-500/30">
                    <CheckCircle2 className="w-4 h-4 text-green-500" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-muted-foreground">Transaction Hash</p>
                      <p className="text-sm font-mono truncate">{claim.transaction_hash}</p>
                    </div>
                    <Button size="sm" variant="ghost" className="shrink-0">
                      <ExternalLink className="w-4 h-4" />
                    </Button>
                  </div>
                )}

                {/* Notes */}
                {claim.notes && (
                  <div className="p-3 rounded-lg bg-accent/50 border border-border">
                    <p className="text-xs text-muted-foreground mb-1">Notes</p>
                    <p className="text-sm">{claim.notes}</p>
                  </div>
                )}

                {/* Actions */}
                <div className="flex gap-2 pt-2">
                  {claim.status === 'pending' && (
                    <>
                      <Button
                        onClick={() => handleApprove(claim.id)}
                        disabled={processing}
                        className="flex-1 bg-blue-500 hover:bg-blue-600"
                      >
                        <CheckCircle2 className="w-4 h-4 mr-2" />
                        Approve
                      </Button>
                      <Button
                        onClick={() => handleReject(claim.id)}
                        disabled={processing}
                        variant="destructive"
                        className="flex-1"
                      >
                        <XCircle className="w-4 h-4 mr-2" />
                        Reject
                      </Button>
                    </>
                  )}
                  {claim.status === 'approved' && (
                    <Button
                      onClick={() => {
                        setSelectedClaim(claim);
                        setShowCompleteDialog(true);
                      }}
                      disabled={processing}
                      className="w-full bg-green-500 hover:bg-green-600"
                    >
                      <Send className="w-4 h-4 mr-2" />
                      Mark as Completed (G Sent)
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Complete Claim Dialog */}
      <Dialog open={showCompleteDialog} onOpenChange={setShowCompleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Complete Claim</DialogTitle>
            <DialogDescription>
              Enter the transaction hash after sending {selectedClaim?.claim_amount.toFixed(4)} G to {selectedClaim?.user_wallet}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <label className="text-sm font-medium">Transaction Hash</label>
              <Input
                value={transactionHash}
                onChange={(e) => setTransactionHash(e.target.value)}
                placeholder="0x..."
                className="mt-1"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCompleteDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleComplete}
              disabled={processing || !transactionHash.trim()}
              className="bg-green-500 hover:bg-green-600"
            >
              {processing ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4 mr-2" />
                  Complete Claim
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
