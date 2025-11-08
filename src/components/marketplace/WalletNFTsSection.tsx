import { useWalletAllNFTs } from "@/hooks/useWalletAllNFTs";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ExternalLink, Image as ImageIcon } from "lucide-react";

interface WalletNFTsSectionProps {
  address: `0x${string}` | undefined;
  isConnected: boolean;
}

export function WalletNFTsSection({ address, isConnected }: WalletNFTsSectionProps) {
  const { nfts, loading, error } = useWalletAllNFTs(address);

  if (!isConnected) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Connect your wallet to see your NFTs</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {[...Array(8)].map((_, i) => (
          <Card key={i}>
            <CardContent className="p-4">
              <Skeleton className="w-full aspect-square rounded-lg mb-3" />
              <Skeleton className="h-4 w-3/4 mb-2" />
              <Skeleton className="h-3 w-1/2" />
            </CardContent>
          </Card>
        ))}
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

  if (nfts.length === 0) {
    return (
      <div className="text-center py-12">
        <ImageIcon className="w-16 h-16 mx-auto mb-4 text-muted-foreground/50" />
        <p className="text-muted-foreground">No NFTs found in this wallet on Gravity Chain</p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Found <strong>{nfts.length}</strong> NFT{nfts.length !== 1 ? "s" : ""} in wallet
        </p>
        <Badge variant="outline" className="font-mono text-xs">
          {address?.slice(0, 6)}...{address?.slice(-4)}
        </Badge>
      </div>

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
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
