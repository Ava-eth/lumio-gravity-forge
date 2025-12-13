import { useEffect, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Navbar } from "@/components/layout/navbar";
import { LiveCollections } from "@/components/sections/live-collections";
import { PublicCollectionMintInterface } from "@/components/nft/PublicCollectionMintInterface";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Globe, CheckCircle, Clock, Infinity } from "lucide-react";
import { usePublicLiveContracts } from "@/hooks/usePublicLiveContracts";
import { ShimmerGrid } from "@/components/ui/shimmer-card";
import { UpcomingProjects } from "@/components/sections/upcoming-projects-enhanced";
import { format, formatDistanceToNow, isPast, isFuture } from "date-fns";

// Helper to determine mint status
function getMintStatus(contract: { mint_start_date?: string | null; mint_end_date?: string | null; total_minted: number; max_supply: number }) {
  const now = new Date();
  const startDate = contract.mint_start_date ? new Date(contract.mint_start_date) : null;
  const endDate = contract.mint_end_date ? new Date(contract.mint_end_date) : null;
  
  // Sold out
  if (contract.total_minted >= contract.max_supply) {
    return { status: 'sold-out', label: 'Sold Out', color: 'bg-gray-500' };
  }
  
  // Ended
  if (endDate && isPast(endDate)) {
    return { status: 'ended', label: 'Ended', color: 'bg-gray-500' };
  }
  
  // Not started yet
  if (startDate && isFuture(startDate)) {
    return { status: 'upcoming', label: `STARTS: ${format(startDate, 'MMM d')}`, color: 'bg-yellow-500' };
  }
  
  // Live (started and not ended)
  return { status: 'live', label: 'Live', color: 'bg-green-500' };
}

