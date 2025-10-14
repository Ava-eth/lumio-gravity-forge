import { useEffect, useState } from 'react';
import { useAccount, useReadContract } from 'wagmi';
import { supabase } from '@/integrations/supabase/client';
import { ProfileNFTCard } from '@/components/ui/profile-nft-card';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Loader2, RefreshCw } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { SyncMintedNFTs } from './SyncMintedNFTs';
import { NFT_COLLECTION_ABI } from '@/config/contracts';
import { useContractSync } from '@/hooks/useContractSync';
import { useUserContracts } from '@/hooks/useUserContracts';

interface NFTMetadata {
  name: string;
  description: string;
  image: string;
  attributes?: Array<{ trait_type: string; value: string }>;
}

interface NFT {
  id: string;
  name: string;
  description: string | null;
  image_url: string;
  token_id: number | null;
  contract_address: string | null;
  owner_id: string;
  creator_id: string;
  attributes: any;
  price?: number | null;
  is_listed?: boolean;
  created_at: string;
}


export function ProfileNFTTab({ userId, userAddress, isOwnProfile }: { userId: string; userAddress: string; isOwnProfile: boolean }) {
  const { address } = useAccount();
  const { toast } = useToast();
  const [nfts, setNfts] = useState<NFT[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const { syncAllContractsStats } = useContractSync();
  const { contracts } = useUserContracts();

  // Fetch NFTs from database
  const fetchNFTs = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('nfts')
        .select('*')
        .eq('owner_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setNfts((data || []) as NFT[]);
    } catch (error) {
      console.error('Error fetching NFTs:', error);
      toast({
        title: "Error",
        description: "Failed to load NFTs",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  // Auto-sync contract stats on mount
  useEffect(() => {
    if (isOwnProfile && contracts.length > 0) {
      syncAllContractsStats(contracts);
    }
  }, [isOwnProfile, contracts.length]);


  useEffect(() => {
    fetchNFTs();

    // Real-time subscription
    const channel = supabase
      .channel('nfts-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'nfts',
          filter: `owner_id=eq.${userId}`
        },
        () => {
          fetchNFTs();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  if (loading) {
    return (
      <div className="flex justify-center items-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div>
      {isOwnProfile && (
        <div className="mb-6">
          <SyncMintedNFTs />
        </div>
      )}

      {nfts.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">No NFTs found</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {nfts.map((nft) => (
            <ProfileNFTCard
              key={nft.id}
              nft={nft}
              onUpdate={fetchNFTs}
              showActions={isOwnProfile}
              canSell={isOwnProfile}
            />
          ))}
        </div>
      )}
    </div>
  );
}
