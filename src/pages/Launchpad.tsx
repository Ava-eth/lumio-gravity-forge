import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAccount } from "wagmi";
import { WalletSwitcher } from "@/components/ui/wallet-switcher";
import { cn } from "@/lib/utils";
import { 
  Rocket, 
  Coins, 
  ArrowLeftRight, 
  Droplets, 
  Users,
  Clock,
  ChevronRight
} from "lucide-react";
import LaunchpadTokenDeploy from "@/components/launchpad/LaunchpadTokenDeploy";
import LaunchpadFullLaunch from "@/components/launchpad/LaunchpadFullLaunch";
import LaunchpadSwap from "@/components/launchpad/LaunchpadSwap";
import LaunchpadProjects from "@/components/launchpad/LaunchpadProjects";
import LaunchpadSpotlight from "@/components/launchpad/LaunchpadSpotlight";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";

const Launchpad = () => {
  const { isConnected } = useAccount();
  const [activeTab, setActiveTab] = useState("projects");

  // Mock stats - replace with real data
  const stats = [
    { value: "$1.2M", label: "Total Liquidity Raised" },
    { value: "48", label: "Total Projects" },
    { value: "2.4K", label: "Total Participants" },
    { value: "$890K", label: "Total Value Locked" },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background bg-gradient-hero" style={{ backgroundAttachment: 'fixed' }}>
      <Navbar />
      
      <div className="container mx-auto px-4 py-8">
        {/* Hero Section */}
        <div className="grid lg:grid-cols-3 gap-8 mb-12">
          {/* Left - Hero Content */}
          <div className="lg:col-span-2 flex flex-col justify-center">
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold mb-6 leading-tight">
              The Launchpad Protocol<br />
              <span className="text-primary">for Everyone</span>
            </h1>
            <p className="text-lg text-muted-foreground mb-8 max-w-2xl">
              LUMIO helps everyone create their own tokens and token sales in few seconds. 
              Tokens created on LUMIO will be verified and published on explorer websites.
            </p>
            <div className="flex items-center gap-4">
              {isConnected ? (
                <Button 
                  size="lg" 
                  className="bg-primary hover:bg-primary/90 text-primary-foreground px-8"
                  onClick={() => setActiveTab("deploy")}
                >
                  Create now
                </Button>
              ) : (
                <WalletSwitcher variant="default" size="lg" />
              )}
              <Button variant="link" className="text-foreground hover:text-primary gap-1">
                Learn more
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Right - Stats Card */}
          <div className="lg:col-span-1">
            <Card className="bg-card/80 backdrop-blur border-border/50">
              <CardContent className="p-6">
                <p className="text-sm text-muted-foreground mb-6">📊 How big are we?</p>
                <div className="grid grid-cols-2 gap-6">
                  {stats.map((stat, index) => (
                    <div key={index}>
                      <p className="text-2xl md:text-3xl font-bold text-primary">{stat.value}</p>
                      <p className="text-xs text-muted-foreground mt-1">{stat.label}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-6 pt-6 border-t border-border/50">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="h-6 w-6 rounded-full bg-primary/20 flex items-center justify-center">
                        <Rocket className="h-3 w-3 text-primary" />
                      </div>
                      <span className="text-sm font-medium">LUMIO</span>
                    </div>
                    <span className="text-sm text-primary">Gravity Chain</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Spotlight Section */}
        <div className="mb-10">
          <LaunchpadSpotlight 
            onViewProject={(id) => console.log("View project:", id)}
            onContribute={() => setActiveTab("projects")}
          />
        </div>

        {/* Main Content Tabs */}
        <Card className="bg-card/50 backdrop-blur border-border/50">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <div className="border-b border-border/50 px-4">
              <TabsList className="h-14 bg-transparent gap-2">
                <TabsTrigger 
                  value="projects" 
                  className={cn(
                    "data-[state=active]:bg-transparent data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:text-primary",
                    "rounded-none px-4 h-full"
                  )}
                >
                  <Users className="h-4 w-4 mr-2" />
                  Projects
                </TabsTrigger>
                <TabsTrigger 
                  value="deploy" 
                  className={cn(
                    "data-[state=active]:bg-transparent data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:text-primary",
                    "rounded-none px-4 h-full"
                  )}
                >
                  <Coins className="h-4 w-4 mr-2" />
                  Deploy Token
                </TabsTrigger>
                <TabsTrigger 
                  value="launch" 
                  className={cn(
                    "data-[state=active]:bg-transparent data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:text-primary",
                    "rounded-none px-4 h-full"
                  )}
                >
                  <Rocket className="h-4 w-4 mr-2" />
                  Launch
                </TabsTrigger>
                <TabsTrigger 
                  value="swap" 
                  className={cn(
                    "data-[state=active]:bg-transparent data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:text-primary",
                    "rounded-none px-4 h-full"
                  )}
                >
                  <ArrowLeftRight className="h-4 w-4 mr-2" />
                  Swap
                </TabsTrigger>
                <TabsTrigger 
                  value="liquidity" 
                  className={cn(
                    "data-[state=active]:bg-transparent data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:text-primary",
                    "rounded-none px-4 h-full"
                  )}
                >
                  <Droplets className="h-4 w-4 mr-2" />
                  Liquidity
                </TabsTrigger>
              </TabsList>
            </div>

            <div className="p-6">
              <TabsContent value="projects" className="mt-0">
                <LaunchpadProjects />
              </TabsContent>

              <TabsContent value="deploy" className="mt-0">
                {isConnected ? (
                  <LaunchpadTokenDeploy />
                ) : (
                  <div className="py-20 text-center">
                    <h3 className="text-2xl font-bold mb-3">Connect Wallet</h3>
                    <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                      Connect your wallet to deploy custom ERC20 tokens with advanced features
                    </p>
                    <WalletSwitcher variant="default" size="lg" />
                  </div>
                )}
              </TabsContent>

              <TabsContent value="launch" className="mt-0">
                {isConnected ? (
                  <LaunchpadFullLaunch />
                ) : (
                  <div className="py-20 text-center">
                    <h3 className="text-2xl font-bold mb-3">Connect Wallet</h3>
                    <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                      Connect your wallet to launch a full token presale with escrow protection
                    </p>
                    <WalletSwitcher variant="default" size="lg" />
                  </div>
                )}
              </TabsContent>

              <TabsContent value="swap" className="mt-0">
                {isConnected ? (
                  <LaunchpadSwap />
                ) : (
                  <div className="py-20 text-center">
                    <h3 className="text-2xl font-bold mb-3">Connect Wallet</h3>
                    <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                      Connect your wallet to swap tokens with slippage protection
                    </p>
                    <WalletSwitcher variant="default" size="lg" />
                  </div>
                )}
              </TabsContent>

              <TabsContent value="liquidity" className="mt-0">
                <div className="py-20 text-center">
                  <Clock className="h-12 w-12 text-primary mx-auto mb-4 animate-pulse" />
                  <h3 className="text-2xl font-bold mb-3">Coming Soon</h3>
                  <p className="text-muted-foreground max-w-md mx-auto">
                    Time-locked and burned liquidity options will be available in the next update
                  </p>
                </div>
              </TabsContent>
            </div>
          </Tabs>
        </Card>
      </div>

      <Footer />
    </div>
  );
};

export default Launchpad;
