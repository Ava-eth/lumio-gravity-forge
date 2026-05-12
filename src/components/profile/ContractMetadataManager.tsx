import { useState, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Upload, ExternalLink, FileJson, CheckCircle2 } from 'lucide-react';
import { useWallet } from '@/hooks/useWallet';
import { useWriteContract, useWaitForTransactionReceipt, useSwitchChain, useChainId } from 'wagmi';
import { NFT_COLLECTION_ABI } from '@/config/contracts';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCollectionChain } from '@/hooks/useCollectionChain';

interface ContractMetadataManagerProps {
  contractAddress: string;
  contractName: string;
}

export function ContractMetadataManager({ contractAddress, contractName }: ContractMetadataManagerProps) {
  const { toast } = useToast();
  const { address } = useWallet();
  const { getTxUrl, chainId: targetChainId, chainName } = useCollectionChain(contractAddress);
  const currentChainId = useChainId();
  const { switchChainAsync } = useSwitchChain();
  const queryClient = useQueryClient();
  const [metadataURI, setMetadataURI] = useState<string>('');
  const [settingBaseURI, setSettingBaseURI] = useState(false);

  const { writeContract, data: hash, isPending: isContractPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({
    hash,
  });

  const handleSetBaseURI = async () => {
    if (!metadataURI || metadataURI.trim() === '') {
      toast({
        title: "No metadata URI provided",
        description: "Please enter a metadata URI",
        variant: "destructive"
      });
      return;
    }

    if (!address) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet to continue",
        variant: "destructive"
      });
      return;
    }

    setSettingBaseURI(true);

    try {
      // Normalize URI: ensure it ends with "/" for folder-based metadata
      let normalizedURI = metadataURI.trim();
      if (!normalizedURI.endsWith('/')) {
        normalizedURI = `${normalizedURI}/`;
        console.log(`✅ Normalized URI: ${normalizedURI}`);
      }
      
      console.log('Setting base URI:', normalizedURI, 'on chain', targetChainId, chainName);

      // Auto-switch wallet to the collection's native chain
      if (currentChainId !== targetChainId) {
        try {
          toast({ title: `Switching to ${chainName}`, description: `Collection lives on ${chainName} (chainId ${targetChainId}).` });
          await switchChainAsync({ chainId: targetChainId });
        } catch (e: any) {
          throw new Error(`Please switch your wallet to ${chainName} (chainId ${targetChainId}) and try again.`);
        }
      }

      // Call setBaseURI on the contract FIRST (verify ownership on-chain)
      writeContract({
        address: contractAddress as `0x${string}`,
        abi: NFT_COLLECTION_ABI,
        functionName: 'setBaseURI',
        args: [normalizedURI],
        chainId: targetChainId,
      } as any);

    } catch (error: any) {
      console.error('Set base URI error:', error);
      toast({
        title: "Failed to set base URI",
        description: error.message || "Failed to set base URI on contract",
        variant: "destructive"
      });
      setSettingBaseURI(false);
    }
  };

  // Update when transaction is confirmed - Update DB AFTER on-chain success
  useEffect(() => {
    const updateDatabase = async () => {
      if (isConfirmed && hash && metadataURI && settingBaseURI) {
        setSettingBaseURI(false);
        
        try {
          // Normalize URI before storing in DB
          let normalizedURI = metadataURI.trim();
          if (!normalizedURI.endsWith('/')) {
            normalizedURI = `${normalizedURI}/`;
          }
          
          // Now update Supabase AFTER blockchain confirmation (normalize address)
          const { error: dbError } = await supabase
            .from('user_contracts')
            .update({ base_uri: normalizedURI })
            .eq('contract_address', contractAddress.toLowerCase());

          if (dbError) {
            console.error('Database update error:', dbError);
            toast({
              title: "Warning",
              description: "Blockchain updated but database sync failed. Please refresh.",
              variant: "destructive"
            });
            return;
          }

          console.log('✅ Database synced with blockchain');
          
          // Invalidate queries to refresh UI
          queryClient.invalidateQueries({ queryKey: ['user-contracts'] });
          queryClient.invalidateQueries({ queryKey: ['wallet-nfts'] });
          
          toast({
            title: "Base URI updated",
            description: `Metadata URI set to: ${normalizedURI}`,
          });
        } catch (error) {
          console.error('Error updating database:', error);
        }
      }
    };
    
    updateDatabase();
  }, [isConfirmed, hash, metadataURI, contractAddress, settingBaseURI, toast, queryClient]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Upload className="w-5 h-5" />
          Set Collection Base URI
        </CardTitle>
        <CardDescription>
          Set the metadata base URI for your NFT collection on-chain
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Contract Info */}
        <div className="p-3 bg-muted rounded-lg space-y-1">
          <div className="text-sm font-medium">{contractName}</div>
          <div className="text-xs text-muted-foreground font-mono">{contractAddress}</div>
        </div>

        {/* Set Metadata URI */}
        <div className="space-y-3 p-4 border rounded-lg">
          <div className="flex items-center gap-2">
            <div>
              <h3 className="font-semibold flex items-center gap-2">
                <FileJson className="w-4 h-4" />
                Set Metadata Base URI
              </h3>
              <p className="text-xs text-muted-foreground">Enter the IPFS metadata folder URI (e.g., ipfs://CID/)</p>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="metadata-uri">Metadata Base URI</Label>
            <Input
              id="metadata-uri"
              type="text"
              placeholder="ipfs://QmXXX.../ or https://gateway.pinata.cloud/ipfs/QmXXX.../"
              value={metadataURI}
              onChange={(e) => setMetadataURI(e.target.value)}
              disabled={settingBaseURI || isContractPending || isConfirming}
            />
            <p className="text-xs text-muted-foreground">
              Make sure your metadata URI ends with a "/" (e.g., ipfs://QmXXX.../)
            </p>
          </div>

          {/* Transaction Status */}
          {(isContractPending || isConfirming || isConfirmed) && (
            <div className="p-3 bg-muted rounded-lg space-y-2">
              <div className="text-sm font-medium flex items-center gap-2">
                {isConfirmed ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-green-500" />
                    Transaction Confirmed
                  </>
                ) : (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {isContractPending ? 'Awaiting wallet confirmation...' : 'Confirming transaction...'}
                  </>
                )}
              </div>
              {hash && (
                <a
                  href={getTxUrl(hash)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-primary hover:underline flex items-center gap-1"
                >
                  View Transaction <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          )}

          <Button
            onClick={handleSetBaseURI}
            disabled={!metadataURI || settingBaseURI || isContractPending || isConfirming || isConfirmed}
            className="w-full"
          >
            {isContractPending || isConfirming ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                {isContractPending ? 'Confirm in Wallet' : 'Confirming...'}
              </>
            ) : isConfirmed ? (
              <>
                <CheckCircle2 className="w-4 h-4 mr-2" />
                Base URI Set
              </>
            ) : (
              <>
                <Upload className="w-4 h-4 mr-2" />
                Set Base URI on Contract
              </>
            )}
          </Button>
        </div>

        {/* Instructions */}
        <div className="text-xs text-muted-foreground space-y-2 pt-2 border-t">
          <div className="font-medium">Important:</div>
          <ul className="list-disc list-inside space-y-1">
            <li>The base URI must end with a "/" (e.g., ipfs://QmXXX.../)</li>
            <li>Metadata files must be named 0.json, 1.json, 2.json, etc.</li>
            <li>The contract will append tokenId + ".json" to the base URI</li>
            <li>Example: baseURI = "ipfs://Qm.../" → tokenURI(0) = "ipfs://Qm.../0.json"</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
