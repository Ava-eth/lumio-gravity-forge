import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { ExternalLink, Copy, Settings, TrendingUp, Globe, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { UserContract } from "@/hooks/useUserContracts";
import { supabase } from "@/integrations/supabase/client";
import { useState, useEffect } from "react";
import { useNFTCollection } from "@/hooks/useNFTCollection";
import { useNavigate } from "react-router-dom";
import { useReadContract } from "wagmi";
import { NFT_COLLECTION_ABI } from "@/config/contracts";
import { SyncMetadataButton } from "./SyncMetadataButton";
interface ContractManagementCardProps {
  contract: UserContract;
  onManage?: (contractAddress: string) => void;
}
export function ContractManagementCard({
  contract,
  onManage
}: ContractManagementCardProps) {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [isPublic, setIsPublic] = useState(contract.is_public || false);
  const [isTogglingPublic, setIsTogglingPublic] = useState(false);
  
  const { toggleMinting, isPending, isConfirming, isSuccess, error } = useNFTCollection(contract.contract_address);

  // Read paused state from blockchain
  const { data: paused, refetch: refetchPaused } = useReadContract({
    address: contract.contract_address as `0x${string}`,
    abi: NFT_COLLECTION_ABI,
    functionName: 'paused',
  });

  // Sync local state with blockchain paused state
  useEffect(() => {
    if (paused !== undefined) {
      // If paused is true, minting is disabled (isPublic should be false)
      // If paused is false, minting is enabled (isPublic should be true)
      setIsPublic(!paused);
    }
  }, [paused]);

  // Also sync with prop changes
  useEffect(() => {
    setIsPublic(contract.is_public || false);
  }, [contract.is_public]);
  const copyAddress = () => {
    navigator.clipboard.writeText(contract.contract_address);
    toast({
      title: "Copied!",
      description: "Contract address copied to clipboard"
    });
  };
  const viewOnExplorer = () => {
    window.open(`https://explorer.gravity.xyz/address/${contract.contract_address}`, '_blank');
  };
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };
  const mintingProgress = contract.max_supply > 0 ? contract.total_minted / contract.max_supply * 100 : 0;

  const togglePublicStatus = async (checked: boolean) => {
    setIsTogglingPublic(true);
    
    // Optimistically update UI
    setIsPublic(checked);
    
    try {
      console.log('Toggling public status to:', checked);
      
      // First, enable/disable minting on the blockchain
      const result = await toggleMinting({
        collectionAddress: contract.contract_address as `0x${string}`,
        enabled: checked
      });

      console.log('Blockchain toggle result:', result);

      // Wait a moment for blockchain confirmation
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Then update Supabase (normalize address to lowercase)
      const { error } = await supabase
        .from('user_contracts')
        .update({ is_public: checked })
        .eq('contract_address', contract.contract_address.toLowerCase());

      if (error) {
        console.error('Supabase update error:', error);
        throw error;
      }

      console.log('Supabase updated successfully');

      // Refetch paused state to sync UI
      await refetchPaused();

      toast({
        title: checked ? "Public minting enabled" : "Public minting disabled",
        description: checked 
          ? "Contract is now live for public minting. Users can mint NFTs." 
          : "Minting has been disabled for this contract",
      });
    } catch (error: any) {
      console.error('Error toggling public status:', error);
      
      // Revert UI on error
      setIsPublic(!checked);
      
      toast({
        title: "Error",
        description: error.message || "Failed to update minting status. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsTogglingPublic(false);
    }
  };
  return <Card className="hover:shadow-lg transition-shadow">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            {contract.display_image && (
              <div className="mb-3">
                <img 
                  src={contract.display_image} 
                  alt={contract.contract_name}
                  className="w-full h-32 object-cover rounded-lg"
                />
              </div>
            )}
            <CardTitle className="text-lg flex items-center gap-2">
              {contract.contract_name}
              {contract.is_verified && <Badge variant="default" className="text-xs">
                  Verified
                </Badge>}
            </CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              {contract.contract_symbol} • Deployed {formatDate(contract.deployed_at)}
            </p>
          </div>
          <div className="flex gap-1">
            <Button variant="ghost" size="sm" onClick={copyAddress} className="h-8 w-8 p-0">
              <Copy className="w-3 h-3" />
            </Button>
            <Button variant="ghost" size="sm" onClick={viewOnExplorer} className="h-8 w-8 p-0">
              <ExternalLink className="w-3 h-3" />
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-muted/30 p-3 rounded-lg">
            <div className="text-lg font-semibold text-primary">
              {contract.total_minted}
            </div>
            <div className="text-xs text-muted-foreground">
              Minted / {contract.max_supply}
            </div>
            <div className="w-full bg-background rounded-full h-1.5 mt-2">
              <div className="bg-primary h-1.5 rounded-full transition-all duration-300" style={{
              width: `${Math.min(mintingProgress, 100)}%`
            }} />
            </div>
          </div>

          <div className="bg-muted/30 p-3 rounded-lg">
            <div className="text-lg font-semibold text-primary">
              {contract.total_nfts_created}
            </div>
            <div className="text-xs text-muted-foreground">
              NFTs Created
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Mint Price:</span>
          <span className="font-medium">{contract.mint_price}G</span>
        </div>

        <div className="pt-2 border-t">
          <div className="text-xs text-muted-foreground mb-2">Contract Address</div>
          <code className="text-xs bg-muted p-2 rounded block w-full break-all">
            {contract.contract_address}
          </code>
        </div>

        <div className="pt-2 border-t">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-muted-foreground" />
              <Label htmlFor={`public-${contract.contract_id}`} className="text-sm cursor-pointer">
                Public Minting
              </Label>
            </div>
            <Switch
              id={`public-${contract.contract_id}`}
              checked={isPublic}
              onCheckedChange={togglePublicStatus}
              disabled={isTogglingPublic}
            />
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            {isPublic 
              ? "Whitelisted users can mint from this contract" 
              : "Only you can mint from this contract"}
          </p>
        </div>

        <div className="flex gap-2">
          <SyncMetadataButton contractAddress={contract.contract_address} size="sm" />
          <Button 
            variant="default" 
            size="sm" 
            className="flex-1" 
            onClick={() => navigate(`/live/${contract.contract_address}`)}
            disabled={isTogglingPublic}
          >
            {isTogglingPublic ? (
              <>
                <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                Updating...
              </>
            ) : (
              <>
                <TrendingUp className="w-3 h-3 mr-1" />
                Mint NFTs
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>;
}