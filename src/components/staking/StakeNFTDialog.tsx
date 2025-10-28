import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useNFTStaking } from '@/hooks/useNFTStaking';
import { Clock, Lock, Zap } from 'lucide-react';

interface StakeNFTDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  nft: {
    collectionAddress: string;
    tokenId: number;
    name: string;
    image: string;
  };
}

export function StakeNFTDialog({ open, onOpenChange, nft }: StakeNFTDialogProps) {
  const [lockDays, setLockDays] = useState(30);
  const [enableAutoUnlock, setEnableAutoUnlock] = useState(false);
  const { stakeNFT, isStaking, autoUnlockFee } = useNFTStaking();

  const handleStake = async () => {
    try {
      await stakeNFT({
        collectionAddress: nft.collectionAddress,
        tokenId: nft.tokenId,
        lockPeriod: lockDays * 24 * 60 * 60, // Convert days to seconds
        enableAutoUnlock,
      });
      onOpenChange(false);
    } catch (error) {
      console.error('Stake error:', error);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="text-2xl">Stake NFT</DialogTitle>
          <DialogDescription>
            Lock your NFT for rewards. Your NFT remains in your wallet (non-custodial).
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* NFT Preview */}
          <div className="flex items-center gap-4 p-4 rounded-lg bg-muted/50">
            <img 
              src={nft.image} 
              alt={nft.name} 
              className="w-20 h-20 rounded-lg object-cover"
            />
            <div>
              <h3 className="font-semibold">{nft.name}</h3>
              <p className="text-sm text-muted-foreground">Token ID: #{nft.tokenId}</p>
            </div>
          </div>

          {/* Lock Period */}
          <div className="space-y-2">
            <Label htmlFor="lockPeriod" className="flex items-center gap-2">
              <Clock className="w-4 h-4" />
              Lock Period (Days)
            </Label>
            <Input
              id="lockPeriod"
              type="number"
              min="1"
              value={lockDays}
              onChange={(e) => setLockDays(parseInt(e.target.value) || 1)}
              placeholder="Enter days"
            />
            <p className="text-xs text-muted-foreground">
              Minimum 1 day. Longer periods may yield higher rewards.
            </p>
          </div>

          {/* Auto-Unlock Feature */}
          <div className="flex items-center justify-between p-4 rounded-lg border border-lumio-primary/20 bg-lumio-primary/5">
            <div className="flex items-start gap-3">
              <Zap className="w-5 h-5 text-lumio-primary mt-0.5" />
              <div className="space-y-1">
                <Label htmlFor="autoUnlock" className="text-base cursor-pointer">
                  Enable Auto-Unlock
                </Label>
                <p className="text-xs text-muted-foreground">
                  Automatically unstake after lock period ends
                  <br />
                  <span className="text-lumio-primary font-medium">Fee: {autoUnlockFee} G</span>
                </p>
              </div>
            </div>
            <Switch
              id="autoUnlock"
              checked={enableAutoUnlock}
              onCheckedChange={setEnableAutoUnlock}
            />
          </div>

          {/* Info Card */}
          <div className="p-4 rounded-lg bg-blue-500/10 border border-blue-500/20">
            <div className="flex items-start gap-2">
              <Lock className="w-4 h-4 text-blue-500 mt-0.5" />
              <div className="text-sm">
                <p className="font-medium text-blue-500">Non-Custodial Staking</p>
                <p className="text-muted-foreground mt-1">
                  Your NFT stays in your wallet. Staking status is recorded on-chain.
                </p>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3">
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="flex-1"
              disabled={isStaking}
            >
              Cancel
            </Button>
            <Button
              onClick={handleStake}
              disabled={isStaking}
              className="flex-1 bg-gradient-to-r from-lumio-primary to-lumio-secondary"
            >
              {isStaking ? 'Staking...' : `Stake for ${lockDays} Days`}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
