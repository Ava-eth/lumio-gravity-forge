import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Loader2, Coins, ExternalLink, Box } from 'lucide-react';
import { useLPEnabledCollections } from '@/hooks/useLPMint';
import { Link } from 'react-router-dom';

export function LPCollectionsGrid() {
  const {
    collections,
    isLoading,
    fetchLPCollections
  } = useLPEnabledCollections();
  
  useEffect(() => {
    fetchLPCollections();
  }, [fetchLPCollections]);
  
  if (isLoading) {
    return (
        <div className="flex items-center justify-center p-20">
             <Loader2 className="w-10 h-10 animate-spin text-lumio-primary drop-shadow-[0_0_10px_rgba(249,115,22,0.5)]" />
        </div>
    );
  }
  
  if (collections.length === 0) {
    return (
       <div className="p-12 text-center rounded-3xl border border-white/5 bg-[#121212]/50 backdrop-blur-md">
          <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-white/5 flex items-center justify-center">
               <Box className="w-10 h-10 text-muted-foreground/50" />
          </div>
          <h3 className="text-xl font-bold mb-2">No LP Collections Yet</h3>
          <p className="text-muted-foreground">
            LP-enabled collections will appear here once creators enable LP minting
          </p>
       </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {collections.map(collection => (
        <div 
            key={collection.contract_address} 
            className="group relative rounded-2xl overflow-hidden border border-white/10 bg-[#121212]/80 backdrop-blur-md transition-all duration-300 hover:border-lumio-primary/50 hover:shadow-[0_0_30px_-5px_rgba(249,115,22,0.3)] hover:-translate-y-1"
        >
          {/* Image Section */}
          <div className="aspect-[4/3] relative overflow-hidden">
             
             {/* Gradient Overlay for Text Visibility */}
             <div className="absolute inset-0 bg-gradient-to-t from-[#121212] via-transparent to-transparent opacity-90 z-10 transition-opacity duration-300 group-hover:opacity-100" />

            {collection.display_image ? (
                <img 
                    src={collection.display_image} 
                    alt={collection.contract_name} 
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" 
                />
            ) : (
                <div className="w-full h-full bg-gradient-to-br from-lumio-primary/10 to-lumio-secondary/10 flex items-center justify-center">
                    <Box className="w-16 h-16 text-lumio-primary/30" />
                </div>
            )}
            
            <div className="absolute top-3 right-3 z-20">
              <Badge className="bg-black/50 hover:bg-black/70 text-white backdrop-blur-md border border-white/10">
                <Coins className="w-3.5 h-3.5 mr-1.5 text-lumio-primary" />
                {collection.lp_cost} LP
              </Badge>
            </div>
            
            {/* Title Overlay */}
             <div className="absolute bottom-0 left-0 right-0 p-5 z-20">
                <div className="flex items-center justify-between mb-2">
                    <h3 className="text-lg font-bold text-white truncate pr-2 group-hover:text-lumio-primary transition-colors">{collection.contract_name}</h3>
                </div>
                
                <div className="flex items-center justify-between text-xs text-white/70 font-medium mb-1">
                     <span>{collection.total_minted} minted</span>
                     <span>{collection.max_supply} max</span>
                </div>
                
                <div className="w-full bg-white/10 h-1.5 rounded-full overflow-hidden">
                     <div 
                        className="bg-lumio-primary h-full rounded-full shadow-[0_0_10px_rgba(249,115,22,0.5)]" 
                        style={{ width: `${Math.min(100, (collection.total_minted / collection.max_supply) * 100)}%` }} 
                    />
                </div>
             </div>
          </div>
          
          <div className="p-4 border-t border-white/5">
            <Link to={`/live/${collection.contract_address}`}>
              <Button className="w-full bg-gradient-to-r from-lumio-primary to-lumio-secondary hover:opacity-90 font-bold shadow-lg shadow-lumio-primary/20 rounded-xl h-11">
                <Coins className="w-4 h-4 mr-2" />
                Mint with LP
                <ExternalLink className="w-3.5 h-3.5 ml-2 opacity-70" />
              </Button>
            </Link>
          </div>
        </div>
      ))}
    </div>
  );
}