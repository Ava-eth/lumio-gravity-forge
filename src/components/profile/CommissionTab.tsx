import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useNFTCommission } from '@/hooks/useNFTCommission';
import { Coins, TrendingUp, Eye, Heart, Clock, CheckCircle, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function CommissionTab() {
  const { commissions, totalCommission, withdrawalRequests, requestWithdrawal, isRequesting } = useNFTCommission();
  const [withdrawAmount, setWithdrawAmount] = useState('');

  const handleWithdraw = () => {
    const amount = parseFloat(withdrawAmount);
    if (isNaN(amount) || amount <= 0) {
      return;
    }
    requestWithdrawal.mutate(amount);
    setWithdrawAmount('');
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

  return (
    <div className="space-y-6">
      {/* Total Commission Card */}
      <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Coins className="w-5 h-5" />
            Total Commission Balance
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-4xl font-bold bg-gradient-to-r from-primary to-primary/70 bg-clip-text text-transparent">
            {totalCommission.toFixed(4)} G
          </div>
          <p className="text-sm text-muted-foreground mt-2">
            Earned from {commissions.length} NFT{commissions.length !== 1 ? 's' : ''}
          </p>
        </CardContent>
      </Card>

      {/* Commission Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>Commission Breakdown</CardTitle>
        </CardHeader>
        <CardContent>
          {commissions.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <TrendingUp className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No commissions earned yet</p>
              <p className="text-sm mt-1">Get likes and views on your NFTs to earn commissions!</p>
            </div>
          ) : (
            <div className="space-y-3">
              {commissions.map((comm) => (
                <div key={comm.id} className="p-4 border rounded-lg space-y-2">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-mono text-sm">
                        {comm.collection_address.slice(0, 8)}...{comm.collection_address.slice(-6)}
                      </p>
                      <p className="text-xs text-muted-foreground">Token #{comm.token_id}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-lg">{Number(comm.commission_balance).toFixed(4)} G</p>
                    </div>
                  </div>
                  <div className="flex gap-4 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Heart className="w-3 h-3" />
                      {comm.total_likes} likes
                    </span>
                    <span className="flex items-center gap-1">
                      <Eye className="w-3 h-3" />
                      {comm.total_views} views
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Withdrawal Request */}
      {totalCommission > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Request Withdrawal</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="withdraw-amount">Amount (G)</Label>
              <Input
                id="withdraw-amount"
                type="number"
                step="0.0001"
                max={totalCommission}
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
                placeholder={`Max: ${totalCommission.toFixed(4)} G`}
              />
            </div>
            <Button 
              onClick={handleWithdraw} 
              disabled={isRequesting || !withdrawAmount || parseFloat(withdrawAmount) <= 0}
              className="w-full"
            >
              {isRequesting ? 'Requesting...' : 'Request Withdrawal'}
            </Button>
            <p className="text-xs text-muted-foreground text-center">
              Withdrawal requests are manually reviewed and approved by admins
            </p>
          </CardContent>
        </Card>
      )}

      {/* Withdrawal History */}
      {withdrawalRequests.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Withdrawal History</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {withdrawalRequests.map((req) => (
                <div key={req.id} className="p-4 border rounded-lg">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <p className="font-bold">{Number(req.amount).toFixed(4)} G</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(req.requested_at).toLocaleDateString()}
                      </p>
                    </div>
                    {getStatusBadge(req.status)}
                  </div>
                  {req.admin_notes && (
                    <p className="text-sm text-muted-foreground mt-2">
                      Admin note: {req.admin_notes}
                    </p>
                  )}
                  {req.transaction_hash && (
                    <a 
                      href={`https://explorer.gravity.xyz/tx/${req.transaction_hash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-primary hover:underline mt-2 block"
                    >
                      View transaction
                    </a>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Info Card */}
      <Card className="bg-muted/50">
        <CardContent className="pt-6">
          <h4 className="font-semibold mb-2 text-sm">How Commissions Work</h4>
          <ul className="space-y-1 text-xs text-muted-foreground">
            <li>• 100 likes = 1 G commission</li>
            <li>• 100 views = 0.5 G commission</li>
            <li>• Each user can only like/view once</li>
            <li>• Commission resets when NFT is sold or transferred</li>
            <li>• Withdrawals require admin approval</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
