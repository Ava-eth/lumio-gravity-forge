import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useERC20Token } from '@/hooks/useERC20Token';
import { Loader2, Lock, Unlock } from 'lucide-react';
import { toast } from 'sonner';

interface TokenVestingPanelProps {
  tokenAddress: `0x${string}`;
}

export function TokenVestingPanel({ tokenAddress }: TokenVestingPanelProps) {
  const [beneficiary, setBeneficiary] = useState('');
  const [amount, setAmount] = useState('');
  const [cliffDays, setCliffDays] = useState('30');
  const [durationDays, setDurationDays] = useState('365');
  
  const { createVestingSchedule, isPending, isConfirming } = useERC20Token(tokenAddress);

  const handleCreateVesting = async () => {
    if (!beneficiary || !amount || !cliffDays || !durationDays) {
      toast.error('Please fill in all fields');
      return;
    }

    if (!beneficiary.startsWith('0x') || beneficiary.length !== 42) {
      toast.error('Invalid beneficiary address');
      return;
    }

    await createVestingSchedule(beneficiary, amount, parseInt(cliffDays), parseInt(durationDays));
  };

  const isLoading = isPending || isConfirming;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Lock className="h-5 w-5" />
          Create Vesting Schedule
        </CardTitle>
        <CardDescription>
          Lock tokens for a beneficiary with a vesting period
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="beneficiary">Beneficiary Address</Label>
          <Input
            id="beneficiary"
            placeholder="0x..."
            value={beneficiary}
            onChange={(e) => setBeneficiary(e.target.value)}
            disabled={isLoading}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="amount">Amount of Tokens</Label>
          <Input
            id="amount"
            type="number"
            placeholder="1000"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            disabled={isLoading}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="cliff">Cliff Period (Days)</Label>
            <Input
              id="cliff"
              type="number"
              placeholder="30"
              value={cliffDays}
              onChange={(e) => setCliffDays(e.target.value)}
              disabled={isLoading}
            />
            <p className="text-xs text-muted-foreground">
              No tokens released before this period
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="duration">Total Duration (Days)</Label>
            <Input
              id="duration"
              type="number"
              placeholder="365"
              value={durationDays}
              onChange={(e) => setDurationDays(e.target.value)}
              disabled={isLoading}
            />
            <p className="text-xs text-muted-foreground">
              Total vesting period
            </p>
          </div>
        </div>

        <Button
          onClick={handleCreateVesting}
          disabled={isLoading}
          className="w-full"
        >
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Creating Vesting Schedule...
            </>
          ) : (
            <>
              <Unlock className="mr-2 h-4 w-4" />
              Create Vesting Schedule
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
