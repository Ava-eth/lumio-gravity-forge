import { useState } from 'react';
import { useWriteContract, useWaitForTransactionReceipt, useAccount } from 'wagmi';
import { parseEther } from 'viem';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from './use-toast';
import IPFSService from '@/services/ipfs';

const DEBUG = import.meta.env.DEV && false;

interface MintNFTParams {
  contractAddress: string;
  name: string;
  description: string;
  image: File;
  attributes: Array<{ trait_type: string; value: string }>;
  mintPrice: number;
}

interface BatchMintParams {
  contractAddress: string;
  amount: number;
  baseURI: string;
  mintPrice: number;
}

// ERC721 ABI for minting
const ERC721_ABI = [
  {
    "inputs": [
      { "name": "to", "type": "address" },
      { "name": "tokenURI", "type": "string" }
    ],
    "name": "mint",
    "outputs": [{ "name": "", "type": "uint256" }],
    "stateMutability": "payable",
    "type": "function"
  },
  {
    "inputs": [
      { "name": "to", "type": "address" },
      { "name": "amount", "type": "uint256" },
      { "name": "baseURI", "type": "string" }
    ],
    "name": "batchMint",
    "outputs": [{ "name": "", "type": "uint256[]" }],
    "stateMutability": "payable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "totalSupply",
    "outputs": [{ "name": "", "type": "uint256" }],
    "stateMutability": "view",
    "type": "function"
  }
] as const;

export function useRealNFTMinting() {
  const [isUploading, setIsUploading] = useState(false);
  const { address } = useAccount();
  const { toast } = useToast();
  
  const { 
    writeContract, 
    data: hash, 
    isPending: isMintPending,
    error: mintError 
  } = useWriteContract();

  const { 
    isLoading: isConfirming, 
    isSuccess: isConfirmed,
    error: confirmError 
  } = useWaitForTransactionReceipt({
    hash,
  });

  // Upload metadata to IPFS and mint NFT
  const mintNFT = async (params: MintNFTParams) => {
    if (!address) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet to mint NFTs",
        variant: "destructive"
      });
      return;
    }

    let imageURI = '';
    let metadataURI = '';
    
    try {
      setIsUploading(true);
      toast({
        title: "Minting NFT...",
        description: "Please confirm the transaction in your wallet"
      });

      // First, initiate the mint transaction WITHOUT metadata
      // This prevents uploading metadata if minting fails
      const tempMetadata = {
        name: params.name,
        description: params.description,
        image: '',
        attributes: params.attributes
      };

      writeContract({
        address: params.contractAddress as `0x${string}`,
        abi: ERC721_ABI,
        functionName: 'mint',
        args: [address, ''], // Empty tokenURI for now
        value: parseEther(params.mintPrice.toString()),
        chain: undefined,
        account: address
      });

      setIsUploading(false);

    } catch (error: any) {
      DEBUG && console.error('Minting error:', error);
      setIsUploading(false);
      toast({
        title: "Minting failed",
        description: error.message || "Failed to mint NFT",
        variant: "destructive"
      });
    }
  };

  // Upload metadata after successful mint
  const uploadMetadataAfterMint = async (params: MintNFTParams, tokenId: number) => {
    try {
      toast({
        title: "Uploading metadata to IPFS...",
        description: "Your NFT was minted! Now uploading metadata..."
      });

      // Upload image to IPFS via Pinata
      DEBUG && console.log('📤 Uploading image to IPFS via Pinata...');
      const imageResult = await IPFSService.uploadFile(params.image);
      DEBUG && console.log('✅ Image uploaded to IPFS:', imageResult.url);
      const imageURI = imageResult.url;
      
      // Create metadata object
      const metadata = {
        name: params.name,
        description: params.description,
        image: imageURI,
        attributes: params.attributes,
        external_url: '',
        background_color: ''
      };

      // Upload metadata to IPFS via Pinata
      DEBUG && console.log('📤 Uploading metadata to IPFS via Pinata...');
      const metadataResult = await IPFSService.uploadJSON(metadata);
      DEBUG && console.log('✅ Metadata uploaded to IPFS:', metadataResult.url);
      const metadataURI = metadataResult.url;

      // Store NFT data in nft_metadata (blockchain-synced table)
      DEBUG && console.log('💾 Saving NFT to database with metadata...');
      const { error: dbError } = await supabase
        .from('nft_metadata')
        .upsert({
          collection_address: params.contractAddress.toLowerCase(),
          token_id: tokenId,
          owner_address: address.toLowerCase(),
          name: params.name,
          description: params.description,
          image_url: imageURI,
          metadata_uri: metadataURI,
          price: params.mintPrice,
          attributes: params.attributes,
          is_listed: false,
          last_synced_at: new Date().toISOString()
        }, {
          onConflict: 'collection_address,token_id'
        });
      
      if (dbError) {
        DEBUG && console.error('❌ Database error:', dbError);
      } else {
        toast({
          title: "NFT minted successfully!",
          description: `Token ID ${tokenId} with metadata uploaded`
        });
      }

    } catch (error: any) {
      DEBUG && console.error('Metadata upload error:', error);
      toast({
        title: "Metadata upload failed",
        description: "NFT was minted but metadata upload failed. You can retry later.",
        variant: "destructive"
      });
    }
  };

  // Batch mint NFTs
  const batchMint = async (params: BatchMintParams) => {
    if (!address) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet to mint NFTs",
        variant: "destructive"
      });
      return;
    }

    try {
      toast({
        title: "Batch minting...",
        description: "Please confirm the transaction in your wallet"
      });

      const totalPrice = params.mintPrice * params.amount;

      writeContract({
        address: params.contractAddress as `0x${string}`,
        abi: ERC721_ABI,
        functionName: 'batchMint',
        args: [address, BigInt(params.amount), params.baseURI],
        value: parseEther(totalPrice.toString()),
        chain: undefined,
        account: address
      });

    } catch (error: any) {
      DEBUG && console.error('Batch minting error:', error);
      toast({
        title: "Batch minting failed",
        description: error.message || "Failed to batch mint NFTs",
        variant: "destructive"
      });
    }
  };

  // Update NFT data when transaction is confirmed
  const updateNFTOnConfirmation = async (tokenId: number, contractAddress: string) => {
    if (hash && isConfirmed) {
      // Update nft_metadata with token_id after minting
      await supabase
        .from('nft_metadata')
        .update({
          token_id: tokenId,
          last_synced_at: new Date().toISOString()
        })
        .eq('collection_address', contractAddress.toLowerCase())
        .eq('token_id', tokenId);

      toast({
        title: "NFT minted successfully!",
        description: `Your NFT has been minted with token ID ${tokenId}`
      });
    }
  };

  return {
    mintNFT,
    batchMint,
    updateNFTOnConfirmation,
    uploadMetadataAfterMint,
    hash,
    isMintPending,
    isUploading,
    isConfirming,
    isConfirmed,
    error: mintError || confirmError
  };
}