import { useWalletNFTsFromIndexer } from "@/hooks/useWalletNFTsFromIndexer";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ExternalLink, Image as ImageIcon, ChevronLeft, ChevronRight, Loader2, Eye, RefreshCw } from "lucide-react";
import { useNavigate } from "react-router-dom";
import React from "react";

interface WalletNFTsSectionProps {
  address: `0x${string}` | undefined;
  isConnected: boolean;
}

const ITEMS_PER_PAGE = 12; // Show 12 NFTs per page (3x4 grid)

export function WalletNFTsSection({ address, isConnected }: WalletNFTsSectionProps) {
  const navigate = useNavigate();
  const { 
    nfts, 
    loading, 
    error, 
    totalDiscovered, 
    currentPage, 
    totalPages,
    hasMore, 
    loadNextPage,
    loadPreviousPage,
    goToPage,
    refreshData
  } = useWalletNFTsFromIndexer(address);

  // Log when address changes for debugging
  React.useEffect(() => {
    if (address) {
      console.log('📍 WalletNFTsSection mounted with address:', address);
    }
  }, [address]);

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
            Loading NFTs from indexer...
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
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
        <div className="mb-4">
          <svg className="w-16 h-16 mx-auto text-red-500/50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <p className="text-red-500 font-medium mb-2">Error loading NFTs</p>
        <p className="text-muted-foreground text-sm mb-4">{error}</p>
        <Button
          variant="outline"
          size="sm"
          onClick={refreshData}
          disabled={loading}
        >
          <RefreshCw className="w-4 h-4 mr-2" />
          Try Again
        </Button>
      </div>
    );
  }

  if (!loading && nfts.length === 0 && totalDiscovered === 0) {
    return (
      <div className="text-center py-12">
        <ImageIcon className="w-16 h-16 mx-auto mb-4 text-muted-foreground/50" />
        <p className="text-muted-foreground">No NFTs found in this wallet on Gravity Chain</p>
      </div>
    );
  }

  return (
    <div>
      {/* Header with pagination info and refresh button */}
      <div className="mb-4 flex items-center justify-between flex-wrap gap-2">
        <p className="text-sm text-muted-foreground">
          {totalDiscovered > 0 ? (
            <>
              Found <strong>{totalDiscovered}</strong> NFT{totalDiscovered !== 1 ? "s" : ""} total
              {totalPages > 1 && (
                <span className="ml-2">
                  • Page {currentPage} of {totalPages}
                </span>
              )}
            </>
          ) : (
            <span className="flex items-center gap-2">
              <Loader2 className="w-3 h-3 animate-spin" />
              Loading NFTs...
            </span>
          )}
        </p>
        <div className="flex items-center gap-2">
          {address && (
            <Badge variant="outline" className="font-mono text-xs">
              {address.slice(0, 6)}...{address.slice(-4)}
            </Badge>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={refreshData}
            disabled={loading}
            className="h-8"
          >
            <RefreshCw className={`w-3 h-3 mr-1 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* NFT Grid */}
      {loading && nfts.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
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
                
                {/* Hover overlay with "View" indicator */}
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
                    href={`https://explorer.gravity.xyz/address/${nft.contractAddress}`}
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
            onClick={loadPreviousPage}
            disabled={currentPage === 1 || loading}
            className="gap-1"
          >
            <ChevronLeft className="w-4 h-4" />
            Previous
          </Button>

          {/* Page Number Buttons */}
          <div className="flex items-center gap-1">
            {/* Show first page */}
            {currentPage > 3 && (
              <>
                <Button
                  variant={currentPage === 1 ? "default" : "outline"}
                  size="sm"
                  onClick={() => goToPage(1)}
                  disabled={loading}
                  className="w-9 h-9 p-0"
                >
                  1
                </Button>
                {currentPage > 4 && (
                  <span className="text-muted-foreground px-1">...</span>
                )}
              </>
            )}

            {/* Show pages around current page */}
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter(page => {
                const distance = Math.abs(page - currentPage);
                return distance <= 2 || page === 1 || page === totalPages;
              })
              .filter(page => page !== 1 && page !== totalPages)
              .map(page => (
                <Button
                  key={page}
                  variant={currentPage === page ? "default" : "outline"}
                  size="sm"
                  onClick={() => goToPage(page)}
                  disabled={loading}
                  className="w-9 h-9 p-0"
                >
                  {page}
                </Button>
              ))}

            {/* Show last page */}
            {currentPage < totalPages - 2 && totalPages > 1 && (
              <>
                {currentPage < totalPages - 3 && (
                  <span className="text-muted-foreground px-1">...</span>
                )}
                <Button
                  variant={currentPage === totalPages ? "default" : "outline"}
                  size="sm"
                  onClick={() => goToPage(totalPages)}
                  disabled={loading}
                  className="w-9 h-9 p-0"
                >
                  {totalPages}
                </Button>
              </>
            )}
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={loadNextPage}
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
