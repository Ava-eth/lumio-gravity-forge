import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { ExternalLink, Copy, Settings, TrendingUp, Globe, Loader2, CheckCircle, Clock, Coins, Users, Hash, Calendar, Star } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { UserContract } from "@/hooks/useUserContracts";
import { supabase } from "@/integrations/supabase/client";
import { useState, useEffect } from "react";
import { ChainBadge } from "@/components/ui/chain-badge";
import { getExplorerUrl, monadChain } from "@/config/chains";
import { useNFTCollection } from "@/hooks/useNFTCollection";
import { useNavigate } from "react-router-dom";
import { useReadContract } from "wagmi";
import { NFT_COLLECTION_ABI, MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from "@/config/contracts";
import { SyncMetadataButton } from "./SyncMetadataButton";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useWallet } from "@/hooks/useWallet";
import { useCollectionMintLimit, useUpdateMintLimit } from "@/hooks/useMintLimit";
import { format } from "date-fns";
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
  const queryClient = useQueryClient();
  const { address } = useWallet();
  const [isPublic, setIsPublic] = useState(contract.is_public || false);
  const [isTogglingPublic, setIsTogglingPublic] = useState(false);
  const [isTogglingWhitelist, setIsTogglingWhitelist] = useState(false);
  const [mintLimitInput, setMintLimitInput] = useState<string>('');
  
  // Mint schedule state
  const [mintStartDate, setMintStartDate] = useState<string>((contract as any).mint_start_date?.slice(0, 16) || '');
  const [mintEndDate, setMintEndDate] = useState<string>((contract as any).mint_end_date?.slice(0, 16) || '');
  const [isFeatured, setIsFeatured] = useState<boolean>((contract as any).is_featured || false);
  const [isSavingSchedule, setIsSavingSchedule] = useState(false);
  
  // Mint limit hooks
  const { data: mintLimitData } = useCollectionMintLimit(contract.contract_address);
  const updateMintLimit = useUpdateMintLimit();
  
  // Sync mint limit input with data
  useEffect(() => {
    if (mintLimitData?.limit !== undefined) {
      setMintLimitInput(mintLimitData.limit === 0 ? '' : String(mintLimitData.limit));
    }
  }, [mintLimitData?.limit]);
  
  const { 
    toggleMinting, 
    toggleWhitelist, 
    mintEnabled,
    whitelistEnabled,
    isPending, 
    isConfirming, 
    isSuccess, 
    error 
  } = useNFTCollection(contract.contract_address);

  const contractChainId = contract.chain_id || 1625;

  // Check if collection is allowed in marketplace
  const { data: isCollectionAllowed } = useReadContract({
    address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
    abi: MARKETPLACE_ABI,
    functionName: 'allowedCollections',
    args: [contract.contract_address as `0x${string}`],
    chainId: contractChainId,
  });

  // Check existing verification request
  const { data: existingRequest } = useQuery({
    queryKey: ['verification-request', contract.contract_address],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('collection_verification_requests')
        .select('*')
        .eq('contract_address', contract.contract_address.toLowerCase())
        .eq('owner_wallet', address?.toLowerCase())
        .order('requested_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error && error.code !== 'PGRST116') throw error;
      return data;
    },
    enabled: !!address
  });

  // Request verification mutation
  const requestVerificationMutation = useMutation({
    mutationFn: async () => {
      if (!address) throw new Error('Wallet not connected');

      const { error } = await supabase
        .from('collection_verification_requests')
        .insert({
          contract_address: contract.contract_address.toLowerCase(),
          contract_name: contract.contract_name,
          contract_symbol: contract.contract_symbol,
          owner_wallet: address.toLowerCase(),
          mint_price: contract.mint_price,
          total_supply: contract.max_supply,
          status: 'pending'
        });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['verification-request'] });
      toast({
        title: "Verification Requested",
        description: "Your collection has been submitted for verification. An admin will review it soon.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Request Failed",
        description: error.message,
        variant: "destructive",
      });
    }
  });

  // Read paused state from blockchain
  const { data: paused, refetch: refetchPaused } = useReadContract({
    address: contract.contract_address as `0x${string}`,
    abi: NFT_COLLECTION_ABI,
    functionName: 'paused',
    chainId: contractChainId,
  });

  // Read actual minted count from blockchain (tokenCounter)
  const { data: blockchainMintedCount } = useReadContract({
    address: contract.contract_address as `0x${string}`,
    abi: NFT_COLLECTION_ABI,
    functionName: 'tokenCounter',
    chainId: contractChainId,
  });

  // Use blockchain data if available, fallback to database
  const actualMintedCount = blockchainMintedCount !== undefined 
    ? Number(blockchainMintedCount) 
    : contract.total_minted;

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
    const url = getExplorerUrl(contract.chain_id || 1625, contract.contract_address);
    window.open(url, '_blank');
  };
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };
  const mintingProgress = contract.max_supply > 0 ? actualMintedCount / contract.max_supply * 100 : 0;

  const togglePublicStatus = async (checked: boolean) => {
    setIsTogglingPublic(true);
    
    // Optimistically update UI
    setIsPublic(checked);
    
    try {
      console.log('Toggling public status to:', checked);
      
      // Update visibility in database first
      const { error: dbError } = await supabase
        .from('user_contracts')
        .update({ is_public: checked })
        .eq('contract_address', contract.contract_address.toLowerCase());

      if (dbError) {
        console.error('Supabase update error:', dbError);
        throw dbError;
      }

      console.log('Database updated successfully - Collection is now', checked ? 'visible on Live page' : 'hidden from Live page');

      toast({
        title: checked ? "Collection is now public" : "Collection is now private",
        description: checked 
          ? "Collection is now visible on the Live page. Use the minting toggle below to enable minting." 
          : "Collection is now hidden from the Live page.",
      });
    } catch (error: any) {
      console.error('Error toggling public status:', error);
      
      // Revert UI on error
      setIsPublic(!checked);
      
      toast({
        title: "Error",
        description: error.message || "Failed to update collection visibility. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsTogglingPublic(false);
    }
  };

  const toggleMintingStatus = async (checked: boolean) => {
    setIsTogglingPublic(true); // Reuse the same loading state
    
    try {
      console.log('Toggling minting to:', checked);
      
      // Toggle minting on blockchain
      await toggleMinting({
        collectionAddress: contract.contract_address as `0x${string}`,
        enabled: checked  // true = enable minting, false = disable minting
      });

      console.log('Blockchain toggle result: minting is now', checked ? 'enabled' : 'disabled');

      // Wait for blockchain confirmation
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Refetch paused state to sync UI
      await refetchPaused();

      toast({
        title: checked ? "Minting enabled" : "Minting disabled",
        description: checked 
          ? "Users can now mint NFTs from this collection." 
          : "Minting is now disabled. Only owner can mint.",
      });
    } catch (error: any) {
      console.error('Error toggling minting:', error);
      
      toast({
        title: "Error",
        description: error.message || "Failed to toggle minting. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsTogglingPublic(false);
    }
  };

  // Save mint schedule settings
  const saveMintSchedule = async () => {
    setIsSavingSchedule(true);
    try {
      const updateData: Record<string, any> = {
        is_featured: isFeatured,
      };
      
      // Handle start date
      if (mintStartDate) {
        updateData.mint_start_date = new Date(mintStartDate).toISOString();
      } else {
        updateData.mint_start_date = null;
      }
      
      // Handle end date
      if (mintEndDate) {
        updateData.mint_end_date = new Date(mintEndDate).toISOString();
      } else {
        updateData.mint_end_date = null;
      }
      
      const { error } = await supabase
        .from('user_contracts')
        .update(updateData)
        .eq('contract_address', contract.contract_address.toLowerCase());

      if (error) throw error;

      toast({
        title: "Mint Schedule Saved",
        description: "Your mint schedule settings have been updated.",
      });
      
      // Invalidate related queries
      queryClient.invalidateQueries({ queryKey: ['user-contracts'] });
      queryClient.invalidateQueries({ queryKey: ['public-live-contracts'] });
    } catch (error: any) {
      console.error('Error saving mint schedule:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to save mint schedule.",
        variant: "destructive",
      });
    } finally {
      setIsSavingSchedule(false);
    }
  };

  const toggleWhitelistStatus = async (checked: boolean) => {
    setIsTogglingWhitelist(true);
    
    try {
      console.log('Toggling whitelist to:', checked);
      
      // Toggle whitelist on blockchain
      await toggleWhitelist({
        collectionAddress: contract.contract_address as `0x${string}`,
        enabled: checked
      });

      console.log('Whitelist toggle result: whitelist is now', checked ? 'enabled' : 'disabled');

      // Wait for blockchain confirmation
      await new Promise(resolve => setTimeout(resolve, 2000));

      toast({
        title: checked ? "Whitelist enabled" : "Whitelist disabled",
        description: checked 
          ? "Only whitelisted addresses can mint." 
          : "Anyone can mint (if minting is enabled).",
      });
    } catch (error: any) {
      console.error('Error toggling whitelist:', error);
      
      toast({
        title: "Error",
        description: error.message || "Failed to toggle whitelist. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsTogglingWhitelist(false);
    }
  };
  return <Card className="hover:shadow-lg transition-shadow flex flex-col h-full">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            {contract.display_image && (
              <div className="mb-3">
                <img 
                  src={contract.display_image} 
                  alt={contract.contract_name}
                  className="w-full h-32 object-cover rounded-lg"
                />
              </div>
            )}
            <CardTitle className="text-base sm:text-lg flex items-center gap-2 flex-wrap">
              <span className="break-words">{contract.contract_name}</span>
              <ChainBadge chainId={contract.chain_id ?? undefined} size="sm" />
              {contract.is_verified && <Badge variant="default" className="text-xs whitespace-nowrap flex-shrink-0">
                  Verified
                </Badge>}
            </CardTitle>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1 break-words">
              {contract.contract_symbol} • Deployed {formatDate(contract.deployed_at)}
            </p>
          </div>
          <div className="flex gap-1 flex-shrink-0">
            <Button variant="ghost" size="sm" onClick={copyAddress} className="h-8 w-8 p-0">
              <Copy className="w-3 h-3" />
            </Button>
            <Button variant="ghost" size="sm" onClick={viewOnExplorer} className="h-8 w-8 p-0">
              <ExternalLink className="w-3 h-3" />
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 flex-1 flex flex-col">
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <div className="bg-muted/30 p-2 sm:p-3 rounded-lg">
            <div className="text-base sm:text-lg font-semibold text-primary break-words">
              {actualMintedCount}
            </div>
            <div className="text-xs text-muted-foreground break-words">
              Minted / {contract.max_supply}
            </div>
            <div className="w-full bg-background rounded-full h-1.5 mt-2">
              <div className="bg-primary h-1.5 rounded-full transition-all duration-300" style={{
              width: `${Math.min(mintingProgress, 100)}%`
            }} />
            </div>
          </div>

          <div className="bg-muted/30 p-2 sm:p-3 rounded-lg">
            <div className="text-base sm:text-lg font-semibold text-primary break-words">
              {contract.total_nfts_created}
            </div>
            <div className="text-xs text-muted-foreground break-words">
              NFTs Created
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs sm:text-sm gap-2">
          <span className="text-muted-foreground whitespace-nowrap">Mint Price:</span>
          <span className="font-medium break-words text-right">{contract.mint_price} {contractChainId === 8453 ? 'ETH' : contractChainId === monadChain.id ? 'MON' : 'G'}</span>
        </div>

        <div className="pt-2 border-t">
          <div className="text-xs text-muted-foreground mb-2">Contract Address</div>
          <code className="text-[10px] sm:text-xs bg-muted p-2 rounded block w-full break-all font-mono leading-relaxed">
            {contract.contract_address}
          </code>
        </div>

        <div className="pt-2 border-t mt-auto space-y-3">
          {/* Public/Private Visibility Toggle */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Globe className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <Label htmlFor={`public-${contract.contract_id}`} className="text-xs sm:text-sm cursor-pointer truncate">
                Public Visibility
              </Label>
            </div>
            <Switch
              id={`public-${contract.contract_id}`}
              checked={isPublic}
              onCheckedChange={togglePublicStatus}
              disabled={isTogglingPublic}
              className="flex-shrink-0"
            />
          </div>
          <p className="text-xs text-muted-foreground break-words">
            {isPublic 
              ? "Collection is visible on the Live page" 
              : "Collection is hidden from public view"}
          </p>

          {/* Minting Enable/Disable Toggle */}
          <div className="flex items-center justify-between gap-2 pt-2">
            <div className="flex items-center gap-2 min-w-0">
              <Coins className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <Label htmlFor={`minting-${contract.contract_id}`} className="text-xs sm:text-sm cursor-pointer truncate">
                Enable Minting
              </Label>
            </div>
            <Switch
              id={`minting-${contract.contract_id}`}
              checked={mintEnabled || false}
              onCheckedChange={toggleMintingStatus}
              disabled={isTogglingPublic}
              className="flex-shrink-0"
            />
          </div>
          <p className="text-xs text-muted-foreground break-words">
            {mintEnabled 
              ? "Users can mint NFTs from this collection" 
              : "Minting is disabled"}
          </p>

          {/* Whitelist Enable/Disable Toggle */}
          <div className="flex items-center justify-between gap-2 pt-2">
            <div className="flex items-center gap-2 min-w-0">
              <Users className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <Label htmlFor={`whitelist-${contract.contract_id}`} className="text-xs sm:text-sm cursor-pointer truncate">
                Enable Whitelist
              </Label>
            </div>
            <Switch
              id={`whitelist-${contract.contract_id}`}
              checked={whitelistEnabled || false}
              onCheckedChange={toggleWhitelistStatus}
              disabled={isTogglingWhitelist}
              className="flex-shrink-0"
            />
          </div>
          <p className="text-xs text-muted-foreground break-words">
            {whitelistEnabled 
              ? "Only whitelisted addresses can mint" 
              : "Anyone can mint (if minting is enabled)"}
          </p>

          {/* Mint Limit Per Wallet */}
          <div className="flex items-center justify-between gap-2 pt-2">
            <div className="flex items-center gap-2 min-w-0">
              <Hash className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <Label htmlFor={`mintlimit-${contract.contract_id}`} className="text-xs sm:text-sm cursor-pointer truncate">
                Mint Limit Per Wallet
              </Label>
            </div>
            <div className="flex items-center gap-2">
              <Input
                id={`mintlimit-${contract.contract_id}`}
                type="number"
                min="0"
                placeholder="0"
                value={mintLimitInput}
                onChange={(e) => setMintLimitInput(e.target.value)}
                className="w-20 h-8 text-sm"
              />
              <Button
                size="sm"
                variant="outline"
                className="h-8 px-2"
                disabled={updateMintLimit.isPending}
                onClick={() => {
                  const limit = parseInt(mintLimitInput) || 0;
                  updateMintLimit.mutate(
                    { collectionAddress: contract.contract_address, limit },
                    {
                      onSuccess: () => {
                        toast({
                          title: limit === 0 ? "Mint limit removed" : "Mint limit updated",
                          description: limit === 0 
                            ? "Wallets can now mint unlimited NFTs" 
                            : `Each wallet can mint up to ${limit} NFT${limit > 1 ? 's' : ''}`,
                        });
                      },
                      onError: (error: any) => {
                        toast({
                          title: "Error",
                          description: error.message || "Failed to update mint limit",
                          variant: "destructive",
                        });
                      },
                    }
                  );
                }}
              >
                {updateMintLimit.isPending ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  "Set"
                )}
              </Button>
            </div>
          </div>
          <p className="text-xs text-muted-foreground break-words">
            {mintLimitData?.limit === 0 || !mintLimitData?.limit
              ? "No limit set - wallets can mint unlimited NFTs" 
              : `Each wallet can mint up to ${mintLimitData.limit} NFT${mintLimitData.limit > 1 ? 's' : ''}`}
          </p>

          {/* Mint Schedule Section (Magic Eden style) */}
          <div className="pt-4 mt-2 border-t border-dashed">
            <div className="flex items-center gap-2 mb-3">
              <Calendar className="w-4 h-4 text-primary" />
              <span className="text-sm font-medium">Mint Schedule</span>
            </div>
            
            {/* Featured Toggle */}
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 min-w-0">
                <Star className="w-4 h-4 text-yellow-500 flex-shrink-0" />
                <Label htmlFor={`featured-${contract.contract_id}`} className="text-xs sm:text-sm cursor-pointer truncate">
                  Featured Collection
                </Label>
              </div>
              <Switch
                id={`featured-${contract.contract_id}`}
                checked={isFeatured}
                onCheckedChange={setIsFeatured}
                className="flex-shrink-0"
              />
            </div>
            <p className="text-xs text-muted-foreground mb-3">
              Featured collections appear with a special badge
            </p>
            
            {/* Mint Start Date */}
            <div className="space-y-2 mb-3">
              <Label htmlFor={`start-${contract.contract_id}`} className="text-xs text-muted-foreground">
                Mint Start Date (leave empty for TBA)
              </Label>
              <Input
                id={`start-${contract.contract_id}`}
                type="datetime-local"
                value={mintStartDate}
                onChange={(e) => setMintStartDate(e.target.value)}
                className="h-8 text-sm"
              />
            </div>
            
            {/* Mint End Date */}
            <div className="space-y-2 mb-3">
              <Label htmlFor={`end-${contract.contract_id}`} className="text-xs text-muted-foreground">
                Mint End Date (leave empty for no end)
              </Label>
              <Input
                id={`end-${contract.contract_id}`}
                type="datetime-local"
                value={mintEndDate}
                onChange={(e) => setMintEndDate(e.target.value)}
                className="h-8 text-sm"
              />
            </div>
            
            {/* Save Schedule Button */}
            <Button
              size="sm"
              variant="secondary"
              className="w-full"
              onClick={saveMintSchedule}
              disabled={isSavingSchedule}
            >
              {isSavingSchedule ? (
                <Loader2 className="w-3 h-3 animate-spin mr-2" />
              ) : (
                <Calendar className="w-3 h-3 mr-2" />
              )}
              Save Schedule
            </Button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <SyncMetadataButton contractAddress={contract.contract_address} size="sm" className="w-full sm:w-auto" />
          <Button 
            variant="default" 
            size="sm" 
            className="flex-1 w-full sm:w-auto min-w-0" 
            onClick={() => navigate(`/live/${contract.contract_address}`)}
            disabled={isTogglingPublic}
          >
            {isTogglingPublic ? (
              <span className="flex items-center justify-center gap-1 truncate">
                <Loader2 className="w-3 h-3 animate-spin flex-shrink-0" />
                <span className="truncate">Updating...</span>
              </span>
            ) : (
              <span className="flex items-center justify-center gap-1 truncate">
                <TrendingUp className="w-3 h-3 flex-shrink-0" />
                <span className="truncate">Mint NFTs</span>
              </span>
            )}
          </Button>
        </div>

        {/* Marketplace Verification Status */}
        <div className="mt-4 pt-4 border-t">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium">Marketplace Verification</span>
            {isCollectionAllowed ? (
              <div className="flex items-center text-green-500 text-sm">
                <CheckCircle className="w-4 h-4 mr-1" />
                Verified
              </div>
            ) : existingRequest?.status === 'pending' ? (
              <div className="flex items-center text-yellow-500 text-sm">
                <Clock className="w-4 h-4 mr-1" />
                Pending Review
              </div>
            ) : existingRequest?.status === 'rejected' ? (
              <div className="text-red-500 text-sm">
                Rejected
              </div>
            ) : null}
          </div>
          
          {!isCollectionAllowed && (
            <div className="space-y-2">
              {existingRequest?.status === 'rejected' && existingRequest.admin_notes && (
                <p className="text-xs text-red-400 bg-red-500/10 p-2 rounded">
                  Reason: {existingRequest.admin_notes}
                </p>
              )}
              
              {existingRequest?.status === 'pending' ? (
                <p className="text-xs text-muted-foreground">
                  Your verification request is under review.
                </p>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => requestVerificationMutation.mutate()}
                  disabled={requestVerificationMutation.isPending}
                >
                  {requestVerificationMutation.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  ) : null}
                  Request Verification
                </Button>
              )}
              
              <p className="text-xs text-muted-foreground">
                {isCollectionAllowed ? 
                  'This collection is verified for marketplace listings.' :
                  'Verify your collection to enable marketplace listings for NFTs from this collection.'
                }
              </p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>;
}