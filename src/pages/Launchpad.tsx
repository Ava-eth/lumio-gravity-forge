import { useState, useEffect } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAccount } from "wagmi";
import { WalletSwitcher } from "@/components/ui/wallet-switcher";
import { cn } from "@/lib/utils";
import { 
  Rocket, 
  Coins, 
  ArrowLeftRight, 
  Droplets, 
  TrendingUp,
  Shield,
  Users,
  Clock,
  Lock,
  Flame,
  Zap,
  Target
} from "lucide-react";
import LaunchpadTokenDeploy from "@/components/launchpad/LaunchpadTokenDeploy";
import LaunchpadFullLaunch from "@/components/launchpad/LaunchpadFullLaunch";
import LaunchpadSwap from "@/components/launchpad/LaunchpadSwap";
import LaunchpadProjects from "@/components/launchpad/LaunchpadProjects";
import LaunchpadStats from "@/components/launchpad/LaunchpadStats";
import LaunchpadSpotlight from "@/components/launchpad/LaunchpadSpotlight";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";

const Launchpad = () => {
  const { isConnected } = useAccount();
  const [activeTab, setActiveTab] = useState("projects");

  const features = [
    {
      icon: Coins,
      title: "Token Factory",
      description: "Deploy ERC20 tokens with burn, tax, and reflection features",
    },
    {
      icon: Rocket,
      title: "Multi-Mode Launch",
      description: "Presale, Degen, ICO, IDO, TGE, or Fair Launch",
    },
    {
      icon: Shield,
      title: "Escrow Protection",
      description: "All funds secured in smart contract escrow",
    },
    {
      icon: ArrowLeftRight,
      title: "Built-in Swap",
      description: "Native DEX with slippage protection",
    },
    {
      icon: Lock,
      title: "Liquidity Lock",
      description: "Time-locked or burned liquidity options",
    },
    {
      icon: TrendingUp,
      title: "Reputation System",
      description: "On-chain trust scores for creators",
    },
  ];

  const steps = [
    {
      step: "1",
      title: "Deploy Token",
      description: "Create your ERC20 token with customizable features",
      icon: Coins,
    },
    {
      step: "2",
      title: "Configure Launch",
      description: "Set up presale, degen mode, or direct listing",
      icon: Rocket,
    },
    {
      step: "3",
      title: "Secure Escrow",
      description: "All funds held in smart contract escrow",
      icon: Shield,
    },
    {
      step: "4",
      title: "Go Live",
      description: "Launch with auto-liquidity and trading",
      icon: TrendingUp,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background bg-gradient-hero" style={{ backgroundAttachment: 'fixed' }}>
      <Navbar />
      
      <div className="container mx-auto px-4 py-8">
        {/* Header Section */}
        <div className="mb-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
                  <Rocket className="h-5 w-5 text-primary" />
                </div>
                <h1 className="text-3xl font-bold">Launchpad</h1>
                <Badge variant="outline" className="border-primary/30 text-primary">Beta</Badge>
              </div>
              <p className="text-muted-foreground">
                Deploy tokens, launch presales, and trade on Gravity Chain
              </p>
            </div>
            {!isConnected && (
              <WalletSwitcher variant="default" size="lg" />
            )}
          </div>
        </div>

        {/* Stats Bar */}
        <div className="mb-8">
          <LaunchpadStats />
        </div>

        {/* Spotlight Section */}
        <div className="mb-8">
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <Target className="h-5 w-5 text-primary" />
            Live Spotlight
          </h2>
          <LaunchpadSpotlight 
            onViewProject={(id) => console.log("View project:", id)}
            onContribute={() => setActiveTab("projects")}
          />
        </div>

        {/* Features Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-8">
          {features.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <Card 
                key={index} 
                className="text-center bg-card/50 backdrop-blur border-border/50 hover:border-primary/30 hover:bg-card/80 transition-all duration-300 group cursor-pointer"
              >
                <CardContent className="pt-5 pb-4">
                  <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center mx-auto mb-3 transition-transform duration-300 group-hover:scale-110">
                    <Icon className="h-5 w-5 text-primary" />
                  </div>
                  <h3 className="font-medium text-sm mb-1 group-hover:text-primary transition-colors">{feature.title}</h3>
                  <p className="text-xs text-muted-foreground line-clamp-2">{feature.description}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Main Content Tabs */}
        <Card className="bg-card/50 backdrop-blur border-border/50">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="p-1">
            <TabsList className="grid w-full grid-cols-5 bg-muted/30 p-1">
              <TabsTrigger 
                value="projects" 
                className={cn(
                  "flex items-center gap-2 transition-all",
                  "data-[state=active]:bg-primary/10 data-[state=active]:text-primary data-[state=active]:border data-[state=active]:border-primary/20"
                )}
              >
                <Users className="h-4 w-4" />
                <span className="hidden sm:inline">Projects</span>
              </TabsTrigger>
              <TabsTrigger 
                value="deploy" 
                className={cn(
                  "flex items-center gap-2 transition-all",
                  "data-[state=active]:bg-primary/10 data-[state=active]:text-primary data-[state=active]:border data-[state=active]:border-primary/20"
                )}
              >
                <Coins className="h-4 w-4" />
                <span className="hidden sm:inline">Deploy</span>
              </TabsTrigger>
              <TabsTrigger 
                value="launch" 
                className={cn(
                  "flex items-center gap-2 transition-all",
                  "data-[state=active]:bg-primary/10 data-[state=active]:text-primary data-[state=active]:border data-[state=active]:border-primary/20"
                )}
              >
                <Rocket className="h-4 w-4" />
                <span className="hidden sm:inline">Launch</span>
              </TabsTrigger>
              <TabsTrigger 
                value="swap" 
                className={cn(
                  "flex items-center gap-2 transition-all",
                  "data-[state=active]:bg-primary/10 data-[state=active]:text-primary data-[state=active]:border data-[state=active]:border-primary/20"
                )}
              >
                <ArrowLeftRight className="h-4 w-4" />
                <span className="hidden sm:inline">Swap</span>
              </TabsTrigger>
              <TabsTrigger 
                value="liquidity" 
                className={cn(
                  "flex items-center gap-2 transition-all",
                  "data-[state=active]:bg-primary/10 data-[state=active]:text-primary data-[state=active]:border data-[state=active]:border-primary/20"
                )}
              >
                <Droplets className="h-4 w-4" />
                <span className="hidden sm:inline">Liquidity</span>
              </TabsTrigger>
            </TabsList>

            <div className="p-4">
              <TabsContent value="projects" className="mt-0 animate-in fade-in-50 duration-300">
                <LaunchpadProjects />
              </TabsContent>

              <TabsContent value="deploy" className="mt-0 animate-in fade-in-50 duration-300">
                {isConnected ? (
                  <LaunchpadTokenDeploy />
                ) : (
                  <div className="py-16 text-center">
                    <div className="h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                      <Coins className="h-8 w-8 text-primary" />
                    </div>
                    <h3 className="text-xl font-semibold mb-2">Connect Wallet</h3>
                    <p className="text-muted-foreground mb-6 max-w-sm mx-auto">
                      Connect your wallet to deploy custom ERC20 tokens with advanced features
                    </p>
                    <WalletSwitcher variant="default" size="lg" />
                  </div>
                )}
              </TabsContent>

              <TabsContent value="launch" className="mt-0 animate-in fade-in-50 duration-300">
                {isConnected ? (
                  <LaunchpadFullLaunch />
                ) : (
                  <div className="py-16 text-center">
                    <div className="h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                      <Rocket className="h-8 w-8 text-primary" />
                    </div>
                    <h3 className="text-xl font-semibold mb-2">Connect Wallet</h3>
                    <p className="text-muted-foreground mb-6 max-w-sm mx-auto">
                      Connect your wallet to launch a full token presale with escrow protection
                    </p>
                    <WalletSwitcher variant="default" size="lg" />
                  </div>
                )}
              </TabsContent>

              <TabsContent value="swap" className="mt-0 animate-in fade-in-50 duration-300">
                {isConnected ? (
                  <LaunchpadSwap />
                ) : (
                  <div className="py-16 text-center">
                    <div className="h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                      <ArrowLeftRight className="h-8 w-8 text-primary" />
                    </div>
                    <h3 className="text-xl font-semibold mb-2">Connect Wallet</h3>
                    <p className="text-muted-foreground mb-6 max-w-sm mx-auto">
                      Connect your wallet to swap tokens with slippage protection
                    </p>
                    <WalletSwitcher variant="default" size="lg" />
                  </div>
                )}
              </TabsContent>

              <TabsContent value="liquidity" className="mt-0 animate-in fade-in-50 duration-300">
                <div className="py-16 text-center">
                  <div className="h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                    <Clock className="h-8 w-8 text-primary animate-pulse" />
                  </div>
                  <h3 className="text-xl font-semibold mb-2">Coming Soon</h3>
                  <p className="text-muted-foreground max-w-sm mx-auto">
                    Time-locked and burned liquidity options will be available in the next update
                  </p>
                </div>
              </TabsContent>
            </div>
          </Tabs>
        </Card>

        {/* How It Works */}
        <div className="mt-12 mb-8">
          <h2 className="text-2xl font-bold text-center mb-2">How It Works</h2>
          <p className="text-center text-muted-foreground mb-8 max-w-2xl mx-auto">
            Launch your token in four simple steps with full security and transparency
          </p>
          <div className="grid md:grid-cols-4 gap-6">
            {steps.map((item, index) => {
              const Icon = item.icon;
              return (
                <Card key={index} className="text-center bg-card/50 backdrop-blur border-border/50 group hover:border-primary/30 transition-all">
                  <CardContent className="pt-6">
                    <div className="h-14 w-14 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4 transition-transform duration-300 group-hover:scale-110">
                      <Icon className="h-7 w-7 text-primary" />
                    </div>
                    <Badge variant="outline" className="mb-3 border-primary/30 text-primary text-xs">
                      STEP {item.step}
                    </Badge>
                    <h3 className="font-semibold mb-2">{item.title}</h3>
                    <p className="text-sm text-muted-foreground">{item.description}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
};

export default Launchpad;
