import { useState, useRef, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { UserContract } from "@/hooks/useUserContracts";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  ArrowLeft,
  Settings,
  Wallet,
  Image as ImageIcon,
  Eye,
  ExternalLink,
  Copy,
  Globe,
  Coins,
  Users,
  Hash,
  Calendar,
  Star,
  Loader2,
  CheckCircle,
  Clock,
  Upload,
  Trash2,
  Tag,
  Zap,
  Info,
  Twitter,
  MessageCircle,
  Link,
  FileText,
} from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// Collection categories - must match Collections page
const COLLECTION_CATEGORIES = [
  "Digital Art",
  "GameFi",
  "Access Passes",
  "Audio",
  "Avatars",
  "Captures",
  "Name Services",
  "Sports",
  "Metaverse",
] as const;
import { useWallet } from "@/hooks/useWallet";
import { useNFTCollection } from "@/hooks/useNFTCollection";
import { useNFTCollectionV3 } from "@/hooks/useNFTCollectionV3";
import { useReadContract } from "wagmi";
import { NFT_COLLECTION_ABI, MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI } from "@/config/contracts";
import { monadChain } from "@/config/chains";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useCollectionMintLimit, useUpdateMintLimit } from "@/hooks/useMintLimit";
import { CollectionWithdrawal } from "../contract/CollectionWithdrawal";
import { MetadataFolderUpload } from "./MetadataFolderUpload";
import { ContractMetadataManager } from "./ContractMetadataManager";
import { ContractWhitelistManager } from "./ContractWhitelistManager";
import { PhaseWhitelistManager } from "./PhaseWhitelistManager";
import { SyncMetadataButton } from "../contract/SyncMetadataButton";
import { useNavigate } from "react-router-dom";
import { PhaseManager } from "@/components/collection/PhaseManager";
import { Layers, AlertCircle } from "lucide-react";

interface ContractConfigurationPanelProps {
  contract: UserContract;
  onBack: () => void;
}

