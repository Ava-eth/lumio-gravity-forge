import { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Navbar } from "@/components/layout/navbar";
import { LiveCollections } from "@/components/sections/live-collections";
import { PublicCollectionMintInterface } from "@/components/nft/PublicCollectionMintInterface";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ArrowLeft, Globe, CheckCircle, Clock, Infinity, ExternalLink, Twitter, MessageCircle, Expand, ChevronLeft, ChevronRight, X } from "lucide-react";
import { usePublicLiveContracts } from "@/hooks/usePublicLiveContracts";
import { ShimmerGrid } from "@/components/ui/shimmer-card";
import { UpcomingProjects } from "@/components/sections/upcoming-projects-enhanced";
import { LiveMintSpotlight } from "@/components/sections/LiveMintSpotlight";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { format, formatDistanceToNow, isPast, isFuture, differenceInDays, differenceInHours, differenceInMinutes, differenceInSeconds } from "date-fns";
import { useNFTCollection } from "@/hooks/useNFTCollection";
import { useWallet } from "@/hooks/useWallet";
import { cn } from "@/lib/utils";
import gravityLogo from '@/assets/gravity-logo.png';
import { useGTokenPrice, formatGWithUSD, formatGAmount } from "@/hooks/useGTokenPrice";
import { useCollectionLPConfig } from "@/hooks/useLPPurchase";
import { useQuery } from "@tanstack/react-query";
import { createPublicClient, http, formatEther } from "viem";
import { NFT_COLLECTION_V3_ABI } from "@/config/contracts";
import { gravityChain, monadChain } from "@/config/chains";
import { ChainBadge } from "@/components/ui/chain-badge";

const MONAD_LOGO = "https://static.debank.com/image/monad_token/logo_url/monad/9df1611d238781f78045fba9101359a3.png";
const BASE_LOGO = "https://raw.githubusercontent.com/base-org/brand-kit/main/logo/symbol/Base_Symbol_Blue.png";

// Price display component for collection cards - fetches LP config or V3 phase prices
function CollectionPriceDisplay({
  collectionAddress,
  mintPrice,
  gTokenUsdPrice,
  factoryVersion,
  chainId,
}: {
  collectionAddress: string;
  mintPrice: number;
  gTokenUsdPrice: number;
  factoryVersion?: string;
  chainId?: number | null;
}) {
  const {
    data: lpConfig
  } = useCollectionLPConfig(collectionAddress);
  
  // For V3 collections, fetch the lowest active phase price
  const { data: v3LowestPrice } = useQuery({
    queryKey: ['v3-lowest-price', collectionAddress],
    queryFn: async () => {
      const isMonad = chainId === monadChain.id;
      const client = createPublicClient({
        chain: isMonad ? monadChain as any : gravityChain,
        transport: http(isMonad ? monadChain.rpcUrls.default.http[0] : undefined),
      });
      
      try {
        // Get phase count
        const phaseCount = await client.readContract({
          address: collectionAddress as `0x${string}`,
          abi: NFT_COLLECTION_V3_ABI,
          functionName: 'getPhaseCount',
        } as any) as bigint;
        
        if (Number(phaseCount) === 0) return null;
        
        // Get all phases and find the lowest active price
        let lowestPrice: bigint | null = null;
        
        for (let i = 0; i < Number(phaseCount); i++) {
          const phase = await client.readContract({
            address: collectionAddress as `0x${string}`,
            abi: NFT_COLLECTION_V3_ABI,
            functionName: 'getPhase',
            args: [BigInt(i)],
          } as any) as any;
          
          // Check if phase is active (property is 'active', not 'isActive')
          if (phase.active) {
            const now = Math.floor(Date.now() / 1000);
            const startTime = Number(phase.startTime);
            const endTime = Number(phase.endTime);
            const hasStarted = startTime === 0 || now >= startTime;
            const hasEnded = endTime > 0 && now > endTime;
            
            if (hasStarted && !hasEnded) {
              if (lowestPrice === null || phase.price < lowestPrice) {
                lowestPrice = phase.price;
              }
            }
          }
        }
        
        return lowestPrice !== null ? Number(formatEther(lowestPrice)) : null;
      } catch (error) {
        console.error('Error fetching V3 prices:', error);
        return null;
      }
    },
    enabled: factoryVersion === 'V3',
    staleTime: 30000,
  });
  
  const lpMintingEnabled = lpConfig?.lpMintingEnabled ?? false;
  const lpCost = lpConfig?.lpCost ?? 0;
  const isLPMint = lpMintingEnabled && mintPrice === 0;
  
  // Use V3 lowest price if available, otherwise use mintPrice
  const displayPrice = factoryVersion === 'V3' && v3LowestPrice !== null ? v3LowestPrice : mintPrice;
  
  const isMonadCollection = chainId === monadChain.id;
  const isBaseCollection = chainId === 8453;
  const currencyLabel = isBaseCollection ? 'ETH' : isMonadCollection ? 'MON' : 'G';
  const isNativeNonG = isMonadCollection || isBaseCollection;
  
  return <div className="font-bold text-sm">
      {displayPrice > 0 ? <>
          <span className="text-primary">{isNativeNonG ? displayPrice.toFixed(4) : formatGAmount(displayPrice)} {currencyLabel}</span>
          {!isNativeNonG && <div className="text-[10px] text-muted-foreground">
            {formatGWithUSD(displayPrice, gTokenUsdPrice).usd}
          </div>}
        </> : isLPMint ? <>
          <span className="bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent flex items-center justify-center gap-1">
            
            {lpCost} LP
          </span>
          <div className="text-[10px] text-lumio-primary/70">LP Mint</div>
        </> : <span className="text-green-400">FREE</span>}
    </div>;
}

