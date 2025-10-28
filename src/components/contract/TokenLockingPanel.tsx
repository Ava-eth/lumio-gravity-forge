import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useERC20Token } from '@/hooks/useERC20Token';
import { Loader2, Lock } from 'lucide-react';
import { toast } from 'sonner';

interface TokenLockingPanelProps {
  tokenAddress: `0x${string}`;
}

export function TokenLockingPanel({ tokenAddress }: TokenLockingPanelProps) {
  const [amount, setAmount] = useState('');
  const [durationDays, setDurationDays] = useState('30');
  
  const { lockTokens, isPending, isConfirming } = useERC20Token(tokenAddress);

  const handleLockTokens = async () => {
    if (!amount || !durationDays) {
      toast.error('Please fill in all fields');
      return;
    }

    await lockTokens(amount, parseInt(durationDays));
  };

  const isLoading = isPending || isConfirming;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Lock className="h-5 w-5" />
          Lock Your Tokens
        </CardTitle>
        <CardDescription>
          Lock tokens for a specific duration - great for staking or long-term holding
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="lockAmount">Amount to Lock</Label>
          <Input
            id="lockAmount"
            type="number"
            placeholder="1000"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            disabled={isLoading}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="lockDuration">Lock Duration (Days)</Label>
          <Input
            id="lockDuration"
            type="number"
            placeholder="30"
            value={durationDays}
            onChange={(e) => setDurationDays(e.target.value)}
            disabled={isLoading}
          />
          <p className="text-xs text-muted-foreground">
            Tokens will be locked for {durationDays} days
          </p>
        </div>

        <Button
          onClick={handleLockTokens}
          disabled={isLoading}
          className="w-full"
        >
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Locking Tokens...
            </>
          ) : (
            <>
              <Lock className="mr-2 h-4 w-4" />
              Lock Tokens
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
