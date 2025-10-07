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
      const { data: nftData, error: nftError } = await supabase
        .from('nfts')
        .select(`
          *,
          creator:users!nfts_creator_id_fkey(display_name, avatar_url),
          collection:collections(name)
        `)
        .eq('is_minted', true)
        .not('contract_address', 'is', null)
        .order('created_at', { ascending: false });

      if (nftError) throw nftError;

      const formattedNFTs: MintedNFT[] = (nftData || []).map((nft: any) => ({
        id: nft.id,
        name: nft.name,
        description: nft.description,
        image_url: nft.image_url,
        token_id: nft.token_id,
        contract_address: nft.contract_address,
        metadata_uri: nft.metadata_uri,
        attributes: nft.attributes,
        creator_id: nft.creator_id,
        collection_id: nft.collection_id,
        is_minted: nft.is_minted,
        created_at: nft.created_at,
        creator_name: nft.creator?.display_name || null,
        creator_avatar: nft.creator?.avatar_url || null,
        collection_name: nft.collection?.name || null,
      }));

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