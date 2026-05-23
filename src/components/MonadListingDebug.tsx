/**
 * Monad Listing Debug Component
 * Check if database-listed NFTs are actually listed on-chain
 * 
 * Usage: Add this to any page temporarily to debug
 */

import { useEffect, useState } from 'react';
import { useReadContract } from 'wagmi';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

const MONAD_MARKETPLACE = '0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc';
const MONAD_CHAIN_ID = 143;

const MARKETPLACE_ABI = [
  {
    inputs: [
      { name: 'collection', type: 'address' },
      { name: 'tokenId', type: 'uint256' }
    ],
    name: 'listings',
    outputs: [
      { name: 'collection', type: 'address' },
      { name: 'tokenId', type: 'uint256' },
      { name: 'seller', type: 'address' },
      { name: 'price', type: 'uint256' },
      { name: 'active', type: 'bool' },
      { name: 'isPrivate', type: 'bool' },
      { name: 'allowedBuyer', type: 'address' }
    ],
    stateMutability: 'view',
    type: 'function'
  }
] as const;

const NFT_ABI = [
  {
    inputs: [{ name: 'tokenId', type: 'uint256' }],
    name: 'ownerOf',
    outputs: [{ name: '', type: 'address' }],
    stateMutability: 'view',
    type: 'function'
  }
] as const;

interface MonadNFT {
  collection_address: string;
  token_id: number;
  name: string;
  seller_address: string;
  owner_address: string;
  price: number;
}

export function MonadListingDebug() {
  const [nfts, setNfts] = useState<MonadNFT[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchMonadListings() {
      const { data, error } = await supabase
        .from('nft_metadata')
        .select('collection_address, token_id, name, seller_address, owner_address, price')
        .eq('chain_id', MONAD_CHAIN_ID)
        .eq('is_listed', true);

      if (error) {
        console.error('Error fetching Monad listings:', error);
      } else {
        setNfts(data || []);
      }
      setLoading(false);
    }

    fetchMonadListings();
  }, []);

  if (loading) {
    return <div>Loading Monad listings...</div>;
  }

  if (nfts.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Monad Listings Debug</CardTitle>
        </CardHeader>
        <CardContent>
          <p>No Monad NFTs marked as listed in database</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>Monad Listings Debug ({nfts.length} NFTs)</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {nfts.map((nft) => (
          <NFTDebugCard key={`${nft.collection_address}-${nft.token_id}`} nft={nft} />
        ))}
      </CardContent>
    </Card>
  );
}

function NFTDebugCard({ nft }: { nft: MonadNFT }) {
  // Check on-chain NFT owner
  const { data: actualOwner } = useReadContract({
    address: nft.collection_address as `0x${string}`,
    abi: NFT_ABI,
    functionName: 'ownerOf',
    args: [BigInt(nft.token_id)],
    chainId: MONAD_CHAIN_ID,
  });

  // Check on-chain marketplace listing
  const { data: listing } = useReadContract({
    address: MONAD_MARKETPLACE as `0x${string}`,
    abi: MARKETPLACE_ABI,
    functionName: 'listings',
    args: [nft.collection_address as `0x${string}`, BigInt(nft.token_id)],
    chainId: MONAD_CHAIN_ID,
  });

  const isInMarketplace = actualOwner?.toLowerCase() === MONAD_MARKETPLACE.toLowerCase();
  const isListingActive = listing?.[4] === true;
  const contractSeller = listing?.[2];
  const contractPrice = listing?.[3];

  const allGood = isInMarketplace && isListingActive && 
    contractSeller?.toLowerCase() === nft.seller_address?.toLowerCase();

  return (
    <div className="border rounded-lg p-4 space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">{nft.name || 'Unnamed NFT'}</h3>
        <Badge variant={allGood ? 'default' : 'destructive'}>
          {allGood ? '✅ OK' : '❌ ISSUE'}
        </Badge>
      </div>

      <div className="text-sm space-y-1">
        <p className="font-mono text-xs text-muted-foreground">
          {nft.collection_address} #{nft.token_id}
        </p>

        <div className="grid grid-cols-2 gap-2 mt-2">
          <div>
            <p className="font-semibold">Database State:</p>
            <p className="text-xs">Owner: {nft.owner_address?.slice(0, 10)}...</p>
            <p className="text-xs">Seller: {nft.seller_address?.slice(0, 10)}...</p>
            <p className="text-xs">Price: {nft.price} MON</p>
          </div>

          <div>
            <p className="font-semibold">On-Chain State:</p>
            <p className="text-xs">
              Owner: {actualOwner ? `${actualOwner.slice(0, 10)}...` : 'Loading...'}
              {actualOwner && (
                <Badge variant={isInMarketplace ? 'default' : 'destructive'} className="ml-1 text-xs">
                  {isInMarketplace ? 'In MP' : 'NOT in MP'}
                </Badge>
              )}
            </p>
            <p className="text-xs">
              Listing Active: {listing ? (isListingActive ? '✅ YES' : '❌ NO') : 'Loading...'}
            </p>
            <p className="text-xs">
              Contract Seller: {contractSeller ? `${contractSeller.slice(0, 10)}...` : 'None'}
            </p>
            <p className="text-xs">
              Contract Price: {contractPrice ? `${Number(contractPrice) / 1e18} MON` : 'N/A'}
            </p>
          </div>
        </div>

        {!allGood && (
          <div className="mt-2 p-2 bg-destructive/10 rounded text-xs space-y-1">
            <p className="font-semibold text-destructive">Issues Found:</p>
            {!isInMarketplace && (
              <p>• NFT is NOT owned by marketplace contract</p>
            )}
            {!isListingActive && (
              <p>• Listing is NOT active in marketplace contract</p>
            )}
            {contractSeller && nft.seller_address && 
             contractSeller.toLowerCase() !== nft.seller_address.toLowerCase() && (
              <p>• Seller mismatch (DB: {nft.seller_address.slice(0, 10)}... vs Contract: {contractSeller.slice(0, 10)}...)</p>
            )}
          </div>
        )}

        {allGood && (
          <div className="mt-2 p-2 bg-green-500/10 rounded text-xs">
            <p className="text-green-600">✅ This NFT is correctly listed on-chain and can be delisted</p>
          </div>
        )}
      </div>
    </div>
  );
}