// Format end date display
function getEndDateDisplay(endDate: string | null | undefined) {
  if (!endDate) return '∞'; // No end date = infinite
  const date = new Date(endDate);
  if (isPast(date)) return 'Ended';
  return format(date, 'MMM d');
}
const Live = () => {
  const { contractAddress } = useParams();
  const navigate = useNavigate();
  const { publicContracts, loading } = usePublicLiveContracts();
  const handleBack = () => {
    navigate("/live");
  };
  if (contractAddress) {
    // Find the contract details from publicContracts
    const selectedContract = publicContracts.find(
      (c) => c.contract_address.toLowerCase() === contractAddress.toLowerCase(),
    );
    return (
      <div
        className="min-h-screen flex flex-col
                 bg-[url('')] 
                 bg-cover bg-center bg-fixed bg-no-repeat"
      >
        <Navbar />
        <div className="container mx-auto px-4 py-12 flex-1">
          <Button variant="ghost" onClick={handleBack} className="mb-6">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Live Collections
          </Button>

          {/* Collection Info Header */}
          {selectedContract && (
            <Card className="mb-6 border-primary/20 bg-gradient-to-br from-primary/5 to-background rounded-xl">
              <CardContent className="p-4 sm:p-6 md:p-8">
                <div className="flex flex-col gap-4 sm:gap-6">
                  <div className="flex-1 space-y-3 sm:space-y-4">
                    <div className="flex items-start sm:items-center gap-2 sm:gap-3 flex-wrap">
                      <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold break-words">
                        {selectedContract.contract_name}
                      </h1>
                      {selectedContract.is_verified && (
                        <img
                          src="https://imgur.com/2OGgRaf.png"
                          alt="Verified Collection"
                          className="h-5 w-5 shrink-0"
                        />
                      )}
                      <Badge className="bg-green-500 text-white text-xs sm:text-sm whitespace-nowrap">
                        <Globe className="w-3 h-3 mr-1" />
                        Public
                      </Badge>
                    </div>

                    <div className="flex items-center gap-2">
                      {selectedContract.creator_avatar && (
                        <img
                          src={selectedContract.creator_avatar}
                          alt={selectedContract.creator_name}
                          className="w-6 h-6 sm:w-8 sm:h-8 rounded-full border-2 border-primary flex-shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">Created by</p>
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-medium truncate">
                            {selectedContract.creator_name || selectedContract.creator_wallet.slice(0, 6) + "..."}
                          </p>
                          {selectedContract.is_verified_creator && (
                            <img
                              src="https://imgur.com/XnJjBmi.png"
                              alt="Verified Creator"
                              className="h-4 w-4 shrink-0"
                            />
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 md:gap-6 pt-2 sm:pt-4">
                      <div className="space-y-1 bg-background/50 p-3 rounded-lg">
                        <p className="text-xs text-muted-foreground uppercase tracking-wide">Mint Price</p>
                        <p className="text-xl sm:text-2xl md:text-3xl font-bold text-primary break-words">
                          {selectedContract.mint_price} G
                        </p>
                      </div>

                      <div className="space-y-1 bg-background/50 p-3 rounded-lg">
                        <p className="text-xs text-muted-foreground uppercase tracking-wide">Symbol</p>
                        <Badge
                          variant="outline"
                          className="text-base sm:text-lg md:text-xl font-mono px-2 sm:px-3 py-1 break-all"
                        >
                          {selectedContract.contract_symbol}
                        </Badge>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          <div className="max-w-2xl mx-auto">
            <PublicCollectionMintInterface
              collectionAddress={contractAddress}
              collectionName={selectedContract?.contract_name || "Collection"}
              collectionSymbol={selectedContract?.contract_symbol || "NFT"}
              description="Mint NFTs directly from this public collection. Metadata is managed by the creator."
            />
          </div>
        </div>
        <Footer />
      </div>
    );
  }
  return (
    <div
      className="min-h-screen flex flex-col
               bg-[url('')] 
               bg-cover bg-center bg-fixed bg-no-repeat"
    >
      <Navbar />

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

          {loading ? (
            <ShimmerGrid count={6} variant="collection" columns={3} />
          ) : publicContracts.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Globe className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="text-lg font-semibold mb-2">No Public Contracts</h3>
                <p className="text-muted-foreground">No contracts are currently available for public minting</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {publicContracts.map((contract) => {
                const mintStatus = getMintStatus(contract);
                const mintedPercent = contract.max_supply > 0 
                  ? Math.round((contract.total_minted / contract.max_supply) * 100)
                  : 0;
                const isDisabled = mintStatus.status === 'ended' || mintStatus.status === 'sold-out';

                return (
                  <Card 
                    key={contract.contract_id} 
                    className={`group overflow-hidden transition-all border-border/40 bg-card/80 backdrop-blur-sm hover:border-primary/50 ${
                      isDisabled ? 'opacity-60' : 'hover:shadow-xl hover:shadow-primary/10'
                    }`}
                  >
                    {/* Image Section */}
                    <div 
                      className="relative aspect-[4/3] bg-gradient-to-br from-primary/20 to-primary/5 overflow-hidden cursor-pointer"
                      onClick={() => !isDisabled && navigate(`/live/${contract.contract_address}`)}
                    >
                      {contract.display_image || contract.first_nft_image ? (
                        <img
                          src={contract.display_image || contract.first_nft_image || ""}
                          alt={contract.contract_name}
                          className={`w-full h-full object-cover transition-transform duration-300 ${
                            !isDisabled ? 'group-hover:scale-105' : ''
                          }`}
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                          }}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center p-4 bg-gradient-to-br from-primary/30 to-purple-600/30">
                          <div className="text-center">
                            <h3 className="text-2xl font-bold mb-2 text-white drop-shadow-lg">{contract.contract_name}</h3>
                            <Badge variant="secondary" className="text-sm bg-black/30 backdrop-blur-sm">
                              {contract.contract_symbol}
                            </Badge>
                          </div>
                        </div>
                      )}
                      
                      {/* Featured Badge (Magic Eden style) */}
                      {contract.is_featured && (
                        <div className="absolute top-3 left-3">
                          <Badge className="bg-gradient-to-r from-pink-500 to-purple-500 text-white text-xs font-semibold px-3 py-1 rounded-full shadow-lg">
                            <span className="mr-1.5 font-bold">M</span>
                            Featured
                          </Badge>
                        </div>
                      )}
                      
                      {/* Chain Icon (top right) */}
                      <div className="absolute top-3 right-3">
                        <div className="w-8 h-8 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center">
                          <img 
                            src="https://imgur.com/S2ENPKQ.png" 
                            alt="Gravity" 
                            className="w-5 h-5 rounded-full"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Content Section */}
                    <CardContent className="p-4 bg-card/95">
                      {/* Collection Name */}
                      <div className="flex items-center gap-2 mb-4">
                        <h3 className="font-bold text-lg truncate">{contract.contract_name}</h3>
                        {contract.is_verified && (
                          <img
                            src="https://imgur.com/2OGgRaf.png"
                            alt="Verified"
                            className="h-5 w-5 shrink-0"
                          />
                        )}
                      </div>

                      {/* Stats Row (Magic Eden style) */}
                      <div className="grid grid-cols-3 gap-4 mb-4">
                        <div className="text-center">
                          <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Price</div>
                          <div className="font-bold text-sm">
                            {contract.mint_price > 0 ? (
                              <span className="text-primary">{contract.mint_price} G</span>
                            ) : (
                              <span className="text-green-400">FREE</span>
                            )}
                          </div>
                        </div>
                        <div className="text-center">
                          <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Items</div>
                          <div className="font-bold text-sm">
                            {contract.max_supply >= 1000000 ? 'TBA' : contract.max_supply.toLocaleString()}
                          </div>
                        </div>
                        <div className="text-center">
                          <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Minted</div>
                          <div className="font-bold text-sm">{mintedPercent}%</div>
                        </div>
                      </div>

                      {/* Status Row (Magic Eden style) */}
                      <div className="flex items-center justify-between pt-3 border-t border-border/30">
                        {/* Live/Status indicator */}
                        <div className="flex items-center gap-2">
                          {mintStatus.status === 'live' && (
                            <>
                              <span className="relative flex h-2.5 w-2.5">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-500"></span>
                              </span>
                              <span className="text-green-500 font-semibold text-sm">Live</span>
                            </>
                          )}
                          {mintStatus.status === 'upcoming' && (
                            <span className="text-muted-foreground text-sm">{mintStatus.label}</span>
                          )}
                          {mintStatus.status === 'sold-out' && (
                            <span className="text-gray-400 font-semibold text-sm">Sold Out</span>
                          )}
                          {mintStatus.status === 'ended' && (
                            <span className="text-gray-400 font-semibold text-sm">Ended</span>
                          )}
                        </div>
                        
                        {/* End date */}
                        <div className="text-sm text-muted-foreground flex items-center gap-1.5">
                          {mintStatus.status === 'live' && (
                            <>
                              <span className="text-xs">ENDS:</span>
                              <span className="font-medium">
                                {contract.mint_end_date ? getEndDateDisplay(contract.mint_end_date) : (
                                  <Infinity className="w-4 h-4 inline" />
                                )}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <Footer />
    </div>
  );
};
export default Live;
