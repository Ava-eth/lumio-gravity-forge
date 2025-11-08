import { usePublicContractsNFTs } from "@/hooks/usePublicContractsNFTs";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ExternalLink, Image as ImageIcon, Loader2, DollarSign, Gavel, Sparkles, Database } from "lucide-react";
import { ListNFTDialog } from "./ListNFTDialog";
import { CreateAuctionDialog } from "./CreateAuctionDialog";

interface WalletNFTsSectionProps {
  address: `0x${string}` | undefined;
  isConnected: boolean;
}

export function WalletNFTsSection({ address, isConnected }: WalletNFTsSectionProps) {
  const { nfts, loading, error, progress } = usePublicContractsNFTs(address);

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
            Discovering NFTs... This may take a moment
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
        <p className="text-red-500">Error loading NFTs: {error}</p>
      </div>
    );
  }

  if (!loading && nfts.length === 0) {
    return (
      <div className="text-center py-12">
        <Database className="w-16 h-16 mx-auto mb-4 text-muted-foreground/50" />
        <p className="text-muted-foreground mb-2">No NFTs found in indexed collections</p>
        <p className="text-xs text-muted-foreground mt-2">
          Try scanning your wallet above to discover and index your NFT collections
        </p>
      </div>
    );
  }

  return (
    <div>
      {/* Header with discovery info */}
      <div className="mb-4 flex items-center justify-between flex-wrap gap-2">
        <p className="text-sm text-muted-foreground">
          {nfts.length > 0 ? (
            <>
              <Database className="w-4 h-4 inline mr-1" />
              Found <strong>{nfts.length}</strong> NFT{nfts.length !== 1 ? "s" : ""} from indexed collections
              {loading && <span className="ml-2">(loading more...)</span>}
              {progress.total > 0 && (
                <span className="text-xs ml-2">
                  ({progress.current}/{progress.total} collections checked)
                </span>
              )}
            </>
          ) : (
            <span className="flex items-center gap-2">
              <Loader2 className="w-3 h-3 animate-spin" />
              Checking indexed collections...
              {progress.total > 0 && (
                <span className="text-xs">
                  ({progress.current}/{progress.total} collections)
                </span>
              )}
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
          <Card key={`${nft.contractAddress}-${nft.tokenId}-${index}`} className="group hover:border-lumio-primary/50 transition-all">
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

                {/* Marketplace Actions */}
                <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t">
                  <ListNFTDialog
                    nftAddress={nft.contractAddress}
                    tokenId={nft.tokenId}
                    isERC1155={nft.standard === "ERC1155"}
                    userBalance={nft.balance ? BigInt(nft.balance) : 1n}
                  >
                    <Button variant="outline" size="sm" className="w-full gap-1">
                      <DollarSign className="w-3 h-3" />
                      List
                    </Button>
                  </ListNFTDialog>

                  <CreateAuctionDialog
                    nftAddress={nft.contractAddress}
                    tokenId={nft.tokenId}
                    isERC1155={nft.standard === "ERC1155"}
                    userBalance={nft.balance ? BigInt(nft.balance) : 1n}
                  >
                    <Button variant="outline" size="sm" className="w-full gap-1">
                      <Gavel className="w-3 h-3" />
                      Auction
                    </Button>
                  </CreateAuctionDialog>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      )}
    </div>
  );
}