// Helper to determine mint status
function getMintStatus(contract: {
  mint_start_date?: string | null;
  mint_end_date?: string | null;
  total_minted: number;
  max_supply: number;
}) {
  const now = new Date();
  const startDate = contract.mint_start_date ? new Date(contract.mint_start_date) : null;
  const endDate = contract.mint_end_date ? new Date(contract.mint_end_date) : null;

  // Sold out
  if (contract.total_minted >= contract.max_supply) {
    return {
      status: 'sold-out',
      label: 'Sold Out',
      color: 'bg-gray-500'
    };
  }

  // Ended
  if (endDate && isPast(endDate)) {
    return {
      status: 'ended',
      label: 'Ended',
      color: 'bg-gray-500'
    };
  }

  // Not started yet
  if (startDate && isFuture(startDate)) {
    return {
      status: 'upcoming',
      label: `STARTS: ${format(startDate, 'MMM d')}`,
      color: 'bg-yellow-500'
    };
  }

  // Live (started and not ended)
  return {
    status: 'live',
    label: 'Live',
    color: 'bg-green-500'
  };
}

// Format end date display
function getEndDateDisplay(endDate: string | null | undefined) {
  if (!endDate) return '∞'; // No end date = infinite
  const date = new Date(endDate);
  if (isPast(date)) return 'Ended';
  return format(date, 'MMM d');
}

// Countdown timer component
function CountdownTimer({
  endDate
}: {
  endDate: string | null | undefined;
}) {
  const [timeLeft, setTimeLeft] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0
  });
  useEffect(() => {
    if (!endDate) return;
    const calculateTimeLeft = () => {
      const end = new Date(endDate);
      const now = new Date();
      if (isPast(end)) {
        return {
          days: 0,
          hours: 0,
          minutes: 0,
          seconds: 0
        };
      }
      return {
        days: differenceInDays(end, now),
        hours: differenceInHours(end, now) % 24,
        minutes: differenceInMinutes(end, now) % 60,
        seconds: differenceInSeconds(end, now) % 60
      };
    };
    setTimeLeft(calculateTimeLeft());
    const timer = setInterval(() => setTimeLeft(calculateTimeLeft()), 1000);
    return () => clearInterval(timer);
  }, [endDate]);
  if (!endDate) return <span className="text-muted-foreground">No end date</span>;
  return <div className="flex items-center gap-1 font-mono text-sm">
      <span className="bg-background/80 px-1.5 py-0.5 rounded">{String(timeLeft.days).padStart(2, '0')}d</span>
      <span className="bg-background/80 px-1.5 py-0.5 rounded">{String(timeLeft.hours).padStart(2, '0')}h</span>
      <span className="bg-background/80 px-1.5 py-0.5 rounded">{String(timeLeft.minutes).padStart(2, '0')}m</span>
      <span className="bg-background/80 px-1.5 py-0.5 rounded">{String(timeLeft.seconds).padStart(2, '0')}s</span>
    </div>;
}

