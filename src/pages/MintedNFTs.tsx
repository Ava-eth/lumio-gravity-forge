import { Navbar } from '@/components/layout/navbar';
import { Footer } from '@/components/layout/footer';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useMintedNFTs } from '@/hooks/useMintedNFTs';
import { Image, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';

const MintedNFTs = () => {
  const { nfts, loading, error } = useMintedNFTs();

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      <div className="container mx-auto px-4 py-16">
        <div className="max-w-7xl mx-auto">
          <div className="mb-8">
            <h1 className="text-4xl font-bold mb-2">Minted NFTs</h1>
            <p className="text-muted-foreground">
              Browse all NFTs that have been successfully minted on-chain
            </p>
          </div>

          {error && (
            <div className="bg-destructive/10 border border-destructive text-destructive px-4 py-3 rounded mb-6">
              <p className="font-semibold">Error loading NFTs</p>
              <p className="text-sm">{error}</p>
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                <Card key={i}>
                  <Skeleton className="aspect-square w-full" />
                  <CardContent className="p-4">
                    <Skeleton className="h-6 w-3/4 mb-2" />
                    <Skeleton className="h-4 w-1/2" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : nfts.length === 0 ? (
            <Card>
              <CardContent className="py-16 text-center">
                <Image className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
                <h3 className="text-xl font-semibold mb-2">No Minted NFTs Found</h3>
                <p className="text-muted-foreground">
                  There are no minted NFTs to display at the moment
                </p>
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="mb-4 flex items-center justify-between">
                <Badge variant="secondary">
                  {nfts.length} NFT{nfts.length !== 1 ? 's' : ''} minted
                </Badge>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {nfts.map((nft) => (
                  <Card key={nft.id} className="group overflow-hidden hover:shadow-lg transition-shadow">
                    <div className="relative aspect-square bg-muted">
                      <img
                        src={nft.image_url}
                        alt={nft.name}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          e.currentTarget.src = '/placeholder.svg';
                        }}
                      />
                      {nft.is_minted && (
                        <div className="absolute top-2 right-2">
                          <Badge className="bg-green-500">Minted</Badge>
                        </div>
                      )}
                    </div>

                    <CardContent className="p-4 space-y-3">
                      <div>
                        <h3 className="font-semibold text-lg truncate">{nft.name}</h3>
                        {nft.description && (
                          <p className="text-sm text-muted-foreground line-clamp-2">
                            {nft.description}
                          </p>
                        )}
                      </div>

                      {nft.collection_name && (
                        <Badge variant="outline" className="text-xs">
                          {nft.collection_name}
                        </Badge>
                      )}

                      <div className="flex items-center gap-2 text-sm">
                        {nft.creator_avatar && (
                          <img
                            src={nft.creator_avatar}
                            alt={nft.creator_name || 'Creator'}
                            className="w-5 h-5 rounded-full"
                          />
                        )}
                        <span className="text-muted-foreground truncate">
                          {nft.creator_name || 'Unknown Creator'}
                        </span>
                      </div>

                      {nft.token_id !== null && (
                        <div className="text-xs text-muted-foreground">
                          Token ID: #{nft.token_id}
                        </div>
                      )}

                      {nft.contract_address && (
                        <div className="text-xs">
                          <code className="text-muted-foreground">
                            {nft.contract_address.slice(0, 6)}...{nft.contract_address.slice(-4)}
                          </code>
                        </div>
                      )}

                      {nft.metadata_uri && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full"
                          asChild
                        >
                          <a
                            href={nft.metadata_uri.replace('ipfs://', 'https://ipfs.io/ipfs/')}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <ExternalLink className="w-3 h-3 mr-2" />
                            View Metadata
                          </a>
                        </Button>
                      )}

                      {nft.attributes && Array.isArray(nft.attributes) && nft.attributes.length > 0 && (
                        <div className="pt-2 border-t">
                          <p className="text-xs font-semibold mb-2">Attributes:</p>
                          <div className="flex flex-wrap gap-1">
                            {nft.attributes.slice(0, 3).map((attr: any, idx: number) => (
                              <Badge key={idx} variant="secondary" className="text-xs">
                                {attr.trait_type}: {attr.value}
                              </Badge>
                            ))}
                            {nft.attributes.length > 3 && (
                              <Badge variant="secondary" className="text-xs">
                                +{nft.attributes.length - 3} more
                              </Badge>
                            )}
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <Footer />
    </div>
  );
};

export default MintedNFTs;