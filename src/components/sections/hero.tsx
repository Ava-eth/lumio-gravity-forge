import { TrendingUp, Zap, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useNavigate } from "react-router-dom";

export function Hero() {
  const navigate = useNavigate();

  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-background via-lumio-surface/50 to-background">
      {/* Background Effects */}
      <div className="absolute inset-0 bg-gradient-to-r from-lumio-primary/5 via-transparent to-lumio-secondary/5" />
      <div className="absolute top-20 left-20 w-72 h-72 bg-lumio-primary/10 rounded-full blur-3xl" />
      <div className="absolute bottom-20 right-20 w-96 h-96 bg-lumio-secondary/10 rounded-full blur-3xl" />
      
      <div className="container mx-auto px-4 py-20 lg:py-32 relative z-10">
        <div className="max-w-4xl mx-auto text-center space-y-8">
          {/* Main Headline */}
          <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold leading-tight">
            Create, Trade & Collect{" "}
            <span className="bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
              NFTs on Gravity
            </span>
          </h1>

          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
            The premier NFT marketplace powered by Gravity Chain. Deploy collections, mint NFTs, and trade with zero gas fees.
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button 
              size="lg" 
              className="text-lg px-8"
              onClick={() => navigate('/create')}
            >
              <Zap className="w-5 h-5 mr-2" />
              Start Creating
            </Button>
            <Button 
              size="lg" 
              variant="outline" 
              className="text-lg px-8"
              onClick={() => navigate('/collections')}
            >
              <TrendingUp className="w-5 h-5 mr-2" />
              Explore Collections
            </Button>
          </div>

          {/* Feature Cards */}
          <div className="grid md:grid-cols-3 gap-6 pt-12">
            <Card className="p-6 bg-lumio-surface/50 border-border backdrop-blur-sm">
              <Shield className="w-12 h-12 mb-4 text-lumio-primary mx-auto" />
              <h3 className="font-semibold text-lg mb-2">Secure & Verified</h3>
              <p className="text-sm text-muted-foreground">
                All contracts verified on Gravity Chain with built-in royalty support
              </p>
            </Card>

            <Card className="p-6 bg-lumio-surface/50 border-border backdrop-blur-sm">
              <Zap className="w-12 h-12 mb-4 text-lumio-secondary mx-auto" />
              <h3 className="font-semibold text-lg mb-2">Zero Gas Fees</h3>
              <p className="text-sm text-muted-foreground">
                Trade NFTs without worrying about transaction costs on Gravity
              </p>
            </Card>

            <Card className="p-6 bg-lumio-surface/50 border-border backdrop-blur-sm">
              <TrendingUp className="w-12 h-12 mb-4 text-lumio-primary mx-auto" />
              <h3 className="font-semibold text-lg mb-2">Factory System</h3>
              <p className="text-sm text-muted-foreground">
                Deploy your own NFT collections instantly with our smart factory
              </p>
            </Card>
          </div>
        </div>
      </div>
    </section>
  );
}