// Mint Phases component that syncs with contract state
function MintPhasesCard({
  collectionAddress,
  mintPrice,
  mintEndDate,
  currencyLabel = 'G'
}: {
  collectionAddress: string;
  mintPrice: number;
  mintEndDate?: string | null;
  currencyLabel?: string;
}) {
  const {
    address
  } = useWallet();
  const {
    whitelistEnabled,
    isWhitelisted,
    mintEnabled
  } = useNFTCollection(collectionAddress);
  const {
    data: lpConfig
  } = useCollectionLPConfig(collectionAddress);

  // LP minting check - if LP enabled and native price is 0, show LP price
  const lpMintingEnabled = lpConfig?.lpMintingEnabled ?? false;
  const lpCost = lpConfig?.lpCost ?? 0;
  const isLPMint = lpMintingEnabled && mintPrice === 0;

  // Special handling for LUMIO OG Badge collection
  const isOGBadge = collectionAddress.toLowerCase() === '0xe869068f5ebf5796a98a22007f1a0786e015734c';

  // Determine current phase based on contract state
  const isWhitelistPhase = whitelistEnabled === true;
  const isPublicPhase = mintEnabled === true && !whitelistEnabled;
  const userIsWhitelisted = isWhitelisted === true;

  // Price display helper
  const getPriceDisplay = () => {
    if (mintPrice > 0) return `${mintPrice} ${currencyLabel}`;
    if (isLPMint) return `${lpCost} LP`;
    return 'FREE';
  };
  return <Card className="border-border bg-transparent">
      <CardContent className="p-4 space-y-3">
        {/* Whitelist Phase */}
        <div className={cn("flex items-center justify-between p-3 rounded-lg transition-all", isWhitelistPhase ? "bg-transparent border border-primary/20" : "bg-transparent border border-border/50 opacity-50")}>
          <div className="flex items-center gap-3">
            {isWhitelistPhase ? userIsWhitelisted ? <Badge className="bg-green-500/20 text-green-400 border-0 text-xs">
                  <CheckCircle className="w-3 h-3 mr-1" />
                  Eligible
                </Badge> : <Badge className="bg-red-500/20 text-red-400 border-0 text-xs">
                  Not Eligible
                </Badge> : <div className="w-2 h-2 rounded-full bg-muted-foreground" />}
            <div>
              <div className="flex items-center gap-2">
                {isWhitelistPhase && <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
                  </span>}
                <span className="font-medium">Whitelist</span>
                {!isWhitelistPhase && <Badge variant="secondary" className="text-xs">
                    {isPublicPhase ? 'ENDED' : 'INACTIVE'}
                  </Badge>}
              </div>
              <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                Price: {isLPMint}
                <span className={isLPMint ? "text-lumio-primary font-medium" : ""}>{getPriceDisplay()}</span>
              </div>
            </div>
          </div>
          
          {isWhitelistPhase && <div className="text-right">
              <div className="text-xs text-muted-foreground">ENDS</div>
              <CountdownTimer endDate={mintEndDate} />
            </div>}
        </div>
        
        {/* Public Phase */}
        <div className={cn("flex items-center justify-between p-3 rounded-lg transition-all", isPublicPhase ? "bg-transparent border border-primary/20" : "bg-transparent border border-border/50 opacity-50")}>
          <div className="flex items-center gap-3">
            {isPublicPhase ? <Badge className="bg-green-500/20 text-green-400 border-0 text-xs">
                <CheckCircle className="w-3 h-3 mr-1" />
                Eligible
              </Badge> : <div className="w-2 h-2 rounded-full bg-muted-foreground" />}
            <div>
              <div className="flex items-center gap-2">
                {isPublicPhase && <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                  </span>}
                <span className="font-medium">Public</span>
                {isWhitelistPhase && !isOGBadge && <Badge variant="secondary" className="text-xs">UPCOMING</Badge>}
                {isOGBadge && <Badge variant="secondary" className="text-xs">NO PUBLIC PHASE</Badge>}
                {!mintEnabled && !isWhitelistPhase && !isOGBadge && <Badge variant="secondary" className="text-xs">INACTIVE</Badge>}
              </div>
              <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                Price: {isLPMint}
                <span className={isLPMint ? "text-lumio-primary font-medium" : ""}>{getPriceDisplay()}</span>
              </div>
            </div>
          </div>
          
          {isPublicPhase && <div className="text-right">
              <div className="text-xs text-muted-foreground">ENDS</div>
              <CountdownTimer endDate={mintEndDate} />
            </div>}
        </div>
      </CardContent>
    </Card>;
}

