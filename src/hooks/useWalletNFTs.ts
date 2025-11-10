import { useState, useEffect } from 'react';
import { useAccount, usePublicClient } from 'wagmi';

const ERC721_ABI = [
  {
    inputs: [{ name: 'owner', type: 'address' }],
    name: 'balanceOf',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'baseURI',
    outputs: [{ name: '', type: 'string' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'tokenId', type: 'uint256' }],
    name: 'ownerOf',
    outputs: [{ name: '', type: 'address' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'tokenId', type: 'uint256' }],
    name: 'tokenURI',
    outputs: [{ name: '', type: 'string' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const;

export interface WalletNFT {
  contract_address: string;
  token_id: string;
  name: string;
  description: string;
  image_url: string;
  attributes: Array<{ trait_type: string; value: string }>;
  metadata_uri?: string;
}

export const useWalletNFTs = (walletAddress?: string) => {
  const { address: connectedAddress } = useAccount();
  const publicClient = usePublicClient();
  const targetAddress = walletAddress || connectedAddress;
  
  const [contracts, setContracts] = useState<any[]>([]);
  const [nfts, setNfts] = useState<WalletNFT[]>([]);
  const [loading, setLoading] = useState(false);

  // Fetch ALL factory contracts (not just user's deployed contracts)
  useEffect(() => {
    const fetchAllFactoryContracts = async () => {
      if (!targetAddress) return;
      
      try {
        const { supabase } = await import('@/integrations/supabase/client');
        
        // Get ALL contracts from the database (any user's contracts)
        const { data: allContracts } = await supabase
          .from('user_contracts')
          .select('contract_address, contract_name, contract_symbol, base_uri')
          .order('deployed_at', { ascending: false });
        
        console.log(`📋 Found ${allContracts?.length || 0} total factory contracts to scan`);
        setContracts(allContracts || []);
      } catch (error) {
        console.error('Error fetching factory contracts:', error);
        setContracts([]);
      }
    };

    fetchAllFactoryContracts();
  }, [targetAddress]);

  useEffect(() => {
    const fetchNFTs = async () => {
      if (!targetAddress || !contracts || contracts.length === 0 || !publicClient) {
        setNfts([]);
        setLoading(false);
        return;
      }

      setLoading(true);
      const allNFTs: WalletNFT[] = [];

      try {
        // For each contract with metadata (base_uri), check balance and fetch NFTs
        for (const contract of contracts) {
          try {
            console.log(`📡 Checking contract ${contract.contract_address} for ${targetAddress}`);
            
            // Get baseURI from blockchain using baseURI function
            let baseURI = '';
            try {
              baseURI = await publicClient.readContract({
                address: contract.contract_address as `0x${string}`,
                abi: ERC721_ABI,
                functionName: 'baseURI',
              } as any) as string;
              console.log(`📂 BaseURI from contract (baseURI): ${baseURI}`);
            } catch (baseURIError) {
              console.log(`⚠️ Could not read baseURI from contract, trying database value`);
              baseURI = contract.base_uri || '';
              console.log(`📂 BaseURI from database: ${baseURI}`);
            }

            // Normalize baseURI to ensure trailing slash for folder-based metadata
            if (baseURI && !baseURI.endsWith('/')) {
              baseURI = `${baseURI}/`;
              console.log(`✅ Normalized baseURI: ${baseURI}`);
            }

            // Get balance first (before checking metadata)
            const balance = await publicClient.readContract({
              address: contract.contract_address as `0x${string}`,
              abi: ERC721_ABI,
              functionName: 'balanceOf',
              args: [targetAddress as `0x${string}`],
            } as any);

            console.log(`💰 Balance: ${balance} NFTs`);

            if (!balance || balance === 0n) continue;

            const balanceNum = Number(balance);
            const hasMetadata = baseURI && baseURI !== '';
            
            if (!hasMetadata) {
              console.log(`⚠️ Contract ${contract.contract_address} has no metadata, will display raw blockchain data`);
            }
            
            // Try to find owned tokens by checking sequential token IDs
            let foundCount = 0;
            for (let tokenId = 0; tokenId < 100 && foundCount < balanceNum; tokenId++) {
              try {
                // Check if user owns this token
                const owner = await publicClient.readContract({
                  address: contract.contract_address as `0x${string}`,
                  abi: ERC721_ABI,
                  functionName: 'ownerOf',
                  args: [BigInt(tokenId)],
                } as any) as string;

                if (owner.toLowerCase() === targetAddress.toLowerCase()) {
                  console.log(`🎨 Found owned token ID: ${tokenId}`);
                  foundCount++;

                  let metadata: any = null;
                  let metadataUrl = '';
                  let imageUrl = '';

                  // Only try to fetch metadata if contract has baseURI
                  if (hasMetadata) {
                    // Construct metadata URL from baseURI (baseURI already has trailing /)
                    // Format: baseURI + tokenId + .json (e.g., ipfs://CID/0.json)
                    metadataUrl = `${baseURI}${tokenId}.json`;
                    
                    // Fetch metadata
                    try {
                      // Convert IPFS URI to HTTP gateway URL
                      const httpUrl = metadataUrl.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/');
                      
                      console.log(`📄 Fetching metadata from: ${httpUrl}`);
                      const response = await fetch(httpUrl);
                      
                      if (response.ok) {
                        metadata = await response.json();
                        console.log(`✅ Metadata loaded for token ${tokenId}:`, metadata);
                      } else {
                        console.error(`❌ Failed to fetch metadata (HTTP ${response.status})`);
                      }
                    } catch (metaError) {
                      console.error(`❌ Failed to fetch metadata for token ${tokenId}:`, metaError);
                    }

                    // Process image URL
                    if (metadata?.image) {
                      // Convert IPFS image to HTTP gateway
                      imageUrl = metadata.image.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/');
                    }
                  } else {
                    console.log(`📦 No metadata for token ${tokenId}, using contract info only`);
                  }

                  // Add to NFT list (with or without metadata)
                  allNFTs.push({
                    contract_address: contract.contract_address,
                    token_id: tokenId.toString(),
                    name: metadata?.name || `${contract.contract_name} #${tokenId}`,
                    description: metadata?.description || `Token from ${contract.contract_name} collection`,
                    image_url: imageUrl || '', // Empty string if no metadata
                    attributes: metadata?.attributes || [],
                    metadata_uri: metadataUrl || '',
                  });

                  // Auto-sync to database in background (even without metadata)
                  (async () => {
                    try {
                      const { supabase } = await import('@/integrations/supabase/client');
                      await supabase
                        .from('nft_metadata')
                        .upsert({
                          collection_address: contract.contract_address.toLowerCase(),
                          token_id: tokenId,
                          owner_address: targetAddress.toLowerCase(),
                          name: metadata?.name || `${contract.contract_name} #${tokenId}`,
                          description: metadata?.description || `Token from ${contract.contract_name} collection`,
                          image_url: imageUrl || '',
                          attributes: metadata?.attributes || [],
                          metadata_uri: metadataUrl || '',
                          last_synced_at: new Date().toISOString(),
                        }, {
                          onConflict: 'collection_address,token_id',
                        });
                    } catch (dbError) {
                      console.error('Background DB sync failed:', dbError);
                    }
                  })();
                }
              } catch (ownerError) {
                // Token doesn't exist or other error, continue
              }
            }
          } catch (contractError) {
            console.error(`❌ Error reading contract ${contract.contract_address}:`, contractError);
          }
        }

        console.log(`✅ Total NFTs found: ${allNFTs.length}`);
        setNfts(allNFTs);
      } catch (error) {
        console.error('❌ Error fetching wallet NFTs:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchNFTs();
  }, [targetAddress, contracts, publicClient]);

  return {
    nfts,
    loading,
    refetch: () => {
      // Will trigger useEffect
    },
  };
};
