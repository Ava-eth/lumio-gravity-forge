import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Loader2, Coins, ExternalLink, Sparkles } from 'lucide-react';
import { useLPEnabledCollections } from '@/hooks/useLPMint';
import { Link } from 'react-router-dom';

export function LPCollectionsGrid() {
  const { collections, isLoading, fetchLPCollections } = useLPEnabledCollections();

  useEffect(() => {
    fetchLPCollections();
  }, [fetchLPCollections]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="w-8 h-8 animate-spin text-lumio-primary" />
      </div>
    );
  }

  if (collections.length === 0) {
    return (
      <Card className="bg-card/50 backdrop-blur border-border/50">
        <CardContent className="p-8 text-center">
          <Sparkles className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
          <h3 className="text-lg font-semibold mb-2">No LP Collections Yet</h3>
          <p className="text-muted-foreground text-sm">
            LP-enabled collections will appear here once creators enable LP minting
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {collections.map((collection) => (
        <Card 
          key={collection.contract_address}
          className="bg-card/50 backdrop-blur border-border/50 hover:border-lumio-primary/30 transition-all group overflow-hidden"
        >
          <div className="aspect-square relative">
            {collection.display_image ? (
              <img 
                src={collection.display_image} 
                alt={collection.contract_name}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-lumio-primary/20 to-lumio-secondary/20 flex items-center justify-center">
                <Sparkles className="w-16 h-16 text-lumio-primary/50" />
              </div>
            )}
            <div className="absolute top-3 right-3">
              <Badge className="bg-lumio-primary/90 text-white">
                <Coins className="w-3 h-3 mr-1" />
                {collection.lp_price} LP
              </Badge>
            </div>
          </div>
          <CardHeader className="pb-2">
            <CardTitle className="text-lg flex items-center justify-between">
              <span>{collection.contract_name}</span>
              <Badge variant="secondary" className="text-xs">{collection.contract_symbol}</Badge>
            </CardTitle>
            <CardDescription>
              {collection.total_minted || 0} / {collection.max_supply} minted
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <Link to={`/live/${collection.contract_address}`}>
              <Button 
                className="w-full bg-gradient-to-r from-lumio-primary to-lumio-secondary hover:opacity-90"
                size="sm"
              >
                <Coins className="w-4 h-4 mr-2" />
                Mint with LP
                <ExternalLink className="w-3 h-3 ml-2" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