// Eligibility Header component that syncs with contract state
function EligibilityHeader({
  collectionAddress,
  totalMinted,
  maxSupply,
  mintPrice,
  gTokenUsdPrice,
  currencyLabel = 'G',
  isNativeNonG = false
}: {
  collectionAddress: string;
  totalMinted: number;
  maxSupply: number;
  mintPrice: number;
  gTokenUsdPrice: number;
  currencyLabel?: string;
  isNativeNonG?: boolean;
}) {
  const {
    address
  } = useWallet();
  const {
    whitelistEnabled,
    isWhitelisted,
    mintEnabled
  } = useNFTCollection(collectionAddress);
  const {
    data: lpConfig
  } = useCollectionLPConfig(collectionAddress);

  // LP minting check - if LP enabled and G price is 0, show LP price
  const lpMintingEnabled = lpConfig?.lpMintingEnabled ?? false;
  const lpCost = lpConfig?.lpCost ?? 0;
  const isLPMint = lpMintingEnabled && mintPrice === 0;

  // Special handling for LUMIO OG Badge collection
  const isOGBadge = collectionAddress.toLowerCase() === '0xe869068f5ebf5796a98a22007f1a0786e015734c';
  const displaySupply = isOGBadge ? '∞' : maxSupply >= 1000000 ? '∞' : maxSupply.toLocaleString();
  const isWhitelistPhase = whitelistEnabled === true;
  const isPublicPhase = mintEnabled === true && !whitelistEnabled;
  const userIsWhitelisted = isWhitelisted === true;

  // Determine eligibility based on current phase
  const isEligible = isPublicPhase || isWhitelistPhase && userIsWhitelisted;
  const currentPhase = isWhitelistPhase ? 'Whitelist' : isPublicPhase ? 'Public' : 'Inactive';
  const mintedPercent = maxSupply > 0 ? Math.round(totalMinted / maxSupply * 100) : 0;
  return <Card className="border-border bg-transparent overflow-hidden">
      <CardContent className="p-0">
        {/* Header with Eligibility + Total Minted */}
        <div className="flex items-center justify-between p-4 border-b border-border">
          <div className="flex items-center gap-2">
            {isEligible ? <Badge className="bg-green-500/20 text-green-400 border border-green-500/30">
                <CheckCircle className="w-3 h-3 mr-1" />
                Eligible
              </Badge> : <Badge className="bg-red-500/20 text-red-400 border border-red-500/30">
                Not Eligible
              </Badge>}
            <span className="text-muted-foreground">•</span>
            <div className="flex items-center gap-1.5">
              {(isWhitelistPhase || isPublicPhase) && <span className="relative flex h-2 w-2">
                  <span className={cn("animate-ping absolute inline-flex h-full w-full rounded-full opacity-75", isWhitelistPhase ? "bg-primary" : "bg-green-400")}></span>
                  <span className={cn("relative inline-flex rounded-full h-2 w-2", isWhitelistPhase ? "bg-primary" : "bg-green-500")}></span>
                </span>}
              <span className="font-medium">{currentPhase}</span>
            </div>
          </div>
          
          <div className="text-right">
            <span className="text-xs text-muted-foreground">Total Minted</span>
            <div className="flex items-center gap-2">
              <span className="text-primary font-bold">{mintedPercent}%</span>
              <span className="text-sm text-muted-foreground">
                {totalMinted.toLocaleString()} / {displaySupply}
              </span>
            </div>
          </div>
        </div>
        
        {/* Progress Bar */}
        <div className="px-4 py-3">
          <Progress value={mintedPercent} className="h-2" style={{
          background: 'rgba(255,255,255,0.1)'
        }} />
        </div>
        
        {/* Price Display */}
        <div className="px-4 pb-4">
          <div className="flex items-baseline gap-2">
            <span className="text-sm text-muted-foreground">Price</span>
            {isLPMint && <Badge className="bg-lumio-primary/20 text-lumio-primary border-lumio-primary/30 text-xs">
                
                LP Mint
              </Badge>}
          </div>
          <div className="text-3xl font-bold">
            {mintPrice > 0 ? <>
                {mintPrice} {currencyLabel}
                {!isNativeNonG && <span className="text-sm font-normal text-muted-foreground ml-2">
                  {formatGWithUSD(mintPrice, gTokenUsdPrice).usd}
                </span>}
              </> : isLPMint ? <span className="bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
                {lpCost} LP
              </span> : <span className="text-green-400">FREE MINT</span>}
          </div>
        </div>
      </CardContent>
    </Card>;
}
const Live = () => {
  const {
    contractAddress
  } = useParams();
  const navigate = useNavigate();
  const {
    publicContracts,
    allPublicContracts,
    loading
  } = usePublicLiveContracts();
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [isImageExpanded, setIsImageExpanded] = useState(false);

  // G token USD price for conversions
  const {
    usdPrice: gTokenUsdPrice
  } = useGTokenPrice();
  const handleBack = () => {
    navigate("/live");
  };
  if (contractAddress) {
    // Find the contract details from allPublicContracts (includes spotlight-only contracts)
    const selectedContract = allPublicContracts.find(c => c.contract_address.toLowerCase() === contractAddress.toLowerCase());
    const mintStatus = selectedContract ? getMintStatus(selectedContract) : null;
    const mintedPercent = selectedContract && selectedContract.max_supply > 0 ? Math.round(selectedContract.total_minted / selectedContract.max_supply * 100) : 0;

    // Mock gallery images - in production, fetch from collection metadata
    const galleryImages = selectedContract?.display_image ? [selectedContract.display_image, selectedContract.first_nft_image].filter(Boolean) : selectedContract?.first_nft_image ? [selectedContract.first_nft_image] : [];
    return <div className="min-h-screen flex flex-col bg-gradient-to-b from-background via-background to-black/50">
        <Navbar />
        
        {/* Back button - sticky on mobile */}
        <div className="container mx-auto px-4 pt-4">
          <Button variant="ghost" onClick={handleBack} className="text-muted-foreground hover:text-foreground">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Live Collections
          </Button>
        </div>

        {selectedContract ? <div className="container mx-auto px-4 py-6 flex-1">
            {/* Chain Badge + Collection Name Header */}
            <div className="flex items-center gap-3 mb-6">
              {(() => {
                const collChainId = (selectedContract as any).chain_id;
                const isMonadColl = collChainId === monadChain.id;
                const isBaseColl = collChainId === 8453;
                const cLogo = isBaseColl ? BASE_LOGO : isMonadColl ? MONAD_LOGO : gravityLogo;
                const cName = isBaseColl ? 'BASE' : isMonadColl ? 'MONAD' : 'GRAVITY';
                const explorerUrl = isBaseColl
                  ? `https://basescan.org/address/${contractAddress}`
                  : isMonadColl 
                  ? `https://explorer.monad.xyz/address/${contractAddress}`
                  : `https://explorer.gravity.xyz/address/${contractAddress}`;
                return <>
                  <Badge className="bg-purple-600/20 text-purple-400 border border-purple-500/30 px-3 py-1">
                    <img src={cLogo} alt={cName} className="w-4 h-4 mr-1.5 rounded-full" />
                    {cName}
                  </Badge>
                  <h1 className="text-2xl md:text-3xl font-bold flex items-center gap-2">
                    {selectedContract.contract_name}
                    {selectedContract.is_verified && <img src="https://imgur.com/2OGgRaf.png" alt="Verified" className="h-6 w-6" />}
                  </h1>
                  
                  {/* Social Links */}
                  <div className="ml-auto flex items-center gap-2">
                    <Button variant="ghost" size="icon" className="w-9 h-9 rounded-full bg-muted/50" asChild>
                      <a href={explorerUrl} target="_blank" rel="noopener noreferrer">
                        <Globe className="w-4 h-4" />
                      </a>
                    </Button>
                  </div>
                </>;
              })()}
            </div>

            {/* Main Grid: Image Left, Mint Panel Right */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8">
              
              {/* LEFT SIDE - Image Gallery */}
              <div className="space-y-4">
                {/* Main Image */}
                <div className="relative aspect-square bg-gradient-to-br from-primary/10 to-purple-900/20 rounded-2xl overflow-hidden group">
                  {galleryImages.length > 0 ? <img src={galleryImages[selectedImageIndex] || galleryImages[0]} alt={selectedContract.contract_name} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center">
                      <div className="text-center p-8">
                        <div className="text-6xl font-bold text-primary/20 mb-4">
                          {selectedContract.contract_symbol}
                        </div>
                        <p className="text-muted-foreground">No preview available</p>
                      </div>
                    </div>}
                  
                  {/* Expand button */}
                  <button className="absolute top-4 right-4 p-2 bg-black/50 backdrop-blur-sm rounded-lg opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => setIsImageExpanded(true)}>
                    <Expand className="w-5 h-5 text-white" />
                  </button>
                  
                  {/* Image navigation arrows */}
                  {galleryImages.length > 1 && <>
                      <button className="absolute left-4 top-1/2 -translate-y-1/2 p-2 bg-black/50 backdrop-blur-sm rounded-full opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => setSelectedImageIndex(prev => prev === 0 ? galleryImages.length - 1 : prev - 1)}>
                        <ChevronLeft className="w-5 h-5 text-white" />
                      </button>
                      <button className="absolute right-4 top-1/2 -translate-y-1/2 p-2 bg-black/50 backdrop-blur-sm rounded-full opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => setSelectedImageIndex(prev => prev === galleryImages.length - 1 ? 0 : prev + 1)}>
                        <ChevronRight className="w-5 h-5 text-white" />
                      </button>
                    </>}
                </div>
                
                {/* Thumbnail Gallery */}
                {galleryImages.length > 1 && <div className="flex gap-3 overflow-x-auto pb-2">
                    {galleryImages.map((img, idx) => <button key={idx} className={cn("relative w-20 h-20 rounded-xl overflow-hidden flex-shrink-0 border-2 transition-all", selectedImageIndex === idx ? "border-primary ring-2 ring-primary/30" : "border-transparent hover:border-muted-foreground/30")} onClick={() => setSelectedImageIndex(idx)}>
                        <img src={img} alt="" className="w-full h-full object-cover" />
                      </button>)}
                  </div>}
                
                {/* Explore Collection Link */}
                <Button variant="outline" className="w-full" onClick={() => navigate(`/collection/${contractAddress}`)}>
                  Explore Collection
                  <ExternalLink className="w-4 h-4 ml-2" />
                </Button>
                
                {/* Image Expand Modal */}
                <Dialog open={isImageExpanded} onOpenChange={setIsImageExpanded}>
                  <DialogContent className="max-w-4xl p-0 bg-black/95 border-border/30">
                    <div className="relative">
                      <button onClick={() => setIsImageExpanded(false)} className="absolute top-4 right-4 z-10 p-2 bg-black/50 backdrop-blur-sm rounded-full hover:bg-black/70 transition-colors">
                        <X className="w-5 h-5 text-white" />
                      </button>
                      {galleryImages.length > 0 && <img src={galleryImages[selectedImageIndex] || galleryImages[0]} alt={selectedContract.contract_name} className="w-full h-auto max-h-[80vh] object-contain" />}
                      {galleryImages.length > 1 && <>
                          <button className="absolute left-4 top-1/2 -translate-y-1/2 p-3 bg-black/50 backdrop-blur-sm rounded-full hover:bg-black/70 transition-colors" onClick={() => setSelectedImageIndex(prev => prev === 0 ? galleryImages.length - 1 : prev - 1)}>
                            <ChevronLeft className="w-6 h-6 text-white" />
                          </button>
                          <button className="absolute right-4 top-1/2 -translate-y-1/2 p-3 bg-black/50 backdrop-blur-sm rounded-full hover:bg-black/70 transition-colors" onClick={() => setSelectedImageIndex(prev => prev === galleryImages.length - 1 ? 0 : prev + 1)}>
                            <ChevronRight className="w-6 h-6 text-white" />
                          </button>
                        </>}
                    </div>
                  </DialogContent>
                </Dialog>
              </div>

              {/* RIGHT SIDE - Mint Panel */}
              {(() => {
                const _cidRaw = (selectedContract as any).chain_id;
                const _cid = Number(_cidRaw) || undefined;
                const _curr = _cid === 8453 ? 'ETH' : _cid === 143 ? 'MON' : 'G';
                const _nonG = _cid === 8453 || _cid === 143;
                return (
                  <div className="space-y-4">
                    {/* Eligibility + Progress Bar Card - Only show for V2 (V3 shows eligibility per phase) */}
                    {selectedContract.factory_version !== 'V3' && (
                      <EligibilityHeader collectionAddress={contractAddress} totalMinted={selectedContract.total_minted} maxSupply={selectedContract.max_supply} mintPrice={selectedContract.mint_price} gTokenUsdPrice={gTokenUsdPrice} currencyLabel={_curr} isNativeNonG={_nonG} />
                    )}

                    {/* Mint Interface */}
                    <PublicCollectionMintInterface collectionAddress={contractAddress} collectionName={selectedContract.contract_name} collectionSymbol={selectedContract.contract_symbol} mintStartDate={selectedContract.mint_start_date} mintEndDate={selectedContract.mint_end_date} chainId={_cid} />

                    {/* Mint Phases - Only show for V2 collections (V3 has phases in the mint interface) */}
                    {selectedContract.factory_version !== 'V3' && (
                      <MintPhasesCard collectionAddress={contractAddress} mintPrice={selectedContract.mint_price} mintEndDate={selectedContract.mint_end_date} currencyLabel={_curr} />
                    )}

                {/* Creator Info */}
                <Card className="border-border bg-transparent">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      {selectedContract.creator_avatar ? <img src={selectedContract.creator_avatar} alt={selectedContract.creator_name} className="w-10 h-10 rounded-full border-2 border-primary/30" /> : <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-purple-600 flex items-center justify-center text-white font-bold">
                          {(selectedContract.creator_name || 'C')[0].toUpperCase()}
                        </div>}
                      <div className="flex-1">
                        <div className="text-xs text-muted-foreground">Created by</div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium">
                            {selectedContract.creator_name || `${selectedContract.creator_wallet.slice(0, 6)}...${selectedContract.creator_wallet.slice(-4)}`}
                          </span>
                          {selectedContract.is_verified_creator && <img src="https://imgur.com/XnJjBmi.png" alt="Verified" className="h-4 w-4" />}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                  </div>
                );
              })()}
            </div>
          </div> : loading ? <div className="container mx-auto px-4 py-12">
            <ShimmerGrid count={1} variant="collection" columns={1} />
          </div> : <div className="container mx-auto px-4 py-12 text-center">
            <h2 className="text-2xl font-bold mb-4">Collection Not Found</h2>
            <p className="text-muted-foreground mb-6">This collection may not be available for public minting.</p>
            <Button onClick={handleBack}>Back to Live Collections</Button>
          </div>}
        
        <Footer />
      </div>;
  }
  return <div className="min-h-screen flex flex-col
               bg-[url('')] 
               bg-cover bg-center bg-fixed bg-no-repeat">
      <Navbar />

      {/* Featured Live Mint Spotlight Banner */}
      <LiveMintSpotlight />

      {/* Upcoming Projects (reuse homepage enhanced component for parity) */}
      <div className="container px-4 mx-auto">
        <UpcomingProjects />
      </div>

      {/* Public Live Contracts Section */}
      <section className="bg-background flex-1 bg-transparent py-[2px]">
        <div className="container mx-auto px-4">
          <div className="flex items-center gap-2 sm:gap-3 mb-6 sm:mb-8 flex-wrap">
            <h2 className="text-2xl sm:text-3xl font-bold drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">Mint Now</h2>
            <Badge variant="secondary" className="bg-primary/20 text-xs sm:text-sm whitespace-nowrap">
              {publicContracts.length} Public
            </Badge>
          </div>

          {loading ? <ShimmerGrid count={6} variant="collection" columns={3} /> : publicContracts.length === 0 ? <Card>
              <CardContent className="py-12 text-center">
                <Globe className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="text-lg font-semibold mb-2">No Public Contracts</h3>
                <p className="text-muted-foreground">No contracts are currently available for public minting</p>
              </CardContent>
            </Card> : <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {publicContracts.map(contract => {
            const mintStatus = getMintStatus(contract);
            const mintedPercent = contract.max_supply > 0 ? Math.round(contract.total_minted / contract.max_supply * 100) : 0;
            const isDisabled = mintStatus.status === 'ended' || mintStatus.status === 'sold-out';
            return <Card key={contract.contract_id} className={`group overflow-hidden transition-all border-border bg-transparent hover:border-primary/50 ${isDisabled ? 'opacity-60' : 'hover:shadow-xl hover:shadow-primary/10'}`}>
                    {/* Image Section */}
                    <div className="relative aspect-[4/3] bg-gradient-to-br from-primary/20 to-primary/5 overflow-hidden cursor-pointer" onClick={() => !isDisabled && navigate(`/live/${contract.contract_address}`)}>
                      {contract.display_image || contract.first_nft_image ? <img src={contract.display_image || contract.first_nft_image || ""} alt={contract.contract_name} className={`w-full h-full object-cover transition-transform duration-300 ${!isDisabled ? 'group-hover:scale-105' : ''}`} onError={e => {
                  e.currentTarget.style.display = "none";
                }} /> : <div className="w-full h-full flex items-center justify-center p-4 bg-gradient-to-br from-primary/30 to-purple-600/30">
                          <div className="text-center">
                            <h3 className="text-2xl font-bold mb-2 text-white drop-shadow-lg">{contract.contract_name}</h3>
                            <Badge variant="secondary" className="text-sm bg-black/30 backdrop-blur-sm">
                              {contract.contract_symbol}
                            </Badge>
                          </div>
                        </div>}
                      
                      {/* Featured Badge (Magic Eden style) */}
                      {contract.is_featured && <div className="absolute top-3 left-3">
                          <Badge className="bg-gradient-to-r from-pink-500 to-purple-500 text-white text-xs font-semibold px-3 py-1 rounded-full shadow-lg">
                            <span className="mr-1.5 font-bold">M</span>
                            Featured
                          </Badge>
                        </div>}
                      
                      {/* Chain Icon (top right) */}
                      <div className="absolute top-3 right-3">
                        <div className="w-8 h-8 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center">
                          <img 
                            src={(contract as any).chain_id === 8453 ? BASE_LOGO : (contract as any).chain_id === monadChain.id ? MONAD_LOGO : gravityLogo} 
                            alt={(contract as any).chain_id === 8453 ? "Base" : (contract as any).chain_id === monadChain.id ? "Monad" : "Gravity"} 
                            className="w-5 h-5 rounded-full" 
                          />
                        </div>
                      </div>
                    </div>

                    {/* Content Section */}
                    <CardContent className="p-4 bg-transparent">
                      {/* Collection Name */}
                      <div className="flex items-center gap-2 mb-4">
                        <h3 className="font-bold text-lg truncate">{contract.contract_name}</h3>
                        {contract.is_verified && <img src="https://imgur.com/2OGgRaf.png" alt="Verified" className="h-5 w-5 shrink-0" />}
                      </div>

                      {/* Stats Row (Magic Eden style) */}
                      <div className="grid grid-cols-3 gap-4 mb-4">
                        <div className="text-center">
                          <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Price</div>
                          <CollectionPriceDisplay collectionAddress={contract.contract_address} mintPrice={contract.mint_price} gTokenUsdPrice={gTokenUsdPrice} factoryVersion={contract.factory_version || undefined} chainId={(contract as any).chain_id} />
                        </div>
                        <div className="text-center">
                          <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Items</div>
                          <div className="font-bold text-sm">
                            {contract.contract_address.toLowerCase() === '0xe869068f5ebf5796a98a22007f1a0786e015734c' ? <span>∞</span> : contract.max_supply >= 1000000 ? 'TBA' : contract.max_supply.toLocaleString()}
                          </div>
                        </div>
                        <div className="text-center">
                          <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Minted</div>
                          <div className="font-bold text-sm">{mintedPercent}%</div>
                        </div>
                      </div>

                      {/* Status Row + Mint Button */}
                      <div className="flex items-center justify-between pt-3 border-t border-border">
                        {/* Live/Status indicator */}
                        <div className="flex items-center gap-2">
                          {mintStatus.status === 'live' && <>
                              <span className="relative flex h-2.5 w-2.5">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-500"></span>
                              </span>
                              <span className="text-green-500 font-semibold text-sm">Live</span>
                            </>}
                          {mintStatus.status === 'upcoming' && <span className="text-muted-foreground text-sm">{mintStatus.label}</span>}
                          {mintStatus.status === 'sold-out' && <span className="text-gray-400 font-semibold text-sm">Sold Out</span>}
                          {mintStatus.status === 'ended' && <span className="text-gray-400 font-semibold text-sm">Ended</span>}
                        </div>
                        
                        {/* Mint Button */}
                        {!isDisabled && (
                          <Button 
                            size="sm" 
                            className="h-8 px-4 bg-primary hover:bg-primary/90 font-semibold"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/live/${contract.contract_address}`);
                            }}
                          >
                            Mint
                          </Button>
                        )}
                        {isDisabled && (
                          <div className="text-sm text-muted-foreground">
                            {mintStatus.status === 'sold-out' ? '100%' : 'Ended'}
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>;
          })}
            </div>}
        </div>
      </section>

      <Footer />
    </div>;
};
export default Live;