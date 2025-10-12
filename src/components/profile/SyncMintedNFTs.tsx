import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { useAccount, useReadContract } from 'wagmi';
import { RefreshCw, CheckCircle } from 'lucide-react';
import { NFT_COLLECTION_ABI } from '@/config/contracts';
import { supabase } from '@/integrations/supabase/client';
import { useUserContracts } from '@/hooks/useUserContracts';

export function SyncMintedNFTs() {
  const { address } = useAccount();
  const { toast } = useToast();
  const { contracts } = useUserContracts();
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncedCount, setSyncedCount] = useState(0);

  const syncNFTsFromBlockchain = async () => {
    if (!address) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet first",
        variant: "destructive",
      });
      return;
    }

    setIsSyncing(true);
    setSyncedCount(0);
    
    try {
      // Get user ID
      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('id')
        .eq('wallet_address', address)
        .single();

      if (userError || !userData) {
        throw new Error('User not found');
      }

      let totalSynced = 0;

      // For each contract, check token balance and sync
      for (const contract of contracts) {
        try {
          // Read token counter from contract
          const response = await fetch(`https://rpc.gravity.xyz`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              jsonrpc: '2.0',
              id: 1,
              method: 'eth_call',
              params: [{
                to: contract.contract_address,
                data: '0xa87430ba' // tokenCounter() function signature
              }, 'latest']
            })
          });

          const data = await response.json();
          if (!data.result) continue;

          const tokenCounter = parseInt(data.result, 16);
          console.log(`Contract ${contract.contract_name}: ${tokenCounter} tokens minted`);

          // Check which tokens are owned by the user
          for (let tokenId = 0; tokenId < tokenCounter; tokenId++) {
            try {
              // Check if this token belongs to the user
              const ownerResponse = await fetch(`https://rpc.gravity.xyz`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  jsonrpc: '2.0',
                  id: 1,
                  method: 'eth_call',
                  params: [{
                    to: contract.contract_address,
                    data: '0x6352211e' + tokenId.toString(16).padStart(64, '0') // ownerOf(uint256)
                  }, 'latest']
                })
              });

              const ownerData = await ownerResponse.json();
              if (!ownerData.result) continue;

              const owner = '0x' + ownerData.result.slice(-40);
              
              if (owner.toLowerCase() === address.toLowerCase()) {
                // Check if NFT already exists in database
                const { data: existing } = await supabase
                  .from('nfts')
                  .select('id')
                  .eq('contract_address', contract.contract_address.toLowerCase())
                  .eq('token_id', tokenId)
                  .maybeSingle();

                if (!existing) {
                  // Fetch metadata from tokenURI
                  let nftName = `${contract.contract_name} #${tokenId}`;
                  let nftDescription = `From ${contract.contract_name} collection`;
                  let nftImage = '/lumio-logo.png'; // Default Lumio logo
                  let attributes: any[] = [];

                  try {
                    // Get tokenURI from contract
                    const tokenURIResponse = await fetch(`https://rpc.gravity.xyz`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        jsonrpc: '2.0',
                        id: 1,
                        method: 'eth_call',
                        params: [{
                          to: contract.contract_address,
                          data: '0xc87b56dd' + tokenId.toString(16).padStart(64, '0') // tokenURI(uint256)
                        }, 'latest']
                      })
                    });

                    const tokenURIData = await tokenURIResponse.json();
                    if (tokenURIData.result && tokenURIData.result !== '0x') {
                      // Decode the tokenURI (it's hex encoded string)
                      const hexString = tokenURIData.result.slice(2);
                      const tokenURI = hexString.match(/.{1,2}/g)
                        ?.map(byte => String.fromCharCode(parseInt(byte, 16)))
                        .join('')
                        .replace(/\x00/g, '');

                      if (tokenURI) {
                        // Fetch metadata from IPFS or HTTP
                        const metadataResponse = await fetch(tokenURI.includes('ipfs://') 
                          ? tokenURI.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/')
                          : tokenURI
                        );
                        
                        if (metadataResponse.ok) {
                          const metadata = await metadataResponse.json();
                          nftName = metadata.name || nftName;
                          nftDescription = metadata.description || nftDescription;
                          nftImage = metadata.image 
                            ? (metadata.image.includes('ipfs://') 
                                ? metadata.image.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/')
                                : metadata.image)
                            : nftImage;
                          attributes = metadata.attributes || [];
                        }
                      }
                    }
                  } catch (metadataError) {
                    console.log(`No metadata found for token ${tokenId}, using defaults`);
                  }

                  // Create NFT record
                  const { error: insertError } = await supabase
                    .from('nfts')
                    .insert({
                      name: nftName,
                      description: nftDescription,
                      image_url: nftImage,
                      attributes: attributes,
                      token_id: tokenId,
                      contract_address: contract.contract_address.toLowerCase(),
                      is_minted: true,
                      owner_id: userData.id,
                      creator_id: userData.id,
                    });

                  if (!insertError) {
                    totalSynced++;
                    setSyncedCount(totalSynced);
                  }
                }
              }
            } catch (tokenError) {
              console.error(`Error checking token ${tokenId}:`, tokenError);
            }
          }

          // Update contract total_minted
          await supabase
            .from('user_contracts')
            .update({ total_minted: tokenCounter })
            .eq('contract_address', contract.contract_address.toLowerCase());

        } catch (contractError) {
          console.error(`Error syncing contract ${contract.contract_name}:`, contractError);
        }
      }

      if (totalSynced > 0) {
        toast({
          title: "✅ NFTs Synced",
          description: `Found and synced ${totalSynced} minted NFT(s) from blockchain`,
        });
      } else {
        toast({
          title: "All Synced",
          description: "No new NFTs found to sync",
        });
      }

    } catch (error: any) {
      console.error('Sync error:', error);
      toast({
        title: "Sync Failed",
        description: error.message || "Failed to sync NFTs from blockchain",
        variant: "destructive",
      });
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <RefreshCw className="w-5 h-5" />
          Sync Minted NFTs
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Sync your previously minted NFTs from the blockchain to your profile. 
          This will check all your contracts and import any NFTs you own.
        </p>
        
        {syncedCount > 0 && (
          <div className="bg-success/10 border border-success/20 rounded-lg p-3 flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-success" />
            <span className="text-sm text-success font-medium">
              Synced {syncedCount} NFT{syncedCount > 1 ? 's' : ''}
            </span>
          </div>
        )}

        <Button
          onClick={syncNFTsFromBlockchain}
          disabled={isSyncing || contracts.length === 0}
          className="w-full"
        >
          {isSyncing ? (
            <>
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
              Syncing from blockchain...
            </>
          ) : (
            <>
              <RefreshCw className="w-4 h-4 mr-2" />
              Sync NFTs from Blockchain
            </>
          )}
        </Button>

        {contracts.length === 0 && (
          <p className="text-xs text-muted-foreground text-center">
            You need to have deployed contracts to sync NFTs
          </p>
        )}
      </CardContent>
    </Card>
  );
}