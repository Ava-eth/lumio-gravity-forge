import { Flame, Clock, Users } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useLiveCollections } from "@/hooks/useLiveCollections";
import { useNavigate } from "react-router-dom";

export function LiveCollections() {
  const { liveCollections, loading, error } = useLiveCollections();
  const navigate = useNavigate();

  if (loading) {
    return (
      <section className="py-16 bg-background">
        <div className="container mx-auto px-4">
          <div className="flex items-center gap-2 mb-8">
            <Flame className="w-6 h-6 text-red-500" />
            <h2 className="text-3xl font-bold text-red-500">LIVE Collections</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="animate-pulse bg-lumio-surface">
                <div className="aspect-square bg-muted rounded-t-lg" />
                <CardContent className="p-4">
                  <div className="h-4 bg-muted rounded mb-2" />
                  <div className="h-3 bg-muted rounded w-2/3" />
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="py-16 bg-background">
        <div className="container mx-auto px-4 text-center">
          <div className="flex items-center justify-center gap-2 mb-4">
            <Flame className="w-6 h-6 text-red-500" />
            <h2 className="text-3xl font-bold text-red-500">LIVE Collections</h2>
          </div>
          <p className="text-muted-foreground">Unable to load live collections at the moment.</p>
        </div>
      </section>
    );
  }

  if (liveCollections.length === 0) {
    return (
      <section className="py-16 bg-background">
        <div className="container mx-auto px-4 text-center">
          <div className="flex items-center justify-center gap-2 mb-4">
            <Flame className="w-6 h-6 text-red-500" />
            <h2 className="text-3xl font-bold text-red-500">LIVE Collections</h2>
          </div>
          <p className="text-muted-foreground">No live collections minting right now. Check back soon!</p>
        </div>
      </section>
    );
  }

  return (
    <section className="py-16 bg-background">
      <div className="container mx-auto px-4">
        <div className="flex items-center gap-2 mb-8">
          <Flame className="w-6 h-6 text-red-500" />
          <h2 className="text-3xl font-bold text-red-500">LIVE Collections</h2>
          <Badge variant="secondary" className="bg-red-500/20 text-red-500 border-red-500/30">
            {liveCollections.length} Active
          </Badge>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {liveCollections.map((collection) => (
            <Card key={collection.id} className="group overflow-hidden border-red-500/30 bg-lumio-surface hover:bg-lumio-surface-hover transition-all duration-300 hover:shadow-lg hover:shadow-red-500/20">
              <div className="relative aspect-square overflow-hidden">
                <img
                  src={collection.featured_image || '/placeholder.svg'}
                  alt={collection.name}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute top-3 left-3">
                  <Badge className="bg-red-500 text-white border-0 font-bold animate-pulse">
                    <Flame className="w-3 h-3 mr-1" />
                    LIVE
                  </Badge>
                </div>
                {collection.mint_end_date && (
                  <div className="absolute bottom-3 right-3">
                    <Badge variant="secondary" className="bg-background/80 backdrop-blur-sm">
                      <Clock className="w-3 h-3 mr-1" />
                      {new Date(collection.mint_end_date).toLocaleDateString()}
                    </Badge>
                  </div>
                )}
              </div>
              
              <CardContent className="p-4">
                <h3 className="font-semibold text-lg mb-1 text-foreground group-hover:text-red-500 transition-colors">
                  {collection.name}
                </h3>
                <p className="text-muted-foreground text-sm mb-3">
                  by {collection.creator_id || 'Unknown Creator'}
                </p>
                
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">Minting Now</span>
                  </div>
                  <div className="flex gap-1">
                    {collection.tags?.map((tag) => (
                      <Badge key={tag} variant="outline" className="text-xs">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </div>
                
                <Button 
                  className="w-full bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white border-0"
                  onClick={() => navigate(`/collection/${collection.id}`)}
                >
                  Mint Now
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}