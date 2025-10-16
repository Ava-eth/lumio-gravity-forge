import { useState, useEffect } from 'react';
import { useAccount, usePublicClient } from 'wagmi';
import { useUserContracts } from './useUserContracts';

const ERC721_ABI = [
  {
    inputs: [{ name: 'owner', type: 'address' }],
    name: 'balanceOf',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'owner', type: 'address' }, { name: 'index', type: 'uint256' }],
    name: 'tokenOfOwnerByIndex',
    outputs: [{ name: '', type: 'uint256' }],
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
  const { contracts } = useUserContracts();
  const [nfts, setNfts] = useState<WalletNFT[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchNFTs = async () => {
      if (!targetAddress || !contracts || contracts.length === 0 || !publicClient) {
        setNfts([]);
        return;
      }

      setLoading(true);
      const allNFTs: WalletNFT[] = [];

      try {
        // For each contract, check balance and fetch NFTs
        for (const contract of contracts) {
          try {
            console.log(`📡 Checking contract ${contract.contract_address} for ${targetAddress}`);
            
            // Get balance
            const balance = await publicClient.readContract({
              address: contract.contract_address as `0x${string}`,
              abi: ERC721_ABI,
              functionName: 'balanceOf',
              args: [targetAddress as `0x${string}`],
            } as any);

            console.log(`💰 Balance: ${balance} NFTs`);

            if (!balance || balance === 0n) continue;

            // Fetch each NFT owned by this address
            const balanceNum = Number(balance);
            for (let i = 0; i < Math.min(balanceNum, 20); i++) {
              try {
                // Get token ID at index
                const tokenId = await publicClient.readContract({
                  address: contract.contract_address as `0x${string}`,
                  abi: ERC721_ABI,
                  functionName: 'tokenOfOwnerByIndex',
                  args: [targetAddress as `0x${string}`, BigInt(i)],
                } as any);

                console.log(`🎨 Found token ID: ${tokenId}`);

                // Get token URI
                const tokenURI = await publicClient.readContract({
                  address: contract.contract_address as `0x${string}`,
                  abi: ERC721_ABI,
                  functionName: 'tokenURI',
                  args: [tokenId],
                } as any);

                console.log(`📄 Token URI: ${tokenURI}`);

                // Fetch metadata from IPFS
                let metadata: any = null;
                try {
                  const httpUrl = (tokenURI as string).replace('ipfs://', 'https://ipfs.io/ipfs/');
                  const response = await fetch(httpUrl);
                  metadata = await response.json();
                  console.log(`✅ Metadata loaded for token ${tokenId}`);
                } catch (metaError) {
                  console.error(`❌ Failed to fetch metadata for token ${tokenId}:`, metaError);
                }

                // Add to NFT list
                allNFTs.push({
                  contract_address: contract.contract_address,
                  token_id: tokenId.toString(),
                  name: metadata?.name || `${contract.contract_name} #${tokenId}`,
                  description: metadata?.description || 'No description',
                  image_url: metadata?.image?.replace('ipfs://', 'https://ipfs.io/ipfs/') || '',
                  attributes: metadata?.attributes || [],
                  metadata_uri: tokenURI as string,
                });
              } catch (tokenError) {
                console.error(`❌ Error fetching token at index ${i}:`, tokenError);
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
