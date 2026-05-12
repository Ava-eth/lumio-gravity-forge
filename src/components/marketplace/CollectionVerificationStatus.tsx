import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useCollectionVerification } from '@/hooks/useCollectionVerification';
import { useAccount, useReadContract } from 'wagmi';
import { CheckCircle, XCircle, Clock, Shield, AlertTriangle } from 'lucide-react';

// ABI for reading collection owner
const OWNABLE_ABI = [
  {
    inputs: [],
    name: 'owner',
    outputs: [{ name: '', type: 'address' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const;

interface CollectionVerificationStatusProps {
  collectionAddress: string;
  collectionName?: string;
  collectionSymbol?: string;
  isOwner: boolean; // NFT owner (for backward compatibility)
  chainId?: number; // Native chain of the collection (Gravity/Monad/Base)
  chainName?: string;
}

export function CollectionVerificationStatus({
  collectionAddress,
  collectionName,
  collectionSymbol,
  isOwner: isNFTOwner,
  chainId,
  chainName,
}: CollectionVerificationStatusProps) {
  const { address, isConnected } = useAccount();
  
  // Check if user is the collection contract owner (on the collection's native chain)
  const { data: collectionOwner } = useReadContract({
    address: collectionAddress as `0x${string}`,
    abi: OWNABLE_ABI,
    functionName: 'owner',
    chainId,
    query: { enabled: !!collectionAddress },
  });
  
  const isCollectionOwner = address && collectionOwner && 
    address.toLowerCase() === (collectionOwner as string).toLowerCase();
  
  // Allow verification request if user is NFT owner OR collection owner OR connected
  const canRequestVerification = isConnected && (isNFTOwner || isCollectionOwner || address);
  
  const {
    isVerifiedOnChain,
    isCheckingVerification,
    verificationRequest,
    isLoadingRequest,
    requestVerification,
  } = useCollectionVerification(collectionAddress, chainId);

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: collectionName || '',
    symbol: collectionSymbol || '',
    totalSupply: '0',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleRequestVerification = async () => {
    if (!formData.name) {
      return;
    }

    setIsSubmitting(true);
    try {
      await requestVerification(
        formData.name,
        formData.symbol,
        parseInt(formData.totalSupply) || 0
      );
      setIsDialogOpen(false);
    } catch (error) {
      console.error('Error requesting verification:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isCheckingVerification || isLoadingRequest) {
    return null;
  }

  // If already verified on-chain, show verified badge
  if (isVerifiedOnChain) {
    return (
      <Alert className="bg-green-500/10 border-green-500/20">
        <CheckCircle className="h-4 w-4 text-green-500" />
        <AlertDescription className="text-sm">
          <span className="font-semibold text-green-600 dark:text-green-400">Verified Collection</span>
          {chainName && <Badge variant="outline" className="ml-2">{chainName}</Badge>}
          <span className="text-muted-foreground ml-2">
            This collection is verified and can be listed on the Open Marketplace{chainName ? ` (${chainName} chain)` : ''}
          </span>
        </AlertDescription>
      </Alert>
    );
  }

  // Show verification request status
  if (verificationRequest) {
    if (verificationRequest.status === 'pending') {
      return (
        <Alert className="bg-yellow-500/10 border-yellow-500/20">
          <Clock className="h-4 w-4 text-yellow-500" />
          <AlertDescription className="text-sm">
            <span className="font-semibold text-yellow-600 dark:text-yellow-400">Verification Pending</span>
            <span className="text-muted-foreground ml-2">
              Your verification request is under review by admins
            </span>
          </AlertDescription>
        </Alert>
      );
    }

    if (verificationRequest.status === 'rejected') {
      return (
        <Alert className="bg-red-500/10 border-red-500/20">
          <XCircle className="h-4 w-4 text-red-500" />
          <AlertDescription className="text-sm flex flex-col gap-2">
            <div>
              <span className="font-semibold text-red-600 dark:text-red-400">Verification Rejected</span>
              <span className="text-muted-foreground ml-2">
                Your verification request was not approved
              </span>
            </div>
            {verificationRequest.admin_notes && (
              <div className="text-xs text-muted-foreground">
                <strong>Admin Notes:</strong> {verificationRequest.admin_notes}
              </div>
            )}
            {canRequestVerification && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsDialogOpen(true)}
                className="w-fit"
              >
                Request Again
              </Button>
            )}
          </AlertDescription>
        </Alert>
      );
    }

    if (verificationRequest.status === 'approved') {
      return (
        <Alert className="bg-blue-500/10 border-blue-500/20">
          <Shield className="h-4 w-4 text-blue-500" />
          <AlertDescription className="text-sm">
            <span className="font-semibold text-blue-600 dark:text-blue-400">Approved by Admin</span>
            <span className="text-muted-foreground ml-2">
              Waiting for admin to verify on-chain
            </span>
          </AlertDescription>
        </Alert>
      );
    }
  }

  // Not verified and no request - show request button for any connected user
  if (canRequestVerification) {
    return (
      <>
        <Alert className="bg-orange-500/10 border-orange-500/20">
          <AlertTriangle className="h-4 w-4 text-orange-500" />
          <AlertDescription className="text-sm flex items-center justify-between">
            <div>
              <span className="font-semibold text-orange-600 dark:text-orange-400">Not Verified</span>
              <span className="text-muted-foreground ml-2">
                This collection must be verified before listing on Open Marketplace
              </span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsDialogOpen(true)}
              className="ml-4"
            >
              Request Verification
            </Button>
          </AlertDescription>
        </Alert>

        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Request Collection Verification</DialogTitle>
              <DialogDescription>
                Submit a request to verify your collection for listing on the Open Marketplace
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div>
                <Label htmlFor="collection-name">Collection Name *</Label>
                <Input
                  id="collection-name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="My NFT Collection"
                />
              </div>

              <div>
                <Label htmlFor="collection-symbol">Collection Symbol</Label>
                <Input
                  id="collection-symbol"
                  value={formData.symbol}
                  onChange={(e) => setFormData({ ...formData, symbol: e.target.value })}
                  placeholder="MNFT"
                />
              </div>

              <div>
                <Label htmlFor="total-supply">Total Supply</Label>
                <Input
                  id="total-supply"
                  type="number"
                  value={formData.totalSupply}
                  onChange={(e) => setFormData({ ...formData, totalSupply: e.target.value })}
                  placeholder="1000"
                />
              </div>

              <div className="text-xs text-muted-foreground bg-muted p-3 rounded-md">
                <strong>Note:</strong> Your request will be reviewed by platform admins. 
                Once approved, your collection will be verified on-chain and you'll be able to list NFTs.
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleRequestVerification}
                disabled={isSubmitting || !formData.name}
              >
                {isSubmitting ? 'Submitting...' : 'Submit Request'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </>
    );
  }

  // Not owner and not verified
  return (
    <Alert className="bg-muted/50 border-border">
      <AlertTriangle className="h-4 w-4" />
      <AlertDescription className="text-sm">
        <span className="font-semibold">Not Verified</span>
        <span className="text-muted-foreground ml-2">
          This collection is not yet verified for the Open Marketplace
        </span>
      </AlertDescription>
    </Alert>
  );
}
