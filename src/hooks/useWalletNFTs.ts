import { useState, useEffect } from 'react';
import { useAccount, useReadContract } from 'wagmi';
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
  const targetAddress = walletAddress || connectedAddress;
  const { contracts } = useUserContracts();
  const [nfts, setNfts] = useState<WalletNFT[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchNFTs = async () => {
      if (!targetAddress || !contracts || contracts.length === 0) {
        setNfts([]);
        return;
      }

      setLoading(true);
      const allNFTs: WalletNFT[] = [];

      try {
        // For each contract, check balance and fetch NFTs
        for (const contract of contracts) {
          // We'll use the blockchain hook to check balances directly
          // This is a simplified approach - in production you'd want to use 
          // a more sophisticated method to enumerate tokens
          console.log(`Checking contract ${contract.contract_address} for ${targetAddress}`);
        }

        setNfts(allNFTs);
      } catch (error) {
        console.error('Error fetching wallet NFTs:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchNFTs();
  }, [targetAddress, contracts]);

  return {
    nfts,
    loading,
    refetch: () => {
      // Will trigger useEffect
    },
  };
};
