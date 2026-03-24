import { useWalletNFTsPaginated } from "@/hooks/useWalletNFTsPaginated";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ExternalLink, Image as ImageIcon, ChevronLeft, ChevronRight, Loader2, Eye } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAccount } from "wagmi";
import { monadChain } from "@/config/chains";
import { getExplorerUrl } from "@/config/chains";

interface WalletNFTsSectionProps {
  address: `0x${string}` | undefined;
  isConnected: boolean;
}

const ITEMS_PER_PAGE = 12;

export function WalletNFTsSection({ address, isConnected }: WalletNFTsSectionProps) {
  const navigate = useNavigate();
  const { chain } = useAccount();
  const { nfts, loading, error, totalDiscovered, currentPage, hasMore, loadNextPage } = 
    useWalletNFTsPaginated(address);

  const isMonad = chain?.id === monadChain.id;
  const chainName = isMonad ? 'Monad' : 'Gravity Chain';
  const explorerBaseUrl = isMonad ? 'https://monadscan.com' : 'https://explorer.gravity.xyz';

  const totalPages = Math.ceil(totalDiscovered / ITEMS_PER_PAGE);

  const goToNextPage = () => {
    loadNextPage();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goToPreviousPage = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!isConnected) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Connect your wallet to see your NFTs</p>
      </div>
    );
  }

  if (loading && nfts.length === 0) {
    return (
      <div>
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm text-muted-foreground flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            Discovering NFTs on {chainName}... This may take a moment
          </p>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
          {[...Array(12)].map((_, i) => (
            <Card key={i}>
              <CardContent className="p-4">
                <Skeleton className="w-full aspect-square rounded-lg mb-3" />
                <Skeleton className="h-4 w-3/4 mb-2" />
                <Skeleton className="h-3 w-1/2" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <p className="text-red-500">Error loading NFTs: {error}</p>
      </div>
    );
  }

  if (!loading && nfts.length === 0 && totalDiscovered === 0) {
    return (
      <div className="text-center py-12">
        <ImageIcon className="w-16 h-16 mx-auto mb-4 text-muted-foreground/50" />
        <p className="text-muted-foreground">No NFTs found in this wallet on {chainName}</p>
      </div>
    );
  }

  return (
    <div>
      {/* Header with pagination info */}
      <div className="mb-4 flex items-center justify-between flex-wrap gap-2">
        <p className="text-sm text-muted-foreground">
          {totalDiscovered > 0 ? (
            <>
              Found <strong>{totalDiscovered}</strong> NFT{totalDiscovered !== 1 ? "s" : ""} on {chainName}
              {totalPages > 1 && (
                <span className="ml-2">
                  • Showing page {currentPage} of {totalPages}
                </span>
              )}
            </>
          ) : (
            <span className="flex items-center gap-2">
              <Loader2 className="w-3 h-3 animate-spin" />
              Discovering NFTs...
            </span>
          )}
        </p>
        {address && (
          <Badge variant="outline" className="font-mono text-xs">
            {address.slice(0, 6)}...{address.slice(-4)}
          </Badge>
        )}
      </div>

      {/* NFT Grid */}
      {loading && nfts.length === 0 ? (
        <div className="grid grid-cols-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
          {[...Array(12)].map((_, i) => (
            <Card key={i}>
              <CardContent className="p-4">
                <Skeleton className="w-full aspect-square rounded-lg mb-3" />
                <Skeleton className="h-4 w-3/4 mb-2" />
                <Skeleton className="h-3 w-1/2" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
          {nfts.map((nft, index) => (
          <Card 
            key={`${nft.contractAddress}-${nft.tokenId}-${index}`} 
            className="group hover:border-lumio-primary/50 transition-all cursor-pointer"
            onClick={() => navigate(`/nft/${nft.contractAddress}/${nft.tokenId}`)}
          >
            <CardContent className="p-4">
              {/* NFT Image */}
              <div className="relative aspect-square rounded-lg overflow-hidden mb-3 bg-muted">
                {nft.image ? (
                  <img
                    src={nft.image}
                    alt={nft.name || `Token #${nft.tokenId}`}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Crect fill='%23333' width='200' height='200'/%3E%3Ctext fill='%23666' font-size='14' x='50%25' y='50%25' text-anchor='middle' dominant-baseline='middle'%3ENo Image%3C/text%3E%3C/svg%3E";
                    }}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <ImageIcon className="w-12 h-12 text-muted-foreground/30" />
                  </div>
                )}
                
                {/* Hover overlay */}
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors duration-300 flex items-center justify-center">
                  <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col items-center gap-2">
                    <Eye className="w-8 h-8 text-white" />
                    <span className="text-white text-sm font-medium">View Details</span>
                  </div>
                </div>
              </div>

              {/* NFT Info */}
              <div className="space-y-2">
                <h3 className="font-semibold truncate">
                  {nft.name || `Token #${nft.tokenId}`}
                </h3>
                
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="text-xs font-mono">
                    #{nft.tokenId}
                  </Badge>
                  {nft.standard === "ERC1155" && nft.balance && (
                    <Badge variant="outline" className="text-xs">
                      x{nft.balance}
                    </Badge>
                  )}
                </div>

                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <span className="font-mono truncate">
                    {nft.contractAddress.slice(0, 6)}...{nft.contractAddress.slice(-4)}
                  </span>
                  <a
                    href={`${explorerBaseUrl}/address/${nft.contractAddress}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-lumio-primary"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                {nft.collectionName && (
                  <p className="text-xs text-muted-foreground truncate">
                    {nft.collectionName}
                  </p>
                )}

                <Badge variant="outline" className="text-xs">
                  {nft.standard}
                </Badge>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      )}

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={goToPreviousPage}
            disabled={currentPage === 1}
            className="gap-1"
          >
            <ChevronLeft className="w-4 h-4" />
            Previous
          </Button>

          <div className="flex items-center gap-2 px-4">
            <span className="text-sm text-muted-foreground">
              Page {currentPage} of {totalPages}
            </span>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={goToNextPage}
            disabled={!hasMore || loading}
            className="gap-1"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Loading...
              </>
            ) : (
              <>
                Next
                <ChevronRight className="w-4 h-4" />
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}
