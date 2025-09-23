import { TrendingUp, Zap, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function Hero() {
  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-background via-lumio-surface/50 to-background">
      {/* Background Effects */}
      <div className="absolute inset-0 bg-gradient-to-r from-lumio-primary/5 via-transparent to-lumio-secondary/5" />
      <div className="absolute top-20 left-20 w-72 h-72 bg-lumio-primary/10 rounded-full blur-3xl" />
      <div className="absolute bottom-20 right-20 w-96 h-96 bg-lumio-secondary/10 rounded-full blur-3xl" />
      
      <div className="container mx-auto px-4 py-20 relative">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-5xl md:text-7xl font-bold mb-6 leading-tight">
            Discover, Create &{" "}
            <span className="bg-gradient-to-r from-lumio-primary via-lumio-accent to-lumio-secondary bg-clip-text text-transparent">
              Trade NFTs
            </span>{" "}
            on Gravity
          </h1>
          
          <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
            The premier NFT marketplace on Gravity L1 blockchain. Experience lightning-fast transactions with minimal gas fees.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center mb-12">
            <Button 
              size="lg" 
              className="bg-gradient-to-r from-lumio-primary to-lumio-secondary hover:from-lumio-primary/90 hover:to-lumio-secondary/90 text-white font-semibold px-8 py-6 text-lg"
            >
              Start Exploring
            </Button>
            <Button 
              size="lg" 
              variant="outline" 
              className="border-lumio-primary text-lumio-primary hover:bg-lumio-primary hover:text-background font-semibold px-8 py-6 text-lg"
            >
              Create NFT
            </Button>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-3xl mx-auto">
            <Card className="p-6 bg-lumio-surface/50 border-border backdrop-blur-sm">
              <div className="flex items-center justify-center mb-3">
                <TrendingUp className="w-8 h-8 text-lumio-primary" />
              </div>
              <div className="text-2xl font-bold text-foreground mb-1">12.5K+</div>
              <div className="text-sm text-muted-foreground">NFTs Traded</div>
            </Card>
            
            <Card className="p-6 bg-lumio-surface/50 border-border backdrop-blur-sm">
              <div className="flex items-center justify-center mb-3">
                <Zap className="w-8 h-8 text-lumio-secondary" />
              </div>
              <div className="text-2xl font-bold text-foreground mb-1">0.01 G</div>
              <div className="text-sm text-muted-foreground">Avg Gas Fee</div>
            </Card>
            
            <Card className="p-6 bg-lumio-surface/50 border-border backdrop-blur-sm">
              <div className="flex items-center justify-center mb-3">
                <Shield className="w-8 h-8 text-lumio-accent" />
              </div>
              <div className="text-2xl font-bold text-foreground mb-1">3.2K+</div>
              <div className="text-sm text-muted-foreground">Active Creators</div>
            </Card>
          </div>
        </div>
      </div>
    </section>
  );
}