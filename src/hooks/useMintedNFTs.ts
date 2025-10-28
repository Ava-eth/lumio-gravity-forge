import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface MintedNFT {
  id: string;
  name: string;
  description: string | null;
  image_url: string;
  token_id: number | null;
  contract_address: string | null;
  metadata_uri: string | null;
  attributes: any;
  creator_id: string;
  collection_id: string | null;
  is_minted: boolean;
  created_at: string;
  creator_name: string | null;
  creator_avatar: string | null;
  collection_name: string | null;
}

export function useMintedNFTs() {
  const [nfts, setNfts] = useState<MintedNFT[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchMintedNFTs();
  }, []);

  const fetchMintedNFTs = async () => {
    setLoading(true);
    setError(null);
    
    try {
      // Primary source: nft_metadata table (real blockchain data)
      const { data: metadataData, error: metadataError } = await supabase
        .from('nft_metadata')
        .select('*')
        .not('owner_address', 'is', null)
        .order('last_synced_at', { ascending: false });

      if (metadataError) throw metadataError;

      // Get user info for each unique owner
      const ownerAddresses = [...new Set(metadataData?.map(nft => nft.owner_address.toLowerCase()) || [])];
      const { data: usersData } = await supabase
        .from('users')
        .select('wallet_address, display_name, avatar_url')
        .in('wallet_address', ownerAddresses);

      const userMap = new Map(
        usersData?.map(u => [u.wallet_address.toLowerCase(), u]) || []
      );

      const formattedNFTs: MintedNFT[] = (metadataData || []).map((nft: any) => {
        const owner = userMap.get(nft.owner_address.toLowerCase());
        
        return {
          id: nft.id,
          name: nft.name || `NFT #${nft.token_id}`,
          description: nft.description,
          image_url: nft.image_url,
          token_id: nft.token_id,
          contract_address: nft.collection_address,
          metadata_uri: nft.metadata_uri,
          attributes: nft.attributes || [],
          creator_id: owner?.wallet_address || '',
          collection_id: null,
          is_minted: true,
          created_at: nft.created_at || nft.last_synced_at,
          creator_name: owner?.display_name || null,
          creator_avatar: owner?.avatar_url || null,
          collection_name: null,
        };
      });

      setNfts(formattedNFTs);
    } catch (err: any) {
      console.error('Error fetching minted NFTs:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return { nfts, loading, error, refetch: fetchMintedNFTs };
}