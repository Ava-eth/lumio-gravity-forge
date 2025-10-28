import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Lock, Clock, Unlock } from 'lucide-react';
import { useNFTStaking } from '@/hooks/useNFTStaking';
import { formatDistanceToNow } from 'date-fns';

interface StakedNFTCardProps {
  nft: {
    collectionAddress: string;
    tokenId: number;
    name: string;
    image: string;
    stakeInfo: {
      startTime: bigint;
      unlockTime: bigint;
      autoUnlock: boolean;
      active: boolean;
    };
  };
  onUnstake?: () => void;
}

export function StakedNFTCard({ nft, onUnstake }: StakedNFTCardProps) {
  const { unstakeNFT, isUnstaking } = useNFTStaking();
  const now = Math.floor(Date.now() / 1000);
  const unlockTime = Number(nft.stakeInfo.unlockTime);
  const isLocked = now < unlockTime;
  const canUnstake = !isLocked || !nft.stakeInfo.autoUnlock;

  const handleUnstake = async () => {
    try {
      await unstakeNFT(nft.collectionAddress, nft.tokenId);
      onUnstake?.();
    } catch (error) {
      console.error('Unstake error:', error);
    }
  };

  return (
    <Card className="overflow-hidden hover:shadow-lg transition-shadow">
      <div className="relative">
        <img
          src={nft.image}
          alt={nft.name}
          className="w-full h-48 object-cover"
        />
        {isLocked && (
          <Badge className="absolute top-2 right-2 bg-yellow-500/90">
            <Lock className="w-3 h-3 mr-1" />
            Locked
          </Badge>
        )}
        {nft.stakeInfo.autoUnlock && (
          <Badge className="absolute top-2 left-2 bg-blue-500/90">
            Auto-Unlock
          </Badge>
        )}
      </div>

      <div className="p-4 space-y-3">
        <div>
          <h3 className="font-semibold text-lg">{nft.name}</h3>
          <p className="text-sm text-muted-foreground">Token ID: #{nft.tokenId}</p>
        </div>

        <div className="space-y-2 text-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Clock className="w-4 h-4" />
            <span>
              Staked {formatDistanceToNow(Number(nft.stakeInfo.startTime) * 1000, { addSuffix: true })}
            </span>
          </div>

          {unlockTime > 0 && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Unlock className="w-4 h-4" />
              <span>
                {isLocked
                  ? `Unlocks in ${formatDistanceToNow(unlockTime * 1000)}`
                  : 'Ready to unstake'}
              </span>
            </div>
          )}
        </div>

        <Button
          onClick={handleUnstake}
          disabled={!canUnstake || isUnstaking}
          className="w-full"
          variant={canUnstake ? 'default' : 'secondary'}
        >
          {isUnstaking
            ? 'Unstaking...'
            : !canUnstake
            ? 'Locked (Auto-unlock enabled)'
            : 'Unstake NFT'}
        </Button>
      </div>
    </Card>
  );
}
