import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { useReadContract, usePublicClient, useWriteContract } from "wagmi";
import { debug } from "@/lib/debug";
import { useQuery } from "@tanstack/react-query";
import { Helmet } from "react-helmet-async";
import { supabase } from "@/integrations/supabase/client";
import { Navbar } from "@/components/layout/navbar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Share2, ShoppingCart, ExternalLink, Heart, DollarSign, Tag, Users, Clock, TrendingDown, Zap, AlertCircle } from "lucide-react";
import { useMarketplace } from "@/hooks/useMarketplace";
import { useOpenMarketplace } from "@/hooks/useOpenMarketplace";
import { useIsLumioCollection } from "@/hooks/useIsLumioCollection";
import { useFloorPrice } from "@/hooks/useCollectionStatsHelper";
import { useWallet } from "@/hooks/useWallet";
import { useMarketplaceListing } from "@/hooks/useMarketplaceListings";
import { useToast } from "@/hooks/use-toast";
import { formatEther, parseEther } from "viem";
import { useNFTLike } from "@/hooks/useNFTLike";
import { useNFTView } from "@/hooks/useNFTView";
import { useNFTLastSale } from "@/hooks/useNFTLastSale";
import { useGTokenPrice, formatGWithUSD, formatGAmount } from "@/hooks/useGTokenPrice";
import { MARKETPLACE_CONTRACT_ADDRESS, MARKETPLACE_ABI, OPEN_MARKET_CONFIG } from "@/config/contracts";
import { gravityChain } from "@/config/wagmi";
import { MakeOfferDialog } from "@/components/marketplace/MakeOfferDialog";
import { NFTOffersDisplay } from "@/components/marketplace/NFTOffersDisplay";
import { OpenMarketNFTOffersDisplay } from "@/components/marketplace/OpenMarketNFTOffersDisplay";
import { RoyaltySplitConfig } from "@/components/marketplace/RoyaltySplitConfig";
import { CollectionVerificationStatus } from "@/components/marketplace/CollectionVerificationStatus";
import { useExternalNFTMarketplaceListing } from "@/hooks/useExternalMarketplaceItems";
import { extractRarityData } from "@/lib/rarity-utils";
import { useIndexerNFT } from "@/hooks/useIndexerNFT";
import { useCollectionOffers } from "@/hooks/useCollectionOffers";
import { useOpenMarketCollectionOffers } from "@/hooks/useOpenMarketCollectionOffers";

const DEBUG = import.meta.env.DEV && false;

