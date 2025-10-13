import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useAccount } from "wagmi";
import { RefreshCw, CheckCircle } from "lucide-react";
import { ethers } from "ethers";
import { NFT_COLLECTION_FACTORY_CONFIG, NFT_COLLECTION_ABI } from "@/config/contracts";

export function SyncMintedNFTs() {
  const { address } = useAccount();
  const { toast } = useToast();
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

    try {
      setIsSyncing(true);
      setSyncedCount(0);

      // Connect provider
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const factory = new ethers.Contract(
        NFT_COLLECTION_FACTORY_CONFIG.address,
        NFT_COLLECTION_FACTORY_CONFIG.abi,
        signer,
      );

      // Step 1: Get all deployed collections
      const collections: string[] = await factory.getDeployedCollections();
      if (collections.length === 0) {
        toast({ title: "No Collections Found", description: "No NFT collections deployed yet." });
        setIsSyncing(false);
        return;
      }

      let totalSynced = 0;

      // Step 2: Loop through each collection
      for (const col of collections) {
        const nft = new ethers.Contract(col, NFT_COLLECTION_ABI, provider);

        try {
          const total = await nft.tokenCounter();
          for (let i = 0; i < Number(total); i++) {
            try {
              const owner = await nft.ownerOf(i);
              if (owner.toLowerCase() === address.toLowerCase()) {
                // ✅ Here you can push to your Supabase, display list, etc.
                console.log(`Found NFT ${i} in collection ${col}`);
                totalSynced++;
              }
            } catch {
              continue; // skip burned/nonexistent tokens
            }
          }
        } catch (err) {
          console.warn(`Skipping invalid collection ${col}:`, err);
        }
      }

      setSyncedCount(totalSynced);
      if (totalSynced > 0) {
        toast({
          title: "✅ NFTs Synced",
          description: `Found and synced ${totalSynced} NFT${totalSynced > 1 ? "s" : ""} across ${collections.length} collections.`,
        });
      } else {
        toast({ title: "All Synced", description: "No new NFTs found to sync." });
      }
    } catch (error: any) {
      console.error("Sync error:", error);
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
          Sync NFTs from all deployed collections on the blockchain to your profile. This fetches every NFT you own
          across all Lumio collections.
        </p>

        {syncedCount > 0 && (
          <div className="bg-success/10 border border-success/20 rounded-lg p-3 flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-success" />
            <span className="text-sm text-success font-medium">
              Synced {syncedCount} NFT{syncedCount > 1 ? "s" : ""}
            </span>
          </div>
        )}

        <Button onClick={syncNFTsFromBlockchain} disabled={isSyncing} className="w-full">
          {isSyncing ? (
            <>
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
              Syncing from blockchain...
            </>
          ) : (
            <>
              <RefreshCw className="w-4 h-4 mr-2" />
              Sync NFTs from All Collections
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
