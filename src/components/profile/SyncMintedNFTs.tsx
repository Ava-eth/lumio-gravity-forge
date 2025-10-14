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
  const {
    address
  } = useAccount();
  const {
    toast
  } = useToast();
  const {
    contracts
  } = useUserContracts();
  const {
    syncNFTsForWallet
  } = useContractSync();
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncedCount, setSyncedCount] = useState(0);
  const syncNFTsFromBlockchain = async () => {
    if (!address) {
      toast({
        title: "Wallet not connected",
        description: "Please connect your wallet first",
        variant: "destructive"
      });
      return;
    }
    setIsSyncing(true);
    setSyncedCount(0);
    try {
      const result = await syncNFTsForWallet(address);
      setSyncedCount(result.synced);
      if (result.synced > 0) {
        toast({
          title: "✅ NFTs Synced",
          description: `Found and synced ${result.synced} NFT(s) from ${result.contracts} collection(s)`
        });

        // Refresh the page to show synced NFTs
        setTimeout(() => window.location.reload(), 1500);
      } else {
        toast({
          title: "All Synced",
          description: "No new NFTs found to sync"
        });
      }
    } catch (error: any) {
      console.error('Sync error:', error);
      toast({
        title: "Sync Failed",
        description: error.message || "Failed to sync NFTs from blockchain",
        variant: "destructive"
      });
    } finally {
      setIsSyncing(false);
    }
  };
  return;
}