import { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useAccount, useWriteContract, useWaitForTransactionReceipt, useReadContract } from 'wagmi';
import { parseEther, formatEther } from 'viem';
import { Zap, ExternalLink, Coins, Rocket, Package } from 'lucide-react';
import { NFT_COLLECTION_ABI, NFT_COLLECTION_FACTORY_CONFIG, PLATFORM_FEES } from '@/config/contracts';
import { useUserContracts } from '@/hooks/useUserContracts';
import { ChainBadge } from '@/components/ui/chain-badge';
import { monadChain } from '@/config/chains';
import { useSyncSingleToken } from '@/hooks/useNFTMetadata';
import { supabase } from '@/integrations/supabase/client';

export function LiveMintInterface() {
  const { address } = useAccount();
  const { toast } = useToast();
  const { contracts } = useUserContracts();
  const [selectedContract, setSelectedContract] = useState('');
  const [amount, setAmount] = useState('1');
  const [loading, setLoading] = useState(false);

  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess, data: receipt } = useWaitForTransactionReceipt({
    hash,
  });
  
  // Track last synced hash to prevent duplicate syncs
  const lastSyncedHashRef = useRef<string | null>(null);
  
  // Single token sync hook
  const { syncSingleToken } = useSyncSingleToken();

  // Get contract details
  const { data: mintPrice } = useReadContract({
    address: selectedContract as `0x${string}`,
    abi: NFT_COLLECTION_ABI,
    functionName: 'mintPrice',
    query: { enabled: !!selectedContract }
  });

  const { data: maxSupply } = useReadContract({
    address: selectedContract as `0x${string}`,
    abi: NFT_COLLECTION_ABI,
    functionName: 'maxSupply',
    query: { enabled: !!selectedContract }
  });

  const { data: tokenCounter } = useReadContract({
    address: selectedContract as `0x${string}`,
    abi: NFT_COLLECTION_ABI,
    functionName: 'tokenCounter',
    query: { enabled: !!selectedContract }
  });

  const { data: paused } = useReadContract({
    address: selectedContract as `0x${string}`,
    abi: NFT_COLLECTION_ABI,
    functionName: 'paused',
    query: { enabled: !!selectedContract }
  });

  const mintEnabled = !paused;

  // Check if user is the owner of the contract
  const { data: contractOwner } = useReadContract({
    address: selectedContract as `0x${string}`,
    abi: NFT_COLLECTION_ABI,
    functionName: 'owner',
    query: { enabled: !!selectedContract }
  });

  // Get NFT fee from factory contract
  const { data: nftFee } = useReadContract({
    address: NFT_COLLECTION_FACTORY_CONFIG.address as `0x${string}`,
    abi: NFT_COLLECTION_FACTORY_CONFIG.abi,
    functionName: 'nftFee',
  });

  const isOwner = address && contractOwner && address.toLowerCase() === contractOwner.toLowerCase();

  // Record minted NFTs in database and trigger sync after successful transaction
  useEffect(() => {
    if (isSuccess && hash && receipt && selectedContract && address && hash !== lastSyncedHashRef.current) {
      lastSyncedHashRef.current = hash;
      
      // Parse Transfer events from receipt to get exact token IDs
      const TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
      const mintedTokenIds: number[] = [];
      
      for (const log of receipt.logs) {
        if (
          log.address.toLowerCase() === selectedContract.toLowerCase() &&
          log.topics[0] === TRANSFER_TOPIC &&
          log.topics[1] === '0x0000000000000000000000000000000000000000000000000000000000000000'
        ) {
          const tokenIdHex = log.topics[3];
          const tokenId = parseInt(tokenIdHex, 16);
          mintedTokenIds.push(tokenId);
          console.log(`📦 Found minted token ID: ${tokenId}`);
        }
      }
      
      // Fallback if no events found
      if (mintedTokenIds.length === 0) {
        const currentCounter = tokenCounter ? Number(tokenCounter) : 0;
        const mintedAmount = parseInt(amount || '1');
        const startTokenId = currentCounter - mintedAmount;
        for (let i = 0; i < mintedAmount; i++) {
          mintedTokenIds.push(startTokenId + i);
        }
      }
      
      // Trigger edge function sync for each minted token
      setTimeout(async () => {
        for (let i = 0; i < mintedTokenIds.length; i++) {
          const tokenId = mintedTokenIds[i];
          console.log(`🔄 Syncing minted token #${tokenId}`);
          syncSingleToken({ collectionAddress: selectedContract, tokenId });
          if (mintedTokenIds.length > 1 && i < mintedTokenIds.length - 1) {
            await new Promise(resolve => setTimeout(resolve, 500));
          }
        }
      }, 2000);
      
      recordMintedNFTs(mintedTokenIds);
      setLoading(false);
    }
  }, [isSuccess, hash, receipt, selectedContract, address]);

  // Handle errors (including user rejections)
  useEffect(() => {
    if (error) {
      console.error('Transaction error:', error);
      setLoading(false);
      
      // Check if it's a user rejection
      const errorMessage = error.message || '';
      if (errorMessage.includes('User rejected') || errorMessage.includes('user rejected') || errorMessage.includes('User denied')) {
        toast({
          title: "Transaction cancelled",
          description: "You cancelled the transaction in your wallet",
        });
      } else {
        toast({
          title: "Transaction failed",
          description: errorMessage || "An error occurred during the transaction",
          variant: "destructive",
        });
      }
    }
  }, [error, toast]);

  const recordMintedNFTs = async (mintedTokenIds: number[]) => {
    try {
      console.log('Recording minted NFTs to database...');
      
      // Get user ID from wallet address
      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('id')
        .eq('wallet_address', address)
        .single();

      if (userError || !userData) {
        console.error('User not found:', userError);
        return;
      }

      console.log(`Creating ${mintedTokenIds.length} NFT records, token IDs: ${mintedTokenIds.join(', ')}`);

      // Create NFT records for each minted token in nft_metadata
      const nftRecords = mintedTokenIds.map(tokenId => ({
        collection_address: selectedContract.toLowerCase(),
        token_id: tokenId,
        owner_address: address!.toLowerCase(),
        name: `${selectedContractData?.contract_name || 'NFT'} #${tokenId}`,
        description: `Minted from ${selectedContractData?.contract_name} collection`,
        image_url: 'https://via.placeholder.com/400', // Placeholder until metadata is set
        is_listed: false,
        last_synced_at: new Date().toISOString()
      }));

      const { error: insertError } = await supabase
        .from('nft_metadata')
        .upsert(nftRecords, {
          onConflict: 'collection_address,token_id'
        });

      if (insertError) {
        console.error('Error inserting NFT records:', insertError);
      } else {
        console.log(`✅ Successfully recorded ${mintedTokenIds.length} NFTs in database`);
        toast({
          title: "NFTs Recorded",
          description: `${mintedTokenIds.length} NFT(s) added to your profile`,
        });
      }

      // Update contract total_minted count (use max token ID + 1 as new counter)
      const newCounter = Math.max(...mintedTokenIds) + 1;
      const { error: updateError } = await supabase
        .from('user_contracts')
        .update({ total_minted: newCounter })
        .eq('contract_address', selectedContract.toLowerCase());

      if (updateError) {
        console.error('Error updating contract stats:', updateError);
      }
    } catch (error) {
      console.error('Error recording minted NFTs:', error);
    }
  };

  const handleLiveMint = async () => {
    if (!address) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet to mint NFTs",
        variant: "destructive",
      });
      return;
    }

    if (!selectedContract) {
      toast({
        title: "No contract selected",
        description: "Please select a contract to mint from",
        variant: "destructive",
      });
      return;
    }

    if (!mintEnabled && !isOwner) {
      toast({
        title: "Minting disabled",
        description: "Minting is currently disabled for this contract",
        variant: "destructive",
      });
      return;
    }

    try {
      setLoading(true);
      
      const mintAmount = parseInt(amount);

      if (isOwner) {
        // Owner can mint for free
        writeContract({
          address: selectedContract as `0x${string}`,
          abi: NFT_COLLECTION_ABI,
          functionName: 'ownerMint',
          args: [address, BigInt(mintAmount)],
        } as any);

        toast({
          title: "Owner mint initiated",
          description: `Minting ${amount} NFT(s) for free as contract owner`,
        });
      } else {
        // Regular users pay mint price + platform fee
        const userMintPrice = mintPrice ? BigInt(mintPrice.toString()) : BigInt(0);
        const platformFee = nftFee ? BigInt(nftFee.toString()) : BigInt(0);
        const totalCost = (userMintPrice + platformFee) * BigInt(mintAmount);
        
        writeContract({
          address: selectedContract as `0x${string}`,
          abi: NFT_COLLECTION_ABI,
          functionName: 'mint',
          args: [BigInt(mintAmount)],
          value: totalCost,
        } as any);

        toast({
          title: "Public mint initiated",
          description: `Minting ${amount} NFT(s) from contract`,
        });
      }
    } catch (error: any) {
      console.error('Live mint error:', error);
      setLoading(false); // Only set to false on error
      toast({
        title: "Minting failed",
        description: error.message || "Failed to mint from contract",
        variant: "destructive",
      });
    }
    // Don't set loading to false here - let the useEffect handle it after confirmation
  };

  const isLoading = loading || isPending || isConfirming;
  const availableContracts = contracts.filter(contract => contract.contract_address);
  const selectedContractData = contracts.find(c => c.contract_address === selectedContract);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Zap className="w-6 h-6 text-primary" />
        <h2 className="text-2xl font-bold">Live Mint</h2>
      </div>
      
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Coins className="w-5 h-5" />
            Mint from Your Deployed Contracts
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Mint NFTs from your deployed contracts
          </p>
        </CardHeader>
        
        <CardContent className="space-y-6">
          {availableContracts.length === 0 ? (
            <div className="text-center py-8">
              <div className="flex flex-col items-center gap-4">
                <div className="p-4 rounded-full bg-muted">
                  <Package className="w-8 h-8 text-muted-foreground" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold mb-2">No Contracts Available</h3>
                  <p className="text-muted-foreground mb-4">
                    You need to deploy a contract first before you can mint NFTs
                  </p>
                  <Button variant="outline">
                    <Rocket className="w-4 h-4 mr-2" />
                    Deploy Your First Contract
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Contract Selection */}
              <div className="space-y-2">
                <Label htmlFor="contract-select">Select Contract</Label>
                <Select value={selectedContract} onValueChange={setSelectedContract}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a contract to mint from" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableContracts.map((contract) => (
                      <SelectItem key={contract.contract_address} value={contract.contract_address}>
                        <div className="flex items-center gap-2">
                          <span>{contract.contract_name}</span>
                          <Badge variant="secondary" className="text-xs">
                            {contract.contract_symbol}
                          </Badge>
                          <ChainBadge chainId={contract.chain_id ?? undefined} size="sm" />
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Contract Info */}
              {selectedContract && (
                <div className="bg-muted/50 p-4 rounded-lg space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Contract:</span>
                    <span className="text-sm font-mono">{selectedContractData?.contract_name}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Address:</span>
                    <span className="text-xs font-mono">{selectedContract.slice(0, 6)}...{selectedContract.slice(-4)}</span>
                  </div>
                  {mintPrice && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Mint Price:</span>
                      <span className="text-sm font-mono">{formatEther(mintPrice)} {selectedContractData?.chain_id === 8453 ? 'ETH' : selectedContractData?.chain_id === monadChain.id ? 'MON' : 'G'}</span>
                    </div>
                  )}
                  {maxSupply && tokenCounter && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Supply:</span>
                      <span className="text-sm">{tokenCounter.toString()} / {maxSupply.toString()}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Status:</span>
                    <Badge variant={mintEnabled ? "default" : "destructive"}>
                      {mintEnabled ? "Minting Enabled" : "Minting Disabled"}
                    </Badge>
                  </div>
                </div>
              )}

              {/* Amount */}
              <div className="space-y-2">
                <Label htmlFor="amount">Amount to Mint</Label>
                <Input
                  id="amount"
                  placeholder="1"
                  type="number"
                  min="1"
                  max="10"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Maximum 10 NFTs per transaction
                </p>
              </div>

              {/* Total Cost */}
              {selectedContract && (
                <div className="bg-muted/50 p-4 rounded-lg space-y-2">
                  {isOwner ? (
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Owner Mint:</span>
                      <Badge variant="default" className="font-mono">
                        FREE
                      </Badge>
                    </div>
                  ) : (
                    <>
                      {mintPrice && (
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium">Mint Price:</span>
                          <Badge variant="outline" className="font-mono text-xs">
                            {formatEther(BigInt(mintPrice.toString()) * BigInt(amount || 1))} {selectedContractData?.chain_id === 8453 ? 'ETH' : selectedContractData?.chain_id === monadChain.id ? 'MON' : 'G'}
                          </Badge>
                        </div>
                      )}
                      {nftFee && (
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium">Platform Fee:</span>
                          <Badge variant="outline" className="font-mono text-xs">
                            {formatEther(BigInt(nftFee.toString()) * BigInt(amount || 1))} {selectedContractData?.chain_id === 8453 ? 'ETH' : selectedContractData?.chain_id === monadChain.id ? 'MON' : 'G'}
                          </Badge>
                        </div>
                      )}
                      {mintPrice && nftFee && (
                        <div className="flex items-center justify-between pt-2 border-t">
                          <span className="text-sm font-medium">Total Cost:</span>
                          <Badge variant="default" className="font-mono">
                            {formatEther((BigInt(mintPrice.toString()) + BigInt(nftFee.toString())) * BigInt(amount || 1))} {selectedContractData?.chain_id === 8453 ? 'ETH' : selectedContractData?.chain_id === monadChain.id ? 'MON' : 'G'}
                          </Badge>
                        </div>
                      )}
                    </>
                  )}
                  <p className="text-xs text-muted-foreground mt-1">
                    {isOwner ? "You're the contract owner - mint for free!" : `Price will be paid in ${selectedContractData?.chain_id === monadChain.id ? 'MON on Monad' : 'G on Gravity Chain'}`}
                  </p>
                </div>
              )}

              {/* Mint Button */}
              <Button
                onClick={handleLiveMint}
                disabled={isLoading || !selectedContract || (!mintEnabled && !isOwner) || !amount}
                className="w-full"
              >
                {isLoading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                    {isConfirming ? 'Confirming...' : 'Minting...'}
                  </>
                ) : (
                  <>
                    <Zap className="w-4 h-4 mr-2" />
                    {isOwner ? 'Owner Mint' : 'Public Mint'} {amount || 1} NFT{parseInt(amount || '1') > 1 ? 's' : ''}
                  </>
                )}
              </Button>

              {/* Success Message */}
              {isSuccess && (
                <div className="bg-success/10 border border-success/20 rounded-lg p-4">
                  <p className="text-success text-sm font-medium">
                    ✅ NFT{parseInt(amount || '1') > 1 ? 's' : ''} minted successfully!
                  </p>
                  {hash && (
                    <a
                      href={`${selectedContractData?.chain_id === monadChain.id ? 'https://explorer.monad.xyz' : 'https://explorer.gravity.xyz'}/tx/${hash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-success hover:text-success/80 text-xs flex items-center gap-1 mt-1"
                    >
                      View transaction <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}