import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { useAccount } from 'wagmi';
import { RefreshCw, CheckCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useUserContracts } from '@/hooks/useUserContracts';
import { useContractSync } from '@/hooks/useContractSync';

export function SyncMintedNFTs() {
  const { address } = useAccount();
  const { toast } = useToast();
  const { contracts } = useUserContracts();
  const { syncNFTsForContract } = useContractSync();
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

      // Sync NFTs for each contract
      for (const contract of contracts) {
        const result = await syncNFTsForContract(
          contract.contract_address,
          userData.id,
          contract.contract_name
        );
        
        totalSynced += result.synced;
        setSyncedCount(totalSynced);
      }

      if (totalSynced > 0) {
        toast({
          title: "✅ NFTs Synced",
          description: `Found and synced ${totalSynced} minted NFT(s) from blockchain`,
        });
        
        // Refresh the page to show synced NFTs
        setTimeout(() => window.location.reload(), 1500);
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