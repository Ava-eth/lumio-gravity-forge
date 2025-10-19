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
  
  // Get contracts from Supabase for the target wallet
  const [contracts, setContracts] = useState<any[]>([]);
  const [nfts, setNfts] = useState<WalletNFT[]>([]);
  const [loading, setLoading] = useState(false);

  // Fetch contracts for the target wallet
  useEffect(() => {
    const fetchContracts = async () => {
      if (!targetAddress) return;
      
      try {
        const { supabase } = await import('@/integrations/supabase/client');
        const { data: userData } = await supabase
          .from('users')
          .select('id')
          .eq('wallet_address', targetAddress)
          .maybeSingle();

        if (!userData) {
          setContracts([]);
          return;
        }

        const { data } = await supabase
          .rpc('get_user_contracts_with_stats', { user_wallet: targetAddress });
        
        setContracts(data || []);
      } catch (error) {
        console.error('Error fetching contracts:', error);
        setContracts([]);
      }
    };

    fetchContracts();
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

            // Skip if no metadata
            if (!baseURI || baseURI === '') {
              console.log(`⏭️ Skipping contract ${contract.contract_address} - no baseURI`);
              continue;
            }
            
            // Get balance
            const balance = await publicClient.readContract({
              address: contract.contract_address as `0x${string}`,
              abi: ERC721_ABI,
              functionName: 'balanceOf',
              args: [targetAddress as `0x${string}`],
            } as any);

            console.log(`💰 Balance: ${balance} NFTs`);

            if (!balance || balance === 0n) continue;

            const balanceNum = Number(balance);
            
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

                  // Construct metadata URL from baseURI
                  // Handle both folder-based (ipfs://hash/) and file-based URIs
                  let metadataUrl = baseURI.endsWith('/') 
                    ? `${baseURI}${tokenId}`
                    : `${baseURI}/${tokenId}`;
                  
                  // Fetch metadata
                  let metadata: any = null;
                  try {
                    // Convert IPFS URI to HTTP gateway URL
                    let httpUrl = metadataUrl.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/');
                    
                    // Try with .json extension first
                    console.log(`📄 Fetching metadata from: ${httpUrl}.json`);
                    let response = await fetch(`${httpUrl}.json`);
                    
                    // If .json fails, try without extension
                    if (!response.ok) {
                      console.log(`⚠️ Failed with .json, trying without extension: ${httpUrl}`);
                      response = await fetch(httpUrl);
                    }
                    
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
                  let imageUrl = '';
                  if (metadata?.image) {
                    // Convert IPFS image to HTTP gateway
                    imageUrl = metadata.image.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/');
                  }

                  // Add to NFT list
                  allNFTs.push({
                    contract_address: contract.contract_address,
                    token_id: tokenId.toString(),
                    name: metadata?.name || `${contract.contract_name} #${tokenId}`,
                    description: metadata?.description || 'No description',
                    image_url: imageUrl,
                    attributes: metadata?.attributes || [],
                    metadata_uri: metadataUrl,
                  });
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