export function ContractConfigurationPanel({ contract, onBack }: ContractConfigurationPanelProps) {
  const { toast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { address } = useWallet();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Local state
  const [isPublic, setIsPublic] = useState(contract.is_public || false);
  const [isTogglingPublic, setIsTogglingPublic] = useState(false);
  const [isTogglingWhitelist, setIsTogglingWhitelist] = useState(false);
  const [mintLimitInput, setMintLimitInput] = useState<string>('');
  
  // Mint schedule state
  const [mintStartDate, setMintStartDate] = useState<string>((contract as any).mint_start_date?.slice(0, 16) || '');
  const [mintEndDate, setMintEndDate] = useState<string>((contract as any).mint_end_date?.slice(0, 16) || '');
  const [isFeatured, setIsFeatured] = useState<boolean>((contract as any).is_featured || false);
  const [isSavingSchedule, setIsSavingSchedule] = useState(false);
  
  // Category state
  const [category, setCategory] = useState<string>((contract as any).category || '');
  const [isSavingCategory, setIsSavingCategory] = useState(false);
  
  // Social links state
  const [socialLinks, setSocialLinks] = useState<{
    twitter?: string;
    discord?: string;
    website?: string;
    telegram?: string;
  }>((contract as any).social_links || {});
  const [isSavingSocialLinks, setIsSavingSocialLinks] = useState(false);
  
  // LP Minting state
  const [lpMintingEnabled, setLpMintingEnabled] = useState<boolean>((contract as any).lp_minting_enabled || false);
  const [lpCost, setLpCost] = useState<string>(String((contract as any).lp_cost || 200));
  const [isSavingLPConfig, setIsSavingLPConfig] = useState(false);
  
  // Edit form state
  const [editForm, setEditForm] = useState({
    name: contract.contract_name,
    symbol: contract.contract_symbol,
    display_image: contract.display_image || "",
    banner_image: (contract as any).banner_image || "",
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>(contract.display_image || "");
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string>((contract as any).banner_image || "");
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [isSavingDetails, setIsSavingDetails] = useState(false);
  
  // Check if this is a V3 collection
  const isV3 = contract.factory_version === 'V3';
  const contractChainId = contract.chain_id || 1625;
  const currencySymbol = contractChainId === 8453 ? 'ETH' : contractChainId === monadChain.id ? 'MON' : 'G';
  // Mint limit hooks (only used for V1/V2)
  const { data: mintLimitData } = useCollectionMintLimit(contract.contract_address);
  const updateMintLimit = useUpdateMintLimit();
  
  // Sync mint limit input with data (V2 only)
  useEffect(() => {
    if (!isV3 && mintLimitData?.limit !== undefined) {
      setMintLimitInput(mintLimitData.limit === 0 ? '' : String(mintLimitData.limit));
    }
  }, [mintLimitData?.limit, isV3]);
  
  // V2 collection hooks
  const { 
    toggleMinting, 
    toggleWhitelist, 
    mintEnabled,
    whitelistEnabled,
    setMintPrice,
    mintPrice: blockchainMintPrice,
    isLoading: isContractLoading,
  } = useNFTCollection(contract.contract_address);

  // V3 collection hooks
  const {
    mintingPaused: v3MintingPaused,
    globalMaxPerWallet: v3GlobalMaxPerWallet,
    setMintingPaused: v3SetMintingPaused,
    setGlobalMaxPerWallet: v3SetGlobalMaxPerWallet,
    isLoading: isV3Loading,
    isPending: isV3Pending,
  } = useNFTCollectionV3(isV3 ? contract.contract_address : undefined);
  
  // V3 global max per wallet input state
  const [v3GlobalMaxInput, setV3GlobalMaxInput] = useState<string>('');
  const [isSavingV3GlobalMax, setIsSavingV3GlobalMax] = useState(false);
  
  // Sync V3 global max input with blockchain data
  useEffect(() => {
    if (isV3 && v3GlobalMaxPerWallet !== undefined) {
      setV3GlobalMaxInput(v3GlobalMaxPerWallet === 0 ? '' : String(v3GlobalMaxPerWallet));
    }
  }, [v3GlobalMaxPerWallet, isV3]);

  // Mint price state
  const [newMintPrice, setNewMintPrice] = useState<string>('');
  const [isSavingMintPrice, setIsSavingMintPrice] = useState(false);

  // Check if collection is allowed in marketplace
  const { data: isCollectionAllowed } = useReadContract({
    address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
    abi: MARKETPLACE_ABI,
    functionName: 'allowedCollections',
    args: [contract.contract_address as `0x${string}`],
    chainId: contractChainId,
  });

  // Read paused state from blockchain
  const { data: paused, refetch: refetchPaused } = useReadContract({
    address: contract.contract_address as `0x${string}`,
    abi: NFT_COLLECTION_ABI,
    functionName: 'paused',
    chainId: contractChainId,
  });

  // Read actual minted count from blockchain
  const { data: blockchainMintedCount } = useReadContract({
    address: contract.contract_address as `0x${string}`,
    abi: NFT_COLLECTION_ABI,
    functionName: 'tokenCounter',
    chainId: contractChainId,
  });

  const actualMintedCount = blockchainMintedCount !== undefined 
    ? Number(blockchainMintedCount) 
    : contract.total_minted;

  // Sync local state with blockchain paused state
  useEffect(() => {
    if (paused !== undefined) {
      setIsPublic(!paused);
    }
  }, [paused]);

  useEffect(() => {
    setIsPublic(contract.is_public || false);
  }, [contract.is_public]);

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
        description: "Your collection has been submitted for verification.",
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

  const copyAddress = () => {
    navigator.clipboard.writeText(contract.contract_address);
    toast({ title: "Copied!", description: "Contract address copied to clipboard" });
  };

  const mintingProgress = contract.max_supply > 0 ? actualMintedCount / contract.max_supply * 100 : 0;

  // Upload image to Supabase Storage
  const uploadImage = async (file: File): Promise<string> => {
    const fileExt = file.name.split('.').pop();
    const fileName = `${crypto.randomUUID()}.${fileExt}`;
    const filePath = `contracts/${fileName}`;
    
    const { error: uploadError } = await supabase.storage
      .from('nft-images')
      .upload(filePath, file);
    
    if (uploadError) throw uploadError;
    
    const { data: { publicUrl } } = supabase.storage
      .from('nft-images')
      .getPublicUrl(filePath);
    
    return publicUrl;
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onload = (e) => {
        setImagePreview(e.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleBannerSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setBannerFile(file);
      const reader = new FileReader();
      reader.onload = (e) => {
        setBannerPreview(e.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveDetails = async () => {
    if (!address) return;
    setIsSavingDetails(true);

    try {
      let finalImageUrl = editForm.display_image;
      let finalBannerUrl = editForm.banner_image;

      // Upload display image if selected
      if (imageFile) {
        setUploadingImage(true);
        try {
          finalImageUrl = await uploadImage(imageFile);
          setEditForm(prev => ({ ...prev, display_image: finalImageUrl }));
        } catch (error: any) {
          toast({
            title: "Image upload failed",
            description: error.message || "Failed to upload image",
            variant: "destructive",
          });
          setUploadingImage(false);
          setIsSavingDetails(false);
          return;
        }
        setUploadingImage(false);
      }

      // Upload banner image if selected
      if (bannerFile) {
        setUploadingBanner(true);
        try {
          finalBannerUrl = await uploadImage(bannerFile);
          setEditForm(prev => ({ ...prev, banner_image: finalBannerUrl }));
        } catch (error: any) {
          toast({
            title: "Banner upload failed",
            description: error.message || "Failed to upload banner",
            variant: "destructive",
          });
          setUploadingBanner(false);
          setIsSavingDetails(false);
          return;
        }
        setUploadingBanner(false);
      }

      const { data: userData, error: userError } = await supabase
        .from("users")
        .select("id")
        .eq("wallet_address", address.toLowerCase())
        .single();

      let userId = userData?.id;

      if (userError || !userId) {
        // Try to create the user profile if it doesn't exist
        console.log('User not found, attempting to create profile...');
        const displayName = `User ${address.slice(0, 6)}...${address.slice(-4)}`;
        const { data: newUser, error: createError } = await supabase
          .from('users')
          .insert([{
            wallet_address: address.toLowerCase(),
            display_name: displayName,
            bio: '',
            avatar_url: '',
            is_verified_creator: false,
            galxe_passport_verified: false,
            profile_completed: false
          }])
          .select('id')
          .single();
        
        if (createError || !newUser?.id) {
          console.error('Failed to create user profile:', createError);
          throw new Error("User not found. Please try reconnecting your wallet.");
        }
        
        userId = newUser.id;
      }

      const { error } = await supabase
        .from("user_contracts")
        .update({
          contract_name: editForm.name,
          contract_symbol: editForm.symbol,
          display_image: finalImageUrl || null,
          banner_image: finalBannerUrl || null,
          updated_at: new Date().toISOString(),
        })
        .eq("contract_address", contract.contract_address)
        .eq("user_id", userId);

      if (error) throw error;

      toast({
        title: "Details saved",
        description: "Collection details have been updated successfully",
      });

      setImageFile(null);
      setBannerFile(null);
      queryClient.invalidateQueries({ queryKey: ['user-contracts'] });
      queryClient.invalidateQueries({ queryKey: ['homepage-hero-carousel'] });
      queryClient.invalidateQueries({ queryKey: ['marketplace-collection'] });
    } catch (error: any) {
      toast({
        title: "Save failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsSavingDetails(false);
    }
  };

  const togglePublicStatus = async (checked: boolean) => {
    setIsTogglingPublic(true);
    setIsPublic(checked);
    
    try {
      const { error: dbError } = await supabase
        .from('user_contracts')
        .update({ is_public: checked })
        .eq('contract_address', contract.contract_address.toLowerCase());

      if (dbError) throw dbError;

      toast({
        title: checked ? "Collection is now public" : "Collection is now private",
        description: checked 
          ? "Collection is now visible on the Live page." 
          : "Collection is now hidden from the Live page.",
      });
    } catch (error: any) {
      setIsPublic(!checked);
      toast({
        title: "Error",
        description: error.message || "Failed to update collection visibility.",
        variant: "destructive"
      });
    } finally {
      setIsTogglingPublic(false);
    }
  };

  const toggleMintingStatus = async (checked: boolean) => {
    setIsTogglingPublic(true);
    
    try {
      await toggleMinting({
        collectionAddress: contract.contract_address as `0x${string}`,
        enabled: checked
      });

      await new Promise(resolve => setTimeout(resolve, 2000));
      await refetchPaused();

      toast({
        title: checked ? "Minting enabled" : "Minting disabled",
        description: checked 
          ? "Users can now mint NFTs from this collection." 
          : "Minting is now disabled.",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to toggle minting.",
        variant: "destructive"
      });
    } finally {
      setIsTogglingPublic(false);
    }
  };

  const toggleWhitelistStatus = async (checked: boolean) => {
    setIsTogglingWhitelist(true);
    
    try {
      await toggleWhitelist({
        collectionAddress: contract.contract_address as `0x${string}`,
        enabled: checked
      });

      await new Promise(resolve => setTimeout(resolve, 2000));

      toast({
        title: checked ? "Whitelist enabled" : "Whitelist disabled",
        description: checked 
          ? "Only whitelisted addresses can mint." 
          : "Anyone can mint (if minting is enabled).",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to toggle whitelist.",
        variant: "destructive"
      });
    } finally {
      setIsTogglingWhitelist(false);
    }
  };

  const saveMintSchedule = async () => {
    setIsSavingSchedule(true);
    try {
      const updateData: Record<string, any> = {
        is_featured: isFeatured,
        mint_start_date: mintStartDate ? new Date(mintStartDate).toISOString() : null,
        mint_end_date: mintEndDate ? new Date(mintEndDate).toISOString() : null,
      };
      
      const { error } = await supabase
        .from('user_contracts')
        .update(updateData)
        .eq('contract_address', contract.contract_address.toLowerCase());

      if (error) throw error;

      toast({
        title: "Schedule Saved",
        description: "Mint schedule settings have been updated.",
      });
      
      queryClient.invalidateQueries({ queryKey: ['user-contracts'] });
      queryClient.invalidateQueries({ queryKey: ['public-live-contracts'] });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to save mint schedule.",
        variant: "destructive",
      });
    } finally {
      setIsSavingSchedule(false);
    }
  };

  const saveCategory = async () => {
    setIsSavingCategory(true);
    try {
      const { error } = await supabase
        .from('user_contracts')
        .update({ category: category === 'none' ? null : (category || null) })
        .eq('contract_address', contract.contract_address.toLowerCase());

      if (error) throw error;

      toast({
        title: "Category Saved",
        description: category 
          ? `Collection categorized as "${category}"`
          : "Category has been removed",
      });
      
      queryClient.invalidateQueries({ queryKey: ['user-contracts'] });
      queryClient.invalidateQueries({ queryKey: ['collection-stats'] });
      queryClient.invalidateQueries({ queryKey: ['all-collection-stats'] });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to save category.",
        variant: "destructive",
      });
    } finally {
      setIsSavingCategory(false);
    }
  };

  const saveSocialLinks = async () => {
    setIsSavingSocialLinks(true);
    try {
      // Clean up empty strings
      const cleanedLinks = Object.fromEntries(
        Object.entries(socialLinks).filter(([_, v]) => v && v.trim() !== '')
      );
      
      const { error } = await supabase
        .from('user_contracts')
        .update({ social_links: cleanedLinks })
        .eq('contract_address', contract.contract_address.toLowerCase());

      if (error) throw error;

      toast({
        title: "Social Links Saved",
        description: "Your collection's social links have been updated.",
      });
      
      queryClient.invalidateQueries({ queryKey: ['user-contracts'] });
      queryClient.invalidateQueries({ queryKey: ['collection-stats'] });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to save social links.",
        variant: "destructive",
      });
    } finally {
      setIsSavingSocialLinks(false);
    }
  };

  const saveLPConfig = async () => {
    const lpCostNum = parseInt(lpCost) || 0;
    
    // Validate LP cost if enabling LP minting
    // Minimum 200 LP to prevent farming (users earn 100 LP per mint as reward)
    if (lpMintingEnabled && lpCostNum < 200) {
      toast({
        title: "Invalid LP Cost",
        description: "LP cost must be at least 200 to prevent LP farming (users earn 100 LP per mint).",
        variant: "destructive",
      });
      return;
    }

    setIsSavingLPConfig(true);
    try {
      // If enabling LP minting, also set mint price to 0 on blockchain
      if (lpMintingEnabled && (Number(blockchainMintPrice) || contract.mint_price || 0) > 0) {
        await setMintPrice({
          collectionAddress: contract.contract_address,
          newPrice: '0',
        });
        // Wait for transaction to settle
        await new Promise(resolve => setTimeout(resolve, 3000));
      }

      const { error } = await supabase
        .from('user_contracts')
        .update({ 
          lp_minting_enabled: lpMintingEnabled,
          lp_cost: lpCostNum,
          // Also update mint price in DB when enabling LP
          ...(lpMintingEnabled ? { mint_price: 0 } : {})
        })
        .eq('contract_address', contract.contract_address.toLowerCase());

      if (error) throw error;

      toast({
        title: lpMintingEnabled ? "LP Minting Enabled" : "LP Minting Disabled",
        description: lpMintingEnabled 
          ? `Users can now mint with ${lpCostNum} LP per NFT.`
          : "LP minting has been disabled.",
      });
      
      queryClient.invalidateQueries({ queryKey: ['user-contracts'] });
      queryClient.invalidateQueries({ queryKey: ['collection-lp-config'] });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to save LP configuration.",
        variant: "destructive",
      });
    } finally {
      setIsSavingLPConfig(false);
    }
  };

  const handleMintPriceUpdate = async () => {
    if (!newMintPrice) return;
    setIsSavingMintPrice(true);
    try {
      await setMintPrice({
        collectionAddress: contract.contract_address,
        newPrice: newMintPrice,
      });
      
      // Wait for transaction and then update database
      setTimeout(async () => {
        try {
          await supabase
            .from('user_contracts')
            .update({ mint_price: parseFloat(newMintPrice) })
            .eq('contract_address', contract.contract_address.toLowerCase());
          
          queryClient.invalidateQueries({ queryKey: ['user-contracts'] });
        } catch (err) {
          console.error('Failed to update mint price in database:', err);
        }
      }, 3000);
      
      toast({
        title: "Mint Price Update Initiated",
        description: `Updating mint price to ${newMintPrice} ${currencySymbol}. Please confirm the transaction.`,
      });
      
      setNewMintPrice('');
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to update mint price.",
        variant: "destructive",
      });
    } finally {
      setIsSavingMintPrice(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Collections
        </Button>
      </div>

      {/* Collection Header Card */}
      <Card className="bg-transparent border border-border">
        <CardContent className="pt-6">
          <div className="flex flex-col gap-4">
            <div className="flex items-start gap-4">
              {contract.display_image ? (
                <img 
                  src={contract.display_image} 
                  alt={contract.contract_name}
                  className="w-20 h-20 rounded-lg object-cover"
                />
              ) : (
                <div className="w-20 h-20 rounded-lg bg-muted flex items-center justify-center">
                  <ImageIcon className="w-8 h-8 text-muted-foreground" />
                </div>
              )}
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <h2 className="text-xl font-bold">{contract.contract_name}</h2>
                  <Badge variant="secondary">{contract.contract_symbol}</Badge>
                  {contract.is_verified && (
                    <Badge variant="default">Verified</Badge>
                  )}
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <code className="text-xs">{contract.contract_address.slice(0, 10)}...{contract.contract_address.slice(-8)}</code>
                  <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={copyAddress}>
                    <Copy className="w-3 h-3" />
                  </Button>
                  <a
                    href={`${contractChainId === 8453 ? 'https://basescan.org' : contractChainId === monadChain.id ? 'https://explorer.monad.xyz' : 'https://explorer.gravity.xyz'}/address/${contract.contract_address}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
              <Button onClick={() => navigate(`/live/${contract.contract_address}`)}>
                View Mint Page
              </Button>
            </div>
            
            {/* Stats Grid */}
            <div className="border border-border rounded-lg overflow-hidden">
              <div className="grid grid-cols-2 md:grid-cols-4">
                <div className="p-4 text-center border-r border-b md:border-b-0 border-border">
                  <p className="text-2xl font-bold text-white">{actualMintedCount}</p>
                  <p className="text-sm text-muted-foreground">Minted</p>
                </div>
                <div className="p-4 text-center border-b md:border-b-0 md:border-r border-border">
                  <p className="text-2xl font-bold text-white">{contract.max_supply}</p>
                  <p className="text-sm text-muted-foreground">Max Supply</p>
                </div>
                <div className="p-4 text-center border-r border-border">
                  <p className="text-2xl font-bold text-white">{contract.mint_price} {currencySymbol}</p>
                  <p className="text-sm text-muted-foreground">Mint Price</p>
                </div>
                <div className="p-4 text-center">
                  <p className="text-2xl font-bold text-white">{mintingProgress.toFixed(0)}%</p>
                  <p className="text-sm text-muted-foreground">Progress</p>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Configuration Tabs */}
      <Tabs defaultValue="details" className="w-full">
        <TabsList className={`grid w-full ${contract.factory_version === 'V3' ? 'grid-cols-5' : 'grid-cols-4'}`}>
          <TabsTrigger value="details" className="flex items-center gap-2">
            <Settings className="w-4 h-4" />
            <span className="hidden sm:inline">Collection Details</span>
            <span className="sm:hidden">Details</span>
          </TabsTrigger>
          <TabsTrigger value="earnings" className="flex items-center gap-2">
            <Wallet className="w-4 h-4" />
            <span className="hidden sm:inline">Creator Earnings</span>
            <span className="sm:hidden">Earnings</span>
          </TabsTrigger>
          <TabsTrigger value="artwork" className="flex items-center gap-2">
            <Upload className="w-4 h-4" />
            <span className="hidden sm:inline">Artwork & Metadata</span>
            <span className="sm:hidden">Artwork</span>
          </TabsTrigger>
          {contract.factory_version === 'V3' && (
            <TabsTrigger value="phases" className="flex items-center gap-2">
              <Layers className="w-4 h-4" />
              <span className="hidden sm:inline">Mint Phases</span>
              <span className="sm:hidden">Phases</span>
            </TabsTrigger>
          )}
          <TabsTrigger value="overview" className="flex items-center gap-2">
            <Eye className="w-4 h-4" />
            <span className="hidden sm:inline">Overview</span>
            <span className="sm:hidden">Preview</span>
          </TabsTrigger>
        </TabsList>

        {/* Collection Details Tab */}
        <TabsContent value="details" className="mt-6">
          <Accordion type="multiple" defaultValue={[]} className="space-y-4">
            {/* Basic Information Section */}
            <AccordionItem value="basic-info" className="border rounded-lg px-4">
              <AccordionTrigger className="hover:no-underline">
                <div className="flex items-center gap-3">
                  <Settings className="w-5 h-5 text-muted-foreground" />
                  <div className="text-left">
                    <p className="font-semibold">Basic Information</p>
                    <p className="text-sm text-muted-foreground font-normal">Name, symbol, and display images</p>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="space-y-4 pb-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Collection Name</Label>
                  <Input
                    id="name"
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    placeholder="My Collection"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="symbol">Symbol</Label>
                  <Input
                    id="symbol"
                    value={editForm.symbol}
                    onChange={(e) => setEditForm({ ...editForm, symbol: e.target.value })}
                    placeholder="MYC"
                    maxLength={10}
                  />
                </div>
              </div>
              
              <div className="space-y-2">
                <Label>Display Image</Label>
                {(imagePreview || editForm.display_image) && (
                  <div className="relative w-full h-40 rounded-lg overflow-hidden border bg-muted">
                    <img
                      src={imagePreview || editForm.display_image}
                      alt="Preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className="flex gap-2">
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleImageSelect}
                    accept="image/*"
                    className="hidden"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <ImageIcon className="w-4 h-4 mr-2" />
                    {imageFile ? "Change Image" : "Upload Image"}
                  </Button>
                  {imageFile && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setImageFile(null);
                        setImagePreview(contract.display_image || "");
                      }}
                    >
                      Clear
                    </Button>
                  )}
                </div>
                <Input
                  value={editForm.display_image}
                  onChange={(e) => {
                    setEditForm({ ...editForm, display_image: e.target.value });
                    setImageFile(null);
                    setImagePreview(e.target.value);
                  }}
                  placeholder="Or enter image URL"
                />
              </div>

              {/* Banner Image Section */}
              <div className="space-y-2">
                <Label>Banner Image</Label>
                <p className="text-xs text-muted-foreground">
                  Add a custom banner that will be displayed on your collection profile page and in the homepage hero carousel
                </p>
                {(bannerPreview || editForm.banner_image) && (
                  <div className="relative w-full h-32 rounded-lg overflow-hidden border bg-muted">
                    <img
                      src={bannerPreview || editForm.banner_image}
                      alt="Banner Preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className="flex gap-2">
                  <input
                    type="file"
                    ref={bannerInputRef}
                    onChange={handleBannerSelect}
                    accept="image/*"
                    className="hidden"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => bannerInputRef.current?.click()}
                  >
                    <ImageIcon className="w-4 h-4 mr-2" />
                    {bannerFile ? "Change Banner" : "Upload Banner"}
                  </Button>
                  {bannerFile && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setBannerFile(null);
                        setBannerPreview((contract as any).banner_image || "");
                      }}
                    >
                      Clear
                    </Button>
                  )}
                </div>
                <Input
                  value={editForm.banner_image}
                  onChange={(e) => {
                    setEditForm({ ...editForm, banner_image: e.target.value });
                    setBannerFile(null);
                    setBannerPreview(e.target.value);
                  }}
                  placeholder="Or enter banner image URL"
                />
              </div>
              
              <Button onClick={handleSaveDetails} disabled={isSavingDetails || uploadingImage || uploadingBanner}>
                {(isSavingDetails || uploadingImage || uploadingBanner) && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Save Details
              </Button>
              </AccordionContent>
            </AccordionItem>

            {/* Category & Social Links Section */}
            <AccordionItem value="category-social" className="border rounded-lg px-4">
              <AccordionTrigger className="hover:no-underline">
                <div className="flex items-center gap-3">
                  <Tag className="w-5 h-5 text-muted-foreground" />
                  <div className="text-left">
                    <p className="font-semibold">Category & Social Links</p>
                    <p className="text-sm text-muted-foreground font-normal">Collection category and social media links</p>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="space-y-6 pb-4">
                {/* Category */}
                <div className="space-y-3">
                  <Label className="text-base font-medium">Collection Category</Label>
                  <p className="text-sm text-muted-foreground">
                    Select a category to help users discover your collection
                  </p>
              <div className="flex items-center gap-4">
                <div className="flex-1">
                  <Select value={category} onValueChange={setCategory}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No category</SelectItem>
                      {COLLECTION_CATEGORIES.map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {cat}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button 
                  onClick={saveCategory} 
                  disabled={isSavingCategory}
                  variant="outline"
                >
                  {isSavingCategory && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  Save Category
                </Button>
              </div>
              {category && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CheckCircle className="w-4 h-4 text-green-500" />
                  Your collection will appear in the "{category}" filter on the Collections page
                </div>
              )}
                </div>

                {/* Social Links */}
                <div className="border-t pt-4 space-y-4">
                  <Label className="text-base font-medium">Social Links</Label>
                  <p className="text-sm text-muted-foreground">
                    Add your project's social media links. Displayed on your collection profile.
                  </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="twitter" className="flex items-center gap-2">
                    <Twitter className="w-4 h-4" />
                    X (Twitter)
                  </Label>
                  <Input
                    id="twitter"
                    value={socialLinks.twitter || ''}
                    onChange={(e) => setSocialLinks({ ...socialLinks, twitter: e.target.value })}
                    placeholder="https://x.com/yourproject"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="discord" className="flex items-center gap-2">
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/>
                    </svg>
                    Discord
                  </Label>
                  <Input
                    id="discord"
                    value={socialLinks.discord || ''}
                    onChange={(e) => setSocialLinks({ ...socialLinks, discord: e.target.value })}
                    placeholder="https://discord.gg/yourserver"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="website" className="flex items-center gap-2">
                    <Globe className="w-4 h-4" />
                    Website
                  </Label>
                  <Input
                    id="website"
                    value={socialLinks.website || ''}
                    onChange={(e) => setSocialLinks({ ...socialLinks, website: e.target.value })}
                    placeholder="https://yourproject.com"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="telegram" className="flex items-center gap-2">
                    <MessageCircle className="w-4 h-4" />
                    Telegram
                  </Label>
                  <Input
                    id="telegram"
                    value={socialLinks.telegram || ''}
                    onChange={(e) => setSocialLinks({ ...socialLinks, telegram: e.target.value })}
                    placeholder="https://t.me/yourgroup"
                  />
                </div>
              </div>
              <Button 
                onClick={saveSocialLinks} 
                disabled={isSavingSocialLinks}
                variant="outline"
              >
                {isSavingSocialLinks && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Save Social Links
              </Button>
                </div>
              </AccordionContent>
            </AccordionItem>

            {/* Pricing & Payment Section - V2 Only */}
            {!isV3 && (
            <AccordionItem value="pricing" className="border rounded-lg px-4">
              <AccordionTrigger className="hover:no-underline">
                <div className="flex items-center gap-3">
                  <Coins className="w-5 h-5 text-muted-foreground" />
                  <div className="text-left">
                    <p className="font-semibold">Pricing & Payment</p>
                    <p className="text-sm text-muted-foreground font-normal">Mint price and LP minting settings</p>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="space-y-6 pb-4">
                {/* Mint Price */}
                <div className="space-y-4">
                  <Label className="text-base font-medium">Mint Price</Label>
                <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                  <div>
                    <Label className="text-sm text-muted-foreground">Current Mint Price</Label>
                    <p className="text-lg font-semibold">{blockchainMintPrice || contract.mint_price} {currencySymbol}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex-1">
                    <Label htmlFor="newMintPrice" className="sr-only">New Mint Price</Label>
                    <Input
                      id="newMintPrice"
                      type="number"
                      step="0.001"
                      min="0"
                      placeholder={`Enter new price in ${currencySymbol}`}
                      value={newMintPrice}
                      onChange={(e) => setNewMintPrice(e.target.value)}
                    />
                  </div>
                  <Button 
                    onClick={handleMintPriceUpdate} 
                    disabled={!newMintPrice || isSavingMintPrice || isContractLoading}
                  >
                    {(isSavingMintPrice || isContractLoading) && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    Update Price
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  This will require a transaction to be signed. The new price will apply to all future mints.
                </p>
                </div>

                {/* LP Minting */}
                <div className="border-t pt-4 space-y-4">
                  <div className="flex items-center gap-2">
                    <Label className="text-base font-medium">LP Minting</Label>
                    <Badge variant="secondary" className="text-xs">Beta</Badge>
                  </div>
                <Alert className="bg-lumio-primary/5 border-lumio-primary/20">
                  <Info className="h-4 w-4 text-lumio-primary" />
                  <AlertDescription className="text-sm">
                    When LP minting is enabled, users spend LP instead of {currencySymbol} to mint. The on-chain mint price will be set to 0.
                  </AlertDescription>
                </Alert>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Zap className="w-5 h-5 text-muted-foreground" />
                  <div>
                    <Label>Enable LP Minting</Label>
                    <p className="text-sm text-muted-foreground">
                      {lpMintingEnabled ? "Users mint with LP" : `Users mint with ${currencySymbol} tokens`}
                    </p>
                  </div>
                </div>
                <Switch
                  checked={lpMintingEnabled}
                  onCheckedChange={setLpMintingEnabled}
                  disabled={isSavingLPConfig}
                />
              </div>

              {lpMintingEnabled && (
                <div className="space-y-3 pt-2">
                  <div className="flex items-center gap-4">
                    <div className="flex-1">
                      <Label htmlFor="lpCost">LP Cost Per Mint (min 200)</Label>
                      <Input
                        id="lpCost"
                        type="number"
                        min="200"
                        placeholder="200"
                        value={lpCost}
                        onChange={(e) => setLpCost(e.target.value)}
                        className="mt-1"
                      />
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Minimum 200 LP required to prevent farming (users earn 100 LP per mint as reward).
                  </p>
                </div>
              )}

              <Button 
                onClick={saveLPConfig} 
                disabled={isSavingLPConfig || isContractLoading}
                className={lpMintingEnabled ? "bg-lumio-primary hover:bg-lumio-primary/90" : ""}
              >
                {(isSavingLPConfig || isContractLoading) && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                {lpMintingEnabled ? "Enable LP Minting" : "Save LP Settings"}
              </Button>
                </div>
              </AccordionContent>
            </AccordionItem>
          )}

            {/* Minting Controls Section */}
            <AccordionItem value="minting-controls" className="border rounded-lg px-4">
              <AccordionTrigger className="hover:no-underline">
                <div className="flex items-center gap-3">
                  <Eye className="w-5 h-5 text-muted-foreground" />
                  <div className="text-left">
                    <p className="font-semibold">Visibility & Minting Controls</p>
                    <p className="text-sm text-muted-foreground font-normal">
                      {isV3 ? 'Global minting status and visibility' : 'Minting, whitelist, and visibility settings'}
                    </p>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="space-y-6 pb-4">
              {/* V3 Info Banner */}
              {isV3 && (
                <Alert className="bg-purple-50 dark:bg-purple-950/30 border-purple-200 dark:border-purple-800">
                  <Layers className="h-4 w-4 text-purple-600" />
                  <AlertDescription className="text-sm text-purple-700 dark:text-purple-300">
                    <strong>V3 Multi-Phase Collection:</strong> Mint price, per-phase limits, and allowlists are configured per-phase in the <strong>Mint Phases</strong> tab.
                  </AlertDescription>
                </Alert>
              )}

              {/* Public Visibility */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Globe className="w-5 h-5 text-muted-foreground" />
                  <div>
                    <Label>Public Visibility</Label>
                    <p className="text-sm text-muted-foreground">
                      {isPublic ? "Visible on the Live page" : "Hidden from public view"}
                    </p>
                  </div>
                </div>
                <Switch
                  checked={isPublic}
                  onCheckedChange={togglePublicStatus}
                  disabled={isTogglingPublic}
                />
              </div>

              {/* Enable Minting - Different for V3 vs V2 */}
              {isV3 ? (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Coins className="w-5 h-5 text-muted-foreground" />
                    <div>
                      <Label>Global Minting Status</Label>
                      <p className="text-sm text-muted-foreground">
                        {v3MintingPaused ? "All minting is paused" : "Minting is enabled (per active phases)"}
                      </p>
                    </div>
                  </div>
                  <Switch
                    checked={!v3MintingPaused}
                    onCheckedChange={async (checked) => {
                      try {
                        await v3SetMintingPaused(!checked);
                        toast({
                          title: checked ? "Minting enabled" : "Minting paused",
                          description: checked 
                            ? "Users can now mint from active phases." 
                            : "All minting is now paused.",
                        });
                      } catch (error: any) {
                        toast({
                          title: "Error",
                          description: error.message || "Failed to update minting status.",
                          variant: "destructive"
                        });
                      }
                    }}
                    disabled={isV3Pending}
                  />
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Coins className="w-5 h-5 text-muted-foreground" />
                    <div>
                      <Label>Enable Minting</Label>
                      <p className="text-sm text-muted-foreground">
                        {mintEnabled ? "Users can mint NFTs" : "Minting is disabled"}
                      </p>
                    </div>
                  </div>
                  <Switch
                    checked={mintEnabled || false}
                    onCheckedChange={toggleMintingStatus}
                    disabled={isTogglingPublic}
                  />
                </div>
              )}

              {/* Enable Whitelist - V2 only */}
              {!isV3 && (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Users className="w-5 h-5 text-muted-foreground" />
                    <div>
                      <Label>Enable Whitelist</Label>
                      <p className="text-sm text-muted-foreground">
                        {whitelistEnabled ? "Only whitelisted can mint" : "Anyone can mint"}
                      </p>
                    </div>
                  </div>
                  <Switch
                    checked={whitelistEnabled || false}
                    onCheckedChange={toggleWhitelistStatus}
                    disabled={isTogglingWhitelist}
                  />
                </div>
              )}

              {/* Mint Limit - Different for V3 vs V2 */}
              {isV3 ? (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Hash className="w-5 h-5 text-muted-foreground" />
                    <div>
                      <Label>Global Max Per Wallet</Label>
                      <p className="text-sm text-muted-foreground">
                        {v3GlobalMaxPerWallet === 0 || !v3GlobalMaxPerWallet
                          ? "No global limit (uses per-phase limits)" 
                          : `${v3GlobalMaxPerWallet} total per wallet across all phases`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      min="0"
                      placeholder="0"
                      value={v3GlobalMaxInput}
                      onChange={(e) => setV3GlobalMaxInput(e.target.value)}
                      className="w-20 h-8"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isSavingV3GlobalMax || isV3Pending}
                      onClick={async () => {
                        const limit = parseInt(v3GlobalMaxInput) || 0;
                        setIsSavingV3GlobalMax(true);
                        try {
                          await v3SetGlobalMaxPerWallet(limit);
                          toast({
                            title: limit === 0 ? "Global limit removed" : "Global limit set",
                            description: limit === 0 
                              ? "Using per-phase limits only" 
                              : `Each wallet can mint up to ${limit} NFT${limit > 1 ? 's' : ''} total`,
                          });
                        } catch (error: any) {
                          toast({
                            title: "Error",
                            description: error.message || "Failed to set global limit.",
                            variant: "destructive"
                          });
                        } finally {
                          setIsSavingV3GlobalMax(false);
                        }
                      }}
                    >
                      {(isSavingV3GlobalMax || isV3Pending) ? <Loader2 className="w-3 h-3 animate-spin" /> : "Set"}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Hash className="w-5 h-5 text-muted-foreground" />
                    <div>
                      <Label>Mint Limit Per Wallet</Label>
                      <p className="text-sm text-muted-foreground">
                        {mintLimitData?.limit === 0 || !mintLimitData?.limit
                          ? "No limit set" 
                          : `${mintLimitData.limit} per wallet`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      min="0"
                      placeholder="0"
                      value={mintLimitInput}
                      onChange={(e) => setMintLimitInput(e.target.value)}
                      className="w-20 h-8"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={updateMintLimit.isPending}
                      onClick={() => {
                        const limit = parseInt(mintLimitInput) || 0;
                        updateMintLimit.mutate(
                          { collectionAddress: contract.contract_address, limit },
                          {
                            onSuccess: () => {
                              toast({
                                title: limit === 0 ? "Limit removed" : "Limit updated",
                                description: limit === 0 
                                  ? "Wallets can mint unlimited NFTs" 
                                  : `Each wallet can mint up to ${limit} NFT${limit > 1 ? 's' : ''}`,
                              });
                            },
                          }
                        );
                      }}
                    >
                      {updateMintLimit.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : "Set"}
                    </Button>
                  </div>
                </div>
              )}
              </AccordionContent>
            </AccordionItem>

            {/* Whitelist Management Section - V2 Only */}
            {!isV3 && (
            <AccordionItem value="whitelist" className="border rounded-lg px-4">
              <AccordionTrigger className="hover:no-underline">
                <div className="flex items-center gap-3">
                  <Users className="w-5 h-5 text-muted-foreground" />
                  <div className="text-left">
                    <p className="font-semibold">Whitelist Management</p>
                    <p className="text-sm text-muted-foreground font-normal">Add or remove addresses from your whitelist</p>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="pb-4">
                <ContractWhitelistManager
                  contractAddress={contract.contract_address}
                  contractName={contract.contract_name}
                />
              </AccordionContent>
            </AccordionItem>
          )}

            {/* Mint Schedule Section */}
            <AccordionItem value="schedule" className="border rounded-lg px-4">
              <AccordionTrigger className="hover:no-underline">
                <div className="flex items-center gap-3">
                  <Calendar className="w-5 h-5 text-muted-foreground" />
                  <div className="text-left">
                    <p className="font-semibold">Mint Schedule</p>
                    <p className="text-sm text-muted-foreground font-normal">
                      {isV3 ? 'Display dates and featured status' : 'Start/end dates and featured status'}
                    </p>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="space-y-4 pb-4">
              {isV3 && (
                <Alert className="bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800">
                  <Info className="h-4 w-4 text-blue-600" />
                  <AlertDescription className="text-sm text-blue-700 dark:text-blue-300">
                    For V3 collections, mint start/end times are configured per-phase. The dates below are for display purposes only.
                  </AlertDescription>
                </Alert>
              )}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Star className="w-5 h-5 text-yellow-500" />
                  <div>
                    <Label>Featured Collection</Label>
                    <p className="text-sm text-muted-foreground">Appear with a special badge</p>
                  </div>
                </div>
                <Switch
                  checked={isFeatured}
                  onCheckedChange={setIsFeatured}
                />
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Mint Start Date</Label>
                  <Input
                    type="datetime-local"
                    value={mintStartDate}
                    onChange={(e) => setMintStartDate(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">Leave empty for TBA</p>
                </div>
                <div className="space-y-2">
                  <Label>Mint End Date</Label>
                  <Input
                    type="datetime-local"
                    value={mintEndDate}
                    onChange={(e) => setMintEndDate(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">Leave empty for no end</p>
                </div>
              </div>
              
              <Button onClick={saveMintSchedule} disabled={isSavingSchedule}>
                {isSavingSchedule && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Save Schedule
              </Button>
              </AccordionContent>
            </AccordionItem>

            {/* Marketplace Verification Section */}
            <AccordionItem value="verification" className="border rounded-lg px-4">
              <AccordionTrigger className="hover:no-underline">
                <div className="flex items-center gap-3">
                  <CheckCircle className="w-5 h-5 text-muted-foreground" />
                  <div className="text-left">
                    <p className="font-semibold">Marketplace Verification</p>
                    <p className="text-sm text-muted-foreground font-normal">Enable listings on the marketplace</p>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="pb-4">
              <div className="flex items-center justify-between">
                <div>
                  {isCollectionAllowed ? (
                    <div className="flex items-center text-green-500">
                      <CheckCircle className="w-5 h-5 mr-2" />
                      <span className="font-medium">Verified for Marketplace</span>
                    </div>
                  ) : existingRequest?.status === 'pending' ? (
                    <div className="flex items-center text-yellow-500">
                      <Clock className="w-5 h-5 mr-2" />
                      <span className="font-medium">Pending Review</span>
                    </div>
                  ) : existingRequest?.status === 'rejected' ? (
                    <div>
                      <span className="text-red-500 font-medium">Rejected</span>
                      {existingRequest.admin_notes && (
                        <p className="text-sm text-red-400 mt-1">Reason: {existingRequest.admin_notes}</p>
                      )}
                    </div>
                  ) : (
                    <p className="text-muted-foreground">Not yet verified for marketplace listings</p>
                  )}
                </div>
                {!isCollectionAllowed && existingRequest?.status !== 'pending' && (
                  <Button
                    variant="outline"
                    onClick={() => requestVerificationMutation.mutate()}
                    disabled={requestVerificationMutation.isPending}
                  >
                    {requestVerificationMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    Request Verification
                  </Button>
                )}
              </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </TabsContent>

        {/* Creator Earnings Tab */}
        <TabsContent value="earnings" className="mt-6">
          <Card className="bg-transparent border border-border">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Wallet className="w-5 h-5" />
                Creator Earnings
              </CardTitle>
              <CardDescription>Withdraw earnings from your collection sales</CardDescription>
            </CardHeader>
            <CardContent>
              <CollectionWithdrawal
                contractAddress={contract.contract_address}
                collectionName={contract.contract_name}
                chainId={contractChainId}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Artwork & Metadata Tab */}
        <TabsContent value="artwork" className="mt-6 space-y-6">
          <Accordion type="multiple" defaultValue={[]} className="space-y-4">
            {/* Bulk Upload Section */}
            <AccordionItem value="bulk-upload" className="border rounded-lg px-4">
              <AccordionTrigger className="hover:no-underline">
                <div className="flex items-center gap-3">
                  <Upload className="w-5 h-5 text-muted-foreground" />
                  <div className="text-left">
                    <p className="font-semibold">Bulk Upload Metadata</p>
                    <p className="text-sm text-muted-foreground font-normal">Upload artwork and metadata for your NFTs</p>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="pb-4">
                <MetadataFolderUpload
                  contractAddress={contract.contract_address}
                  contractName={contract.contract_name}
                />
              </AccordionContent>
            </AccordionItem>
            
            {/* Metadata Manager Section */}
            <AccordionItem value="metadata-manager" className="border rounded-lg px-4">
              <AccordionTrigger className="hover:no-underline">
                <div className="flex items-center gap-3">
                  <FileText className="w-5 h-5 text-muted-foreground" />
                  <div className="text-left">
                    <p className="font-semibold">Metadata Manager</p>
                    <p className="text-sm text-muted-foreground font-normal">View and manage individual NFT metadata</p>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="pb-4">
                <ContractMetadataManager
                  contractAddress={contract.contract_address}
                  contractName={contract.contract_name}
                />
              </AccordionContent>
            </AccordionItem>
          </Accordion>
          
          <div className="flex gap-2">
            <SyncMetadataButton contractAddress={contract.contract_address} />
          </div>
        </TabsContent>

        {/* Phases Tab - V3 Collections Only */}
        {contract.factory_version === 'V3' && (
          <TabsContent value="phases" className="mt-6">
            <PhaseManager 
              collectionAddress={contract.contract_address}
              currencySymbol={currencySymbol}
              chainId={contractChainId}
            />
          </TabsContent>
        )}

        {/* Overview Tab */}
        <TabsContent value="overview" className="mt-6">
          <Card className="bg-transparent border border-border">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Eye className="w-5 h-5" />
                Collection Preview
              </CardTitle>
              <CardDescription>See how your collection will appear to others</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {/* Preview Banner */}
                <div className="relative h-48 rounded-lg overflow-hidden bg-gradient-to-r from-primary/20 to-secondary/20">
                  {contract.display_image && (
                    <img 
                      src={contract.display_image} 
                      alt={contract.contract_name}
                      className="w-full h-full object-cover opacity-50"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                  <div className="absolute bottom-4 left-4">
                    <h3 className="text-2xl font-bold text-white">{editForm.name || contract.contract_name}</h3>
                    <p className="text-white/80">{editForm.symbol || contract.contract_symbol}</p>
                  </div>
                </div>
                
                {/* Preview Stats */}
                <div className="border border-border rounded-lg overflow-hidden">
                  <div className="grid grid-cols-2 md:grid-cols-4">
                    <div className="p-4 text-center border-r border-b md:border-b-0 border-border">
                      <p className="text-2xl font-bold text-white">{actualMintedCount}</p>
                      <p className="text-sm text-muted-foreground">Minted</p>
                    </div>
                    <div className="p-4 text-center border-b md:border-b-0 md:border-r border-border">
                      <p className="text-2xl font-bold text-white">{contract.max_supply}</p>
                      <p className="text-sm text-muted-foreground">Total Supply</p>
                    </div>
                    <div className="p-4 text-center border-r border-border">
                      <p className="text-2xl font-bold text-white">{contract.mint_price} {currencySymbol}</p>
                      <p className="text-sm text-muted-foreground">Mint Price</p>
                    </div>
                    <div className="p-4 text-center">
                      <p className="text-2xl font-bold text-white">{mintingProgress.toFixed(0)}%</p>
                      <p className="text-sm text-muted-foreground">Progress</p>
                    </div>
                  </div>
                </div>

                {/* Status Badges */}
                <div className="flex flex-wrap gap-2">
                  {isPublic && <Badge variant="default">Public</Badge>}
                  {mintEnabled && <Badge variant="secondary">Minting Active</Badge>}
                  {whitelistEnabled && <Badge variant="outline">Whitelist Only</Badge>}
                  {contract.is_verified && <Badge>Verified</Badge>}
                  {isCollectionAllowed && <Badge variant="default">Marketplace Verified</Badge>}
                </div>
                
                <Button className="w-full" onClick={() => navigate(`/collection/${contract.contract_address}`)}>
                  View Full Collection Page
                  <ExternalLink className="w-4 h-4 ml-2" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
