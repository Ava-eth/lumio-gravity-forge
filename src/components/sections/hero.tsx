import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Sparkles, TrendingUp } from "lucide-react";

export function Hero() {
  const navigate = useNavigate();
  
  return (
    <section className="relative overflow-hidden">
      {/* Subtle background effects */}
      <div className="absolute inset-0 bg-gradient-to-br from-lumio-primary/5 via-background to-lumio-secondary/5" />
      <div className="absolute top-40 left-20 w-96 h-96 bg-lumio-primary/5 rounded-full blur-3xl" />
      <div className="absolute bottom-20 right-20 w-96 h-96 bg-lumio-secondary/5 rounded-full blur-3xl" />
      
      {/* Content */}
      <div className="container relative z-10 px-6 py-20 mx-auto text-center">
        <div className="flex items-center justify-center gap-2 mb-4">
          <Sparkles className="h-5 w-5 text-lumio-primary animate-pulse" />
          <span className="text-sm font-medium text-lumio-primary">Built on Gravity Alpha</span>
        </div>
        
        <h1 className="text-5xl md:text-6xl font-bold mb-6 bg-gradient-to-r from-foreground via-lumio-primary to-foreground bg-clip-text text-transparent">
          Create, Trade & Stake NFTs
        </h1>
        
        <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
          The ultimate NFT marketplace on Gravity. Deploy collections, mint NFTs, and earn rewards.
        </p>
        
        <div className="flex items-center justify-center gap-4">
          <Button 
            size="lg" 
            onClick={() => navigate('/marketplace')}
            className="bg-lumio-primary hover:bg-lumio-primary/90"
          >
            <TrendingUp className="mr-2 h-5 w-5" />
            Explore Marketplace
          </Button>
          <Button 
            size="lg" 
            variant="outline"
            onClick={() => navigate('/create')}
          >
            Start Creating
          </Button>
        </div>
      </div>
    </section>
  );
}