const NFT_COLLECTION_ABI = [
  {
    inputs: [{ name: "tokenId", type: "uint256" }],
    name: "tokenURI",
    outputs: [{ name: "", type: "string" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "tokenId", type: "uint256" }],
    name: "ownerOf",
    outputs: [{ name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
] as const;

const ERC721_APPROVE_ABI = [
  {
    inputs: [
      { name: "to", type: "address" },
      { name: "tokenId", type: "uint256" }
    ],
    name: "approve",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
] as const;

export default function NFTProfile() {
  const { collectionAddress, tokenId } = useParams<{ collectionAddress: string; tokenId: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const publicClient = usePublicClient({ chainId: gravityChain.id });
  const { isConnected, address } = useWallet();
  
  // Detect if collection is from Lumio factory or external
  const { isLumioCollection, isLoading: isCheckingCollection } = useIsLumioCollection(collectionAddress || '');
  
  // Use appropriate marketplace based on collection type
  const lumioMarketplace = useMarketplace();
  const openMarketplace = useOpenMarketplace();
  
  // Select marketplace functions based on collection type
  const { buyNFT, isPending: lumioIsPending, listNFT, createAuction } = lumioMarketplace;
  const isPending = isLumioCollection ? lumioIsPending : openMarketplace.isPending;
  
  // Check verification status for external collections
  const { data: isVerifiedOnChain } = useReadContract({
    address: OPEN_MARKET_CONFIG.address as `0x${string}`,
    abi: OPEN_MARKET_CONFIG.abi,
    functionName: 'verifiedCollections',
    args: [collectionAddress as `0x${string}`],
    chainId: gravityChain.id,
    query: {
      enabled: !isLumioCollection && !!collectionAddress,
    }
  });
  
  // Query database for Open Market listing (FAST - instant display)
  const { data: externalMarketplaceListing, isLoading: isLoadingDbListing } = useExternalNFTMarketplaceListing(
    collectionAddress || '', 
    tokenId || ''
  );
  
  // Fetch the real listId from blockchain if database doesn't have it
  const { data: blockchainListId } = useQuery({
    queryKey: ['open-market-list-id', collectionAddress, tokenId],
    queryFn: async () => {
      if (!publicClient || !collectionAddress || !tokenId) return null;
      
      // Get nextListId to know the range
      const nextListId = await publicClient.readContract({
        address: OPEN_MARKET_CONFIG.address as `0x${string}`,
        abi: OPEN_MARKET_CONFIG.abi,
        functionName: 'nextListId',
      } as any) as bigint;
      
      // Scan from newest to oldest (more likely to find recent listings first)
      for (let i = Number(nextListId) - 1; i >= 0; i--) {
        try {
          const listing = await publicClient.readContract({
            address: OPEN_MARKET_CONFIG.address as `0x${string}`,
            abi: OPEN_MARKET_CONFIG.abi,
            functionName: 'listings',
            args: [BigInt(i)],
          } as any) as any;
          
          // listing[0] = seller, listing[1] = token, listing[2] = tokenId, listing[4] = pricePerUnit
          const listingToken = listing[1]?.toLowerCase();
          const listingTokenId = listing[2];
          const pricePerUnit = listing[4];
          const seller = listing[0];
          
          // Check if this listing matches our NFT and is active
          if (listingToken === collectionAddress.toLowerCase() && 
              listingTokenId?.toString() === tokenId &&
              pricePerUnit > 0n &&
              seller !== '0x0000000000000000000000000000000000000000') {
            DEBUG && console.log('Found matching listId from blockchain:', i);
            return BigInt(i);
          }
        } catch (err) {
          // Skip failed reads
        }
      }
      return null;
    },
    enabled: !!publicClient && !!collectionAddress && !!tokenId && 
             !!externalMarketplaceListing && 
             (!externalMarketplaceListing.list_id || externalMarketplaceListing.list_id === 0),
    staleTime: 60000,
  });
  
  // Use database listing (instant) - marketplace listener keeps this updated
  // Use blockchain listId as fallback if database doesn't have it
  const resolvedListId = externalMarketplaceListing?.list_id && externalMarketplaceListing.list_id > 0
    ? externalMarketplaceListing.list_id
    : blockchainListId !== null && blockchainListId !== undefined
      ? Number(blockchainListId)
      : null;
  
  const currentOpenMarketListing = externalMarketplaceListing 
    ? {
        listId: resolvedListId,
        token: externalMarketplaceListing.collection_address,
        tokenId: BigInt(externalMarketplaceListing.token_id),
        seller: externalMarketplaceListing.seller_address,
        payToken: '0x0000000000000000000000000000000000000000', // ETH
        pricePerUnit: parseEther(String(externalMarketplaceListing.price)), // Convert decimal back to wei
        quantity: 1n,
        isActive: externalMarketplaceListing.is_active,
        marketplaceContract: externalMarketplaceListing.marketplace_contract, // V1/V2 contract
      }
    : undefined;
  
  const openMarketListId = currentOpenMarketListing?.listId !== undefined && currentOpenMarketListing.listId !== null
    ? BigInt(currentOpenMarketListing.listId) 
    : undefined;
  
  // Get collection floor price - hybrid approach: on-chain + database fallback
  const { data: onChainFloorPrice } = useFloorPrice(collectionAddress);
  
  // Fetch floor price from database (active listings + cache)
  // Checks BOTH marketplace_items (Lumio) and external_marketplace_items (Open Market)
  const { data: dbFloorPrice } = useQuery({
    queryKey: ['nft-floor-price-db', collectionAddress?.toLowerCase()],
    queryFn: async () => {
      if (!collectionAddress) return null;
      
      const prices: number[] = [];
      
      // Check marketplace_items (Lumio Factory listings)
      const { data: lumioListings } = await supabase
        .from('marketplace_items')
        .select('price')
        .eq('contract_address', collectionAddress.toLowerCase())
        .eq('is_active', true)
        .gt('price', 0)
        .order('price', { ascending: true })
        .limit(1);
      
      if (lumioListings && lumioListings.length > 0 && lumioListings[0].price) {
        prices.push(Number(lumioListings[0].price));
      }
      
      // Check external_marketplace_items (Open Market listings)
      const { data: externalListings } = await supabase
        .from('external_marketplace_items')
        .select('price')
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('is_active', true)
        .gt('price', 0)
        .order('price', { ascending: true })
        .limit(1);
      
      if (externalListings && externalListings.length > 0 && externalListings[0].price) {
        prices.push(Number(externalListings[0].price));
      }
      
      // Return minimum floor from both sources
      if (prices.length > 0) {
        const floor = Math.min(...prices);
        return floor;
      }
      
      return null;
    },
    enabled: !!collectionAddress,
    staleTime: 30000,
  });
  
  // Use on-chain price ALWAYS if the query succeeded (even if 0 means no listings)
  // Only fallback to DB if on-chain query failed/is undefined
  const onChainFloorFormatted = onChainFloorPrice !== undefined 
    ? Number(formatEther(onChainFloorPrice)) 
    : null;
  
  // On-chain is authoritative - if it returns 0, that means no active listings
  // Only use DB if on-chain query hasn't returned yet
  const floorPrice = onChainFloorFormatted !== null 
    ? (onChainFloorFormatted > 0 ? onChainFloorFormatted : null)
    : dbFloorPrice;

  // Fetch offers for this NFT from Main Marketplace
  const { data: offersData } = useReadContract({
    address: MARKETPLACE_CONTRACT_ADDRESS as `0x${string}`,
    abi: MARKETPLACE_ABI,
    functionName: 'getOffers',
    args: collectionAddress && tokenId ? [collectionAddress as `0x${string}`, BigInt(tokenId)] : undefined,
    query: {
      enabled: !!collectionAddress && !!tokenId,
    }
  });

  // Calculate top offer from all offers (including expired but active ones)
  const topOffer = offersData && Array.isArray(offersData) && offersData.length > 0
    ? offersData
        .filter((offer: any) => offer.active) // Only consider active offers
        .reduce((max: any, offer: any) => {
          if (!max) return offer;
          return offer.offerPrice > max.offerPrice ? offer : max;
        }, null)
    : null;

  const topOfferPrice = topOffer ? Number(formatEther(topOffer.offerPrice)) : null;
  
  const { writeContractAsync } = useWriteContract();

  const [metadata, setMetadata] = useState<any>(null);
  const [owner, setOwner] = useState<string>("");
  const [isListingOpen, setIsListingOpen] = useState(false);
  const [isOfferDialogOpen, setIsOfferDialogOpen] = useState(false);
  const [isRoyaltySplitOpen, setIsRoyaltySplitOpen] = useState(false);
  const [listingForm, setListingForm] = useState({
    price: "",
    listing_type: "fixed_price",
    auction_duration: "24",
    listing_duration: "30", // Duration in days for Open Marketplace listings
    isPrivate: false,
    allowedAddress: "",
  });
  const [approvalStep, setApprovalStep] = useState<'idle' | 'approving' | 'approved' | 'listing'>('idle');

  // ⚡ FAST: Try Indexer API first for external collections (no RPC calls!)
  // IMPORTANT: Wait for isLumioCollection check to complete before calling indexer
  // to prevent race condition where indexer is called for Lumio collections
  const { data: indexerNFT, isLoading: isLoadingIndexer } = useIndexerNFT(
    !isCheckingCollection && !isLumioCollection ? collectionAddress : undefined,
    !isCheckingCollection && !isLumioCollection ? tokenId : undefined
  );

  // Get listing/auction data
  const { listing, auction, isListed, isAuction } = useMarketplaceListing(
    collectionAddress as `0x${string}`,
    tokenId ? BigInt(tokenId) : undefined,
  );

  // Determine the actual owner (seller if listed, blockchain owner otherwise)
  // Priority: OpenMarket seller > Lumio marketplace seller > blockchain owner
  const actualOwner = currentOpenMarketListing?.seller 
    ? currentOpenMarketListing.seller 
    : (isListed && listing?.seller ? listing.seller : owner);

  // Like and view functionality - use actual owner
  const {
    isLiked,
    toggleLike,
    isLoading: isLikeLoading,
  } = useNFTLike(collectionAddress || "", tokenId || "", actualOwner);

  // Record view automatically - use actual owner
  useNFTView(collectionAddress || "", tokenId || "", actualOwner);

  // Fetch last sale price
  const { data: lastSale } = useNFTLastSale(collectionAddress || "", tokenId || "");

  // G token USD price for conversions
  const { usdPrice: gTokenUsdPrice } = useGTokenPrice();

  // Fetch NFT metadata - Priority: Indexer API > Database > Blockchain RPC
  useEffect(() => {
    if (!collectionAddress || !tokenId || !publicClient) return;
    
    // Wait for collection type check to complete before deciding data source
    if (isCheckingCollection) return;

    // ⚡ FAST PATH: Use Indexer API data if available (external collections only)
    if (indexerNFT && !isLumioCollection) {
      setMetadata({
        name: indexerNFT.name || `Token #${tokenId}`,
        description: indexerNFT.description || '',
        image: indexerNFT.image_url || '',
        attributes: indexerNFT.attributes || [],
      });
      
      setOwner(indexerNFT.owner_address || '');
      return; // Skip blockchain fetching entirely
    }

    const fetchNFTData = async () => {
      try {
        // Get tokenURI from contract via RPC
        const tokenURI = (await publicClient.readContract({
          address: collectionAddress as `0x${string}`,
          abi: NFT_COLLECTION_ABI,
          functionName: "tokenURI",
          args: [BigInt(tokenId)],
        } as any)) as string;

        if (!tokenURI) {
          throw new Error("Token URI is empty");
        }

        // Convert IPFS URLs to HTTP gateway
        const convertIpfsUrl = (url: string) => {
          if (url.startsWith('ipfs://')) {
            return url.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/');
          }
          return url;
        };

        const metadataUrl = convertIpfsUrl(tokenURI);

        // Fetch metadata JSON
        const metadataResponse = await fetch(metadataUrl);
        if (!metadataResponse.ok) {
          throw new Error(`Metadata fetch failed: ${metadataResponse.status}`);
        }

        const metadataJson = await metadataResponse.json();

        // Normalize attributes to always be an array
        let normalizedAttributes = [];
        if (metadataJson.attributes) {
          if (Array.isArray(metadataJson.attributes)) {
            normalizedAttributes = metadataJson.attributes;
          } else if (typeof metadataJson.attributes === 'object') {
            normalizedAttributes = Object.entries(metadataJson.attributes).map(([key, value]) => ({
              trait_type: key,
              value: value
            }));
          }
        }

        // Extract rarity data from metadata
        const rarityData = extractRarityData({
          ...metadataJson,
          attributes: normalizedAttributes,
        });

        // Set metadata with converted image URL and rarity data
        setMetadata({
          name: metadataJson.name || `Token #${tokenId}`,
          description: metadataJson.description || '',
          image: convertIpfsUrl(metadataJson.image || ''),
          attributes: normalizedAttributes,
          rarity_score: rarityData.rarity_score,
          rarity_rank: rarityData.rarity_rank,
          external_url: rarityData.external_url || metadataJson.external_url,
          animation_url: rarityData.animation_url || metadataJson.animation_url,
        });

        // Get current owner from blockchain
        const currentOwner = (await publicClient.readContract({
          address: collectionAddress as `0x${string}`,
          abi: NFT_COLLECTION_ABI,
          functionName: "ownerOf",
          args: [BigInt(tokenId)],
        } as any)) as string;
        setOwner(currentOwner);

      } catch (error: any) {
        // FALLBACK: Try to load metadata from database
        try {
          const { data: dbMetadata, error: dbError } = await supabase
            .from('nft_metadata')
            .select('name, description, image_url, attributes, owner_address')
            .eq('collection_address', collectionAddress.toLowerCase())
            .eq('token_id', parseInt(tokenId))
            .single();

          if (dbError || !dbMetadata) {
            throw new Error("No metadata found in database");
          }

          const typedDbMetadata = dbMetadata as any;

          // Parse attributes if they're stored as JSON string
          let parsedAttributes = [];
          if (typedDbMetadata.attributes) {
            parsedAttributes = typeof typedDbMetadata.attributes === 'string' 
              ? JSON.parse(typedDbMetadata.attributes) 
              : typedDbMetadata.attributes;
          }

          setMetadata({
            name: typedDbMetadata.name || `Token #${tokenId}`,
            description: typedDbMetadata.description || '',
            image: typedDbMetadata.image_url || '',
            attributes: Array.isArray(parsedAttributes) ? parsedAttributes : [],
          });

          // Try to get owner from blockchain
          try {
            const currentOwner = (await publicClient.readContract({
              address: collectionAddress as `0x${string}`,
              abi: NFT_COLLECTION_ABI,
              functionName: "ownerOf",
              args: [BigInt(tokenId)],
            } as any)) as string;
            setOwner(currentOwner);
          } catch (ownerErr) {
            setOwner(typedDbMetadata.owner_address || '');
          }

        } catch (fallbackError: any) {
          // NFT load failed - show loading spinner will remain
        }
      }
    };

    fetchNFTData();
  }, [collectionAddress, tokenId, publicClient, toast, indexerNFT, isLumioCollection, isCheckingCollection]);


  const handleBuy = async () => {
    if (!collectionAddress || !tokenId) return;
    
    // Handle Open Market listings (external collections)
    if (currentOpenMarketListing && openMarketListId !== undefined) {
      const amount = BigInt(1); // Always 1 for ERC721
      const totalPrice = BigInt(currentOpenMarketListing.pricePerUnit);
      // Pass marketplace_contract for V1/V2 detection
      await openMarketplace.buyItem(openMarketListId, amount, totalPrice, currentOpenMarketListing.marketplaceContract || undefined);
      return;
    }
    
    // Handle Main Marketplace listings (Lumio collections or external collections listed there)
    if (listing) {
      await buyNFT(collectionAddress as `0x${string}`, BigInt(tokenId), listing.price);
    }
  };

  const handleShare = async () => {
    const url = window.location.href;
    try {
      await navigator.share({
        title: metadata?.name || "NFT",
        text: metadata?.description || "Check out this NFT on Lumio",
        url,
      });
    } catch (error) {
      // Fallback to clipboard
      navigator.clipboard.writeText(url);
      toast({
        title: "Link copied!",
        description: "NFT link copied to clipboard",
      });
    }
  };

  const handleListNFT = async () => {
    if (!listingForm.price || parseFloat(listingForm.price) <= 0) {
      toast({
        title: "Error",
        description: "Please enter a valid price",
        variant: "destructive",
      });
      return;
    }

    if (!collectionAddress || !tokenId) {
      toast({
        title: "Error",
        description: "Invalid NFT data",
        variant: "destructive",
      });
      return;
    }

    try {
      const price = parseEther(listingForm.price);
      const tokenIdBigInt = BigInt(tokenId);

      // Step 1: Approve NFT
      setApprovalStep('approving');
      toast({
        title: "Step 1/2: Approve NFT",
        description: "Approving marketplace to transfer your NFT...",
      });

      await writeContractAsync({
        address: collectionAddress as `0x${string}`,
        abi: ERC721_APPROVE_ABI,
        functionName: "approve",
        args: [
          (isLumioCollection ? MARKETPLACE_CONTRACT_ADDRESS : OPEN_MARKET_CONFIG.address) as `0x${string}`, 
          tokenIdBigInt
        ],
        account: address as `0x${string}`,
        chain: gravityChain,
      });

      await new Promise(resolve => setTimeout(resolve, 3000));

      setApprovalStep('approved');
      toast({
        title: "Approval Confirmed",
        description: "Now listing your NFT on the marketplace...",
      });

      // Step 2: List the NFT
      setApprovalStep('listing');
      
      // Log exact values being sent to contract
      const platformFee = isLumioCollection ? 0.025 : 0.10;
      const listingFee = isLumioCollection ? 0 : 5;
      
      DEBUG && console.log('📝 LISTING NFT:', {
        collectionType: isLumioCollection ? 'Lumio Factory' : 'External Collection',
        marketplace: isLumioCollection ? 'Main Marketplace' : 'Open Marketplace',
        priceInput: listingForm.price,
        priceInWei: price.toString(),
        priceInG: parseFloat(listingForm.price),
        platformFeePercentage: `${platformFee * 100}%`,
        listingFeeInG: listingFee,
        thisIsWhatBuyersWillPay: parseFloat(listingForm.price),
        sellerWillReceive: parseFloat(listingForm.price) * (1 - platformFee)
      });
      
      if (listingForm.listing_type === "auction") {
        if (isLumioCollection) {
          // Main Marketplace auction (V2 - no private auction support)
          const duration = BigInt(parseInt(listingForm.auction_duration) * 3600);
          await createAuction(
            collectionAddress,
            tokenIdBigInt,
            price,
            duration,
          );
        } else {
          // Open Marketplace auction
          const durationHours = parseInt(listingForm.auction_duration);
          await openMarketplace.createAuction(
            collectionAddress,
            tokenIdBigInt,
            price,
            durationHours
          );
        }
      } else {
        // Fixed price listing - use appropriate marketplace
        if (isLumioCollection) {
          await listNFT(
            collectionAddress,
            tokenIdBigInt,
            price,
            listingForm.isPrivate,
            listingForm.allowedAddress || "0x0000000000000000000000000000000000000000",
          );
        } else {
          // Open Marketplace: Takes priceInWei directly, no private listing support
          await openMarketplace.listItem(
            collectionAddress,
            tokenIdBigInt,
            price, // Already in wei
            parseInt(listingForm.listing_duration) // Use duration from form
          );
        }
      }

      toast({
        title: "Success!",
        description: `NFT listed for ${listingForm.listing_type === "auction" ? "auction" : "sale"}`,
      });

      setApprovalStep('idle');
      setIsListingOpen(false);
      setListingForm({
        price: "",
        listing_type: "fixed_price",
        auction_duration: "24",
        listing_duration: "30",
        isPrivate: false,
        allowedAddress: "",
      });

      // Reload page to show updated listing status
      window.location.reload();
    } catch (error: any) {
      DEBUG && console.error("Error listing NFT:", error);
      setApprovalStep('idle');
      toast({
        title: "Error",
        description: error?.shortMessage || error?.message || "Failed to list NFT",
        variant: "destructive",
      });
    }
  };

  const isOwner = address?.toLowerCase() === actualOwner?.toLowerCase();
  
  // Collection offers for instant sell
  // Lumio collections use Marketplace V2, external collections use Open Market V2
  const { 
    bestOffer: lumioBestOffer, 
    acceptOffer: lumioAcceptOffer, 
    isLoading: lumioOffersLoading 
  } = useCollectionOffers(
    isLumioCollection ? collectionAddress : undefined
  );
  
  const { 
    bestOffer: openMarketBestOffer, 
    acceptOffer: openMarketAcceptOffer, 
    isLoading: openMarketOffersLoading 
  } = useOpenMarketCollectionOffers(
    !isLumioCollection && !isCheckingCollection ? collectionAddress : undefined
  );
  
  // Use the appropriate best offer based on collection type
  const bestOffer = isLumioCollection ? lumioBestOffer : openMarketBestOffer;
  const offersLoading = isLumioCollection ? lumioOffersLoading : openMarketOffersLoading;
  
  const [isInstantSellOpen, setIsInstantSellOpen] = useState(false);
  const [isInstantSelling, setIsInstantSelling] = useState(false);
  
  // Calculate price from either marketplace
  let price = "0";
  
  // For external collections, prioritize Open Market listing
  if (!isLumioCollection && currentOpenMarketListing && currentOpenMarketListing.pricePerUnit) {
    try {
      price = formatEther(BigInt(currentOpenMarketListing.pricePerUnit));
    } catch (e) {
      price = "0";
    }
  } else if (listing && listing.price && listing.price > 0n) {
    price = formatEther(listing.price);
  } else if (auction) {
    // V2 uses startingPrice instead of minBid
    price = formatEther(auction.startingPrice);
  } else if (currentOpenMarketListing && currentOpenMarketListing.pricePerUnit) {
    // Fallback for Lumio collections listed on Open Market
    try {
      price = formatEther(BigInt(currentOpenMarketListing.pricePerUnit));
    } catch (e) {
      price = "0";
    }
  }

  if (!metadata) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin w-12 h-12 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4" />
          <p className="text-muted-foreground">Loading NFT...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background bg-gradient-hero" style={{ backgroundAttachment: 'fixed' }}>
      {metadata && (
        <Helmet>
          <title>{metadata.name || "NFT"} - Lumio NFT Marketplace</title>
          <meta name="description" content={metadata.description || "View this NFT on Lumio Marketplace"} />
          
          {/* Open Graph */}
          <meta property="og:type" content="article" />
          <meta property="og:url" content={window.location.href} />
          <meta property="og:title" content={metadata.name || "NFT"} />
          <meta property="og:description" content={metadata.description || "View this NFT on Lumio Marketplace"} />
          <meta property="og:image" content={metadata.image || ""} />
          <meta property="og:site_name" content="Lumio Marketplace" />
          
          {/* Twitter */}
          <meta name="twitter:card" content="summary_large_image" />
          <meta name="twitter:url" content={window.location.href} />
          <meta name="twitter:title" content={metadata.name || "NFT"} />
          <meta name="twitter:description" content={metadata.description || "View this NFT on Lumio Marketplace"} />
          <meta name="twitter:image" content={metadata.image || ""} />
        </Helmet>
      )}
      <Navbar />

      {/* Main Content */}
      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left: Image */}
          <div className="space-y-4">
            <Card className="overflow-hidden bg-lumio-surface border-border">
              <CardContent className="p-0">
                <div className="relative aspect-square bg-gradient-to-br from-primary/20 to-primary/5">
                  <img
                    src={metadata.image}
                    alt={metadata.name}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = "none";
                    }}
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right: Details */}
          <div className="space-y-6">
            {/* Title & Actions */}
            <div>
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h1 className="text-4xl font-bold mb-2">{metadata.name}</h1>
                  <p className="text-muted-foreground">{metadata.description}</p>
                </div>
                <div className="flex gap-2">
                  {isConnected && (
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={toggleLike}
                      disabled={isLikeLoading}
                      className={isLiked ? "text-red-500 hover:text-red-600" : ""}
                    >
                      <Heart className={`w-4 h-4 ${isLiked ? "fill-current" : ""}`} />
                    </Button>
                  )}
                  <Button variant="outline" size="icon" onClick={handleShare}>
                    <Share2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              {/* Collection Badge */}
              <div className="flex items-center gap-2 mb-4">
                <Badge variant="secondary">
                  {collectionAddress?.slice(0, 6)}...{collectionAddress?.slice(-4)}
                </Badge>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigate(`/collection/${collectionAddress}`)}
                  className="gap-2"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  View Collection
                </Button>
              </div>
            </div>

            {/* Verification Status - Only for external collections */}
            {!isLumioCollection && !isCheckingCollection && (
              <CollectionVerificationStatus
                collectionAddress={collectionAddress || ''}
                collectionName={metadata?.name}
                collectionSymbol=""
                isOwner={isOwner}
              />
            )}

            <Separator />

            {/* OpenSea-style Stats Bar */}
            <div className="grid grid-cols-4 gap-4 p-4 bg-card rounded-lg border border-border">
              <div className="text-center">
                <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Top Offer</p>
                {topOfferPrice !== null && topOfferPrice > 0 ? (
                  <>
                    <p className="font-semibold text-foreground">
                      {formatGAmount(topOfferPrice)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatGWithUSD(topOfferPrice, gTokenUsdPrice).usd}
                    </p>
                  </>
                ) : (
                  <p className="font-semibold text-foreground">—</p>
                )}
              </div>
              <div className="text-center">
                <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Floor</p>
                {floorPrice !== null && floorPrice > 0 ? (
                  <>
                    <p className="font-semibold text-foreground">
                      {formatGAmount(floorPrice)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatGWithUSD(floorPrice, gTokenUsdPrice).usd}
                    </p>
                  </>
                ) : (
                  <p className="font-semibold text-foreground">—</p>
                )}
              </div>
              <div className="text-center">
                <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Rarity</p>
                <p className="font-semibold text-foreground">
                  {metadata?.rarity_rank ? (
                    <span className="flex flex-col items-center">
                      <span className="text-primary">#{metadata.rarity_rank}</span>
                      {metadata.rarity_score && (
                        <span className="text-xs text-muted-foreground">
                          {metadata.rarity_score.toFixed(2)}
                        </span>
                      )}
                    </span>
                  ) : '—'}
                </p>
              </div>
              <div className="text-center">
                <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Last Sale</p>
                {lastSale ? (
                  <>
                    <p className="font-semibold text-foreground">
                      {lastSale.price.toLocaleString()} {lastSale.currency}
                    </p>
                    {lastSale.currency === 'G' && (
                      <p className="text-xs text-muted-foreground">
                        {formatGWithUSD(lastSale.price, gTokenUsdPrice).usd}
                      </p>
                    )}
                  </>
                ) : (
                  <p className="font-semibold text-foreground">—</p>
                )}
              </div>
            </div>

            {/* Current Price Display (when listed) */}
            {(isListed || isAuction || currentOpenMarketListing) && (
              <div className="p-4 bg-card rounded-lg border border-border">
                <p className="text-sm text-muted-foreground mb-1">{isAuction ? "Minimum Bid" : "Current Price"}</p>
                <p className="text-4xl font-bold bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
                  {formatGAmount(price)}
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  {formatGWithUSD(price, gTokenUsdPrice).usd}
                </p>
              </div>
            )}

            {/* Action Buttons - OpenSea Style */}
            <div className="grid grid-cols-2 gap-3">
              {/* Owner Actions */}
              {isOwner && !isListed && !currentOpenMarketListing && (
                <>
                  {(isLumioCollection || isVerifiedOnChain) ? (
                    <>
                      <Button onClick={() => setIsListingOpen(true)} size="lg" className="w-full bg-primary hover:bg-primary/90">
                        <DollarSign className="w-5 h-5 mr-2" />
                        List for sale
                      </Button>
                      {/* Instant Sell Button - Show when collection offers exist (both Lumio and external) */}
                      {bestOffer ? (
                        <Button 
                          variant="outline" 
                          size="lg" 
                          className="w-full border-lumio-primary/50 text-lumio-primary hover:bg-lumio-primary/10"
                          onClick={() => setIsInstantSellOpen(true)}
                        >
                          <Zap className="w-5 h-5 mr-2" />
                          Instant Sell
                        </Button>
                      ) : (
                        <Button variant="outline" size="lg" className="w-full" disabled>
                          Send
                        </Button>
                      )}
                    </>
                  ) : (
                    <div className="col-span-2 p-4 bg-orange-500/10 border border-orange-500/20 rounded-lg text-center">
                      <p className="text-sm font-medium text-orange-600 dark:text-orange-400">
                        Collection must be verified on-chain before listing
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Request verification below if you haven't already
                      </p>
                    </div>
                  )}
                </>
              )}

              {isOwner && (isListed || currentOpenMarketListing) && (
                <>
                  {currentOpenMarketListing && openMarketListId === undefined ? (
                    <div className="col-span-2 p-4 bg-orange-500/10 border border-orange-500/20 rounded-lg">
                      <p className="text-sm font-medium text-orange-600 dark:text-orange-400 mb-2">
                        ⚠️ Listing data incomplete
                      </p>
                      <p className="text-xs text-muted-foreground mb-3">
                        This NFT is held by the marketplace contract but the listing ID is missing from the database. This may be due to blockchain data corruption or indexer sync issues.
                      </p>
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full"
                        onClick={() => window.open('https://discord.gg/lumio', '_blank')}
                      >
                        Contact Support on Discord
                      </Button>
                    </div>
                  ) : (
                    <>
                      <Button
                        variant="destructive"
                        onClick={async () => {
                          try {
                            if (currentOpenMarketListing && openMarketListId !== undefined) {
                              // Pass marketplace_contract for V1/V2 detection
                              await openMarketplace.cancelListing(openMarketListId, currentOpenMarketListing.marketplaceContract || undefined);
                            } else if (isListed && collectionAddress && tokenId) {
                              await lumioMarketplace.delistNFT(collectionAddress as `0x${string}`, BigInt(tokenId));
                            }
                            toast({
                              title: "Success",
                              description: "NFT delisted successfully",
                            });
                            setTimeout(() => window.location.reload(), 2000);
                          } catch (error: any) {
                            toast({
                              title: "Error",
                              description: error.message || "Failed to delist NFT",
                              variant: "destructive",
                            });
                          }
                        }}
                        disabled={isPending}
                        size="lg"
                        className="w-full"
                      >
                        {isPending ? "Delisting..." : "Delist"}
                      </Button>
                      <Button variant="outline" size="lg" className="w-full" disabled>
                        Send
                      </Button>
                    </>
                  )}
                </>
              )}

              {/* Non-Owner Actions */}
              {!isOwner && isConnected && (isListed || currentOpenMarketListing) && (
                <>
                  <Button onClick={handleBuy} disabled={isPending} size="lg" className="w-full bg-primary hover:bg-primary/90">
                    <ShoppingCart className="w-5 h-5 mr-2" />
                    {isPending ? "Buying..." : `Buy for ${formatGAmount(price)}`}
                  </Button>
                  <Button 
                    variant="outline" 
                    size="lg" 
                    className="w-full"
                    onClick={() => setIsOfferDialogOpen(true)}
                  >
                    <Tag className="w-4 h-4 mr-2" />
                    Make Offer
                  </Button>
                </>
              )}

              {!isOwner && isConnected && !(isListed || currentOpenMarketListing) && (
                <Button
                  variant="outline"
                  size="lg"
                  onClick={() => setIsOfferDialogOpen(true)}
                  className="col-span-2"
                >
                  <Tag className="w-4 h-4 mr-2" />
                  Make Offer
                </Button>
              )}

              {!isConnected && (isListed || currentOpenMarketListing) && (
                <Button disabled size="lg" className="col-span-2">
                  Connect Wallet to Buy
                </Button>
              )}
            </div>

            {/* Owner-Only Royalty Split Button */}
            {isOwner && (
              <Button
                variant="outline"
                onClick={() => setIsRoyaltySplitOpen(true)}
                className="w-full"
                size="sm"
              >
                <Users className="w-4 h-4 mr-2" />
                Configure Royalty Split
              </Button>
            )}

            {/* Owner Info */}
            <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
              <span className="text-sm text-muted-foreground">Owned by</span>
              <span className="font-mono text-sm">
                {actualOwner?.slice(0, 6)}...{actualOwner?.slice(-4)}
              </span>
            </div>

            <Separator />

            {/* Tabs - OpenSea Style */}
            <Tabs defaultValue="details" className="w-full">
              <TabsList className="w-full justify-start border-b border-border bg-transparent p-0 h-auto">
                <TabsTrigger 
                  value="details" 
                  className="data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-4 py-3 data-[state=active]:shadow-none bg-transparent"
                >
                  Details
                </TabsTrigger>
                <TabsTrigger 
                  value="offers" 
                  className="data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-4 py-3 data-[state=active]:shadow-none bg-transparent"
                >
                  Orders
                </TabsTrigger>
                <TabsTrigger 
                  value="activity" 
                  className="data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-4 py-3 data-[state=active]:shadow-none bg-transparent"
                >
                  Activity
                </TabsTrigger>
              </TabsList>

              <TabsContent value="details" className="space-y-4 mt-4">
                {/* Traits Section */}
                {metadata.attributes && metadata.attributes.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-semibold">Traits</span>
                      <span className="text-sm text-muted-foreground">{metadata.attributes.length}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      {metadata.attributes.map((attr: any, idx: number) => (
                        <Card key={idx} className="bg-muted/30 border-border hover:bg-muted/50 transition-colors">
                          <CardContent className="p-3">
                            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">{attr.trait_type}</p>
                            <p className="font-semibold">{attr.value}</p>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                )}

                {/* Token Details */}
                <div className="space-y-3">
                  <span className="text-lg font-semibold">Token Details</span>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between py-2 border-b border-border">
                      <span className="text-muted-foreground">Contract Address</span>
                      <span className="font-mono">{collectionAddress?.slice(0, 6)}...{collectionAddress?.slice(-4)}</span>
                    </div>
                    <div className="flex justify-between py-2 border-b border-border">
                      <span className="text-muted-foreground">Token ID</span>
                      <span className="font-mono">{tokenId}</span>
                    </div>
                    <div className="flex justify-between py-2 border-b border-border">
                      <span className="text-muted-foreground">Token Standard</span>
                      <span>ERC-721</span>
                    </div>
                    <div className="flex justify-between py-2 border-b border-border">
                      <span className="text-muted-foreground">Chain</span>
                      <span>Gravity</span>
                    </div>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="offers" className="mt-4">
                {isLumioCollection ? (
                  <NFTOffersDisplay
                    collectionAddress={collectionAddress || ''}
                    tokenId={tokenId || ''}
                    isOwner={isOwner}
                  />
                ) : (
                  <div className="space-y-6">
                    {/* Main Marketplace Offers (collection/tokenId based) */}
                    <div>
                      <h3 className="text-sm font-medium mb-3">Main Marketplace Offers</h3>
                      <NFTOffersDisplay
                        collectionAddress={collectionAddress || ''}
                        tokenId={tokenId || ''}
                        isOwner={isOwner}
                      />
                    </div>
                    
                    {/* Open Marketplace Offers (listId based) - only if listed */}
                    {openMarketListId !== undefined && (
                      <div>
                        <h3 className="text-sm font-medium mb-3">Open Marketplace Offers</h3>
                        <OpenMarketNFTOffersDisplay
                          listId={openMarketListId}
                          isOwner={isOwner}
                        />
                      </div>
                    )}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="activity" className="mt-4">
                <div className="text-center py-8 text-muted-foreground">
                  <p>Activity history coming soon</p>
                </div>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>

      {/* List NFT Dialog */}
      <Dialog open={isListingOpen} onOpenChange={setIsListingOpen}>
        <DialogContent onClick={(e) => e.stopPropagation()}>
          <DialogHeader>
            <DialogTitle>List NFT for Sale</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Listing Type</label>
              <Select
                value={listingForm.listing_type}
                onValueChange={(value) => setListingForm({ ...listingForm, listing_type: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="fixed_price">Fixed Price</SelectItem>
                  <SelectItem value="auction">Auction</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">
                {listingForm.listing_type === "auction" ? "Starting Price (G)" : "Price (G)"}
              </label>
              <Input
                type="number"
                value={listingForm.price}
                onChange={(e) => setListingForm({ ...listingForm, price: e.target.value })}
                placeholder="0.001"
                step="0.001"
                min="0"
                onClick={(e) => e.stopPropagation()}
              />
            </div>

            {/* Listing Duration for Open Marketplace fixed price listings */}
            {!isLumioCollection && listingForm.listing_type === "fixed_price" && (
              <div>
                <label className="text-sm font-medium mb-2 block">Listing Duration</label>
                <Select
                  value={listingForm.listing_duration}
                  onValueChange={(value) => setListingForm({ ...listingForm, listing_duration: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="7">7 days</SelectItem>
                    <SelectItem value="14">14 days</SelectItem>
                    <SelectItem value="30">30 days</SelectItem>
                    <SelectItem value="60">60 days</SelectItem>
                    <SelectItem value="90">90 days</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground mt-1">
                  Your listing will expire after this period
                </p>
              </div>
            )}

            {listingForm.listing_type === "auction" && (
              <div>
                <label className="text-sm font-medium mb-2 block">Auction Duration (hours)</label>
                <Select
                  value={listingForm.auction_duration}
                  onValueChange={(value) => setListingForm({ ...listingForm, auction_duration: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">1 hour</SelectItem>
                    <SelectItem value="6">6 hours</SelectItem>
                    <SelectItem value="24">24 hours</SelectItem>
                    <SelectItem value="72">3 days</SelectItem>
                    <SelectItem value="168">7 days</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="flex items-center space-x-2">
              <Switch
                id="private-sale"
                checked={listingForm.isPrivate}
                onCheckedChange={(checked) => setListingForm({ ...listingForm, isPrivate: checked })}
              />
              <Label htmlFor="private-sale">Private Sale</Label>
            </div>

            {listingForm.isPrivate && (
              <div>
                <label className="text-sm font-medium mb-2 block">Allowed Address</label>
                <Input
                  type="text"
                  value={listingForm.allowedAddress}
                  onChange={(e) => setListingForm({ ...listingForm, allowedAddress: e.target.value })}
                  placeholder="0x..."
                  onClick={(e) => e.stopPropagation()}
                />
              </div>
            )}

            <Button onClick={handleListNFT} disabled={approvalStep !== 'idle'} className="w-full">
              {approvalStep === 'approving' && "Approving..."}
              {approvalStep === 'approved' && "Approved ✓"}
              {approvalStep === 'listing' && "Listing..."}
              {approvalStep === 'idle' && `List for ${listingForm.listing_type === "auction" ? "Auction" : "Sale"}`}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Make Offer Dialog */}
      <MakeOfferDialog
        open={isOfferDialogOpen}
        onOpenChange={setIsOfferDialogOpen}
        collectionAddress={collectionAddress || ''}
        tokenId={tokenId || ''}
        isLumioCollection={isLumioCollection}
        openMarketListId={openMarketListId}
      />

      {/* Royalty Split Dialog */}
      <Dialog open={isRoyaltySplitOpen} onOpenChange={setIsRoyaltySplitOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Configure Royalty Split</DialogTitle>
          </DialogHeader>
          <RoyaltySplitConfig
            collectionAddress={collectionAddress || ''}
            tokenId={tokenId ? BigInt(tokenId) : BigInt(0)}
          />
        </DialogContent>
      </Dialog>

      {/* Instant Sell Dialog */}
      <Dialog open={isInstantSellOpen} onOpenChange={setIsInstantSellOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Zap className="w-5 h-5 text-lumio-primary" />
              Instant Sell
            </DialogTitle>
            <DialogDescription>
              Sell your NFT instantly at the best collection offer price
            </DialogDescription>
          </DialogHeader>

          {bestOffer && (
            <div className="space-y-4 py-4">
              {/* Price Display - Handle both Lumio and Open Market offer formats */}
              <div className="p-4 bg-lumio-primary/10 rounded-lg border border-lumio-primary/20">
                <div className="text-sm text-muted-foreground mb-1">You will receive</div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-lumio-primary">
                    {Number(formatEther(
                      isLumioCollection 
                        ? (bestOffer as any).pricePerItem 
                        : (bestOffer as any).offerPrice
                    )).toFixed(4)}
                  </span>
                  <span className="text-lg">G</span>
                </div>
                {gTokenUsdPrice && (
                  <div className="text-sm text-muted-foreground mt-1">
                    ≈ ${(Number(formatEther(
                      isLumioCollection 
                        ? (bestOffer as any).pricePerItem 
                        : (bestOffer as any).offerPrice
                    )) * gTokenUsdPrice).toFixed(2)} USD
                  </div>
                )}
              </div>

              {/* NFT Preview */}
              <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
                {metadata?.image && (
                  <img 
                    src={metadata.image} 
                    alt={metadata.name || 'NFT'} 
                    className="w-12 h-12 rounded-lg object-cover"
                  />
                )}
                <div>
                  <p className="font-medium">{metadata?.name || `#${tokenId}`}</p>
                  <p className="text-xs text-muted-foreground">Token ID: {tokenId}</p>
                </div>
              </div>

              {/* Warning */}
              <div className="flex items-start gap-2 p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-lg text-sm">
                <AlertCircle className="w-4 h-4 text-yellow-500 mt-0.5 flex-shrink-0" />
                <div className="text-muted-foreground">
                  This action is irreversible. Your NFT will be sold immediately to the offer maker.
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setIsInstantSellOpen(false)}
              disabled={isInstantSelling}
            >
              Cancel
            </Button>
            <Button 
              onClick={async () => {
                if (!bestOffer || !tokenId) return;
                setIsInstantSelling(true);
                try {
                  // Determine which marketplace to use based on collection type
                  const offerPrice = isLumioCollection 
                    ? (bestOffer as any).pricePerItem 
                    : (bestOffer as any).offerPrice;
                  
                  // Step 1: Approve the NFT for the appropriate marketplace
                  const marketplaceAddress = isLumioCollection 
                    ? MARKETPLACE_CONTRACT_ADDRESS 
                    : OPEN_MARKET_CONFIG.address;
                    
                  toast({
                    title: "Step 1/2: Approving NFT",
                    description: "Please approve the marketplace to transfer your NFT...",
                  });
                  
                  await writeContractAsync({
                    address: collectionAddress as `0x${string}`,
                    abi: ERC721_APPROVE_ABI,
                    functionName: "approve",
                    args: [marketplaceAddress as `0x${string}`, BigInt(tokenId)],
                    account: address as `0x${string}`,
                    chain: gravityChain,
                  });
                  
                  // Wait for approval to be confirmed
                  await new Promise(resolve => setTimeout(resolve, 3000));
                  
                  toast({
                    title: "Step 2/2: Accepting Offer",
                    description: "Now selling your NFT...",
                  });
                  
                  // Step 2: Accept the offer
                  if (isLumioCollection) {
                    // Lumio collection - use Marketplace V2
                    await lumioAcceptOffer(BigInt(tokenId), BigInt((bestOffer as any).index));
                  } else {
                    // External collection - use Open Market V2
                    await openMarketAcceptOffer(BigInt(tokenId), (bestOffer as any).offerId);
                  }
                  
                  toast({
                    title: "🎉 NFT Sold!",
                    description: `Successfully sold for ${Number(formatEther(offerPrice)).toFixed(4)} G`,
                  });
                  setIsInstantSellOpen(false);
                  // Refresh page after sale
                  setTimeout(() => window.location.reload(), 2000);
                } catch (error: any) {
                  toast({
                    title: "Sale Failed",
                    description: error.shortMessage || error.message || "Failed to sell NFT",
                    variant: "destructive",
                  });
                } finally {
                  setIsInstantSelling(false);
                }
              }}
              disabled={!bestOffer || isInstantSelling}
              className="bg-lumio-primary hover:bg-lumio-primary/90"
            >
              {isInstantSelling ? (
                <>Selling...</>
              ) : (
                <>
                  <Zap className="w-4 h-4 mr-2" />
                  Confirm Sale
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
