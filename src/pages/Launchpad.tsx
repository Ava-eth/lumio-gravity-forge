import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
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
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Search,
  TrendingUp,
  ExternalLink
} from "lucide-react";
import LaunchpadTokenDeploy from "@/components/launchpad/LaunchpadTokenDeploy";
import LaunchpadFullLaunch from "@/components/launchpad/LaunchpadFullLaunch";
import LaunchpadSwap from "@/components/launchpad/LaunchpadSwap";
import LaunchpadProjects from "@/components/launchpad/LaunchpadProjects";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { useLaunchpadStats, useLaunchpadProjects } from "@/hooks/useLaunchpadProjects";
import { useGTokenPrice } from "@/hooks/useGTokenPrice";
import gravityLogo from "@/assets/gravity-logo.png";

const Launchpad = () => {
  const { isConnected } = useAccount();
  const [activeTab, setActiveTab] = useState("projects");
  const [searchQuery, setSearchQuery] = useState("");
  const [showAnnouncement, setShowAnnouncement] = useState(true);
  
  // Real data hooks
  const { data: stats, isLoading: statsLoading } = useLaunchpadStats();
  const { data: projects } = useLaunchpadProjects({ limit: 12 });
  const { usdPrice: gPrice, isLoading: priceLoading } = useGTokenPrice();
  
  // Get trending projects (live or upcoming with most raised)
  const trendingProjects = projects
    ?.filter(p => p.status === "live" || p.status === "upcoming")
    ?.sort((a, b) => b.raised_amount - a.raised_amount)
    ?.slice(0, 12) || [];

  // Format large numbers
  const formatValue = (value: number, prefix = "") => {
    if (value >= 1_000_000_000) return `${prefix}${(value / 1_000_000_000).toFixed(1)}B`;
    if (value >= 1_000_000) return `${prefix}${(value / 1_000_000).toFixed(1)}M`;
    if (value >= 1_000) return `${prefix}${(value / 1_000).toFixed(1)}K`;
    return `${prefix}${value.toLocaleString()}`;
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      
      {/* Search Header */}
      <div className="border-b border-border/50 bg-card/30 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <div className="relative flex-1 max-w-xl">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Type token symbol, address to find your launchpad"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 pr-10 bg-background/50 border-border/50 h-11"
              />
              <Button 
                variant="ghost" 
                size="icon" 
                className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8"
              >
                <ExternalLink className="h-4 w-4" />
              </Button>
            </div>
            <div className="hidden md:flex items-center gap-3">
              <a 
                href="https://explorer.gravity.xyz" 
                target="_blank" 
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-sm text-muted-foreground hover:text-primary transition-colors"
              >
                <img src={gravityLogo} alt="Gravity" className="h-5 w-5 rounded-full" />
                explorer.gravity.xyz
              </a>
              {isConnected ? (
                <div className="bg-primary/10 border border-primary/20 rounded-lg px-3 py-1.5">
                  <span className="text-xs text-primary font-medium">Connected</span>
                </div>
              ) : (
                <WalletSwitcher variant="default" size="sm" />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Trending Bar */}
      <div className="border-b border-border/30 bg-gradient-to-r from-background via-card/20 to-background overflow-hidden">
        <div className="container mx-auto px-4">
          <div className="flex items-center gap-4 py-3 overflow-x-auto scrollbar-hide">
            <span className="text-sm font-medium text-muted-foreground shrink-0 flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" />
              Trending
            </span>
            {trendingProjects.length > 0 ? (
              trendingProjects.map((project, index) => (
                <button
                  key={project.id}
                  onClick={() => {
                    setActiveTab("projects");
                  }}
                  className="flex items-center gap-1.5 text-sm shrink-0 hover:text-primary transition-colors group"
                >
                  <span className="text-muted-foreground">#{index + 1}</span>
                  <span className={cn(
                    "font-medium uppercase",
                    project.status === "live" ? "text-green-500 group-hover:text-green-400" : "text-primary"
                  )}>
                    {project.token_symbol}
                  </span>
                  {project.status === "live" && (
                    <span className="h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse" />
                  )}
                </button>
              ))
            ) : (
              <span className="text-sm text-muted-foreground">No trending projects yet</span>
            )}
          </div>
        </div>
      </div>

      {/* Announcement Banner */}
      <div className="border-b border-border/30">
        <div className="container mx-auto px-4">
          <button
            onClick={() => setShowAnnouncement(!showAnnouncement)}
            className="w-full flex items-center justify-between py-2.5 text-sm"
          >
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
              <span className="text-muted-foreground">
                <span className="font-medium text-foreground">Launch</span> 🚀: Lumio Launchpad is now live on Gravity Chain!
              </span>
            </div>
            {showAnnouncement ? (
              <ChevronUp className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            )}
          </button>
          {showAnnouncement && (
            <div className="pb-3 text-sm text-muted-foreground">
              Create your own tokens and token sales in seconds. All tokens are verified and published on the Gravity explorer.
            </div>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1">
        <div className="container mx-auto px-4 py-12">
          <div className="grid lg:grid-cols-5 gap-8 lg:gap-12">
            {/* Left - Hero Content (3 cols) */}
            <div className="lg:col-span-3 flex flex-col justify-center">
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold mb-6 leading-tight">
                The Launchpad Protocol<br />
                <span className="text-primary">for Everyone</span>
              </h1>
              <p className="text-lg text-muted-foreground mb-8 max-w-2xl leading-relaxed">
                LUMIO helps everyone create their own tokens and token sales in few seconds. 
                Tokens created on LUMIO will be verified and published on explorer websites.
              </p>
              <div className="flex items-center gap-4">
                {isConnected ? (
                  <Button 
                    size="lg" 
                    className="bg-primary hover:bg-primary/90 text-primary-foreground px-8 h-12 text-base"
                    onClick={() => setActiveTab("deploy")}
                  >
                    Create now
                  </Button>
                ) : (
                  <WalletSwitcher variant="default" size="lg" />
                )}
                <Button 
                  variant="link" 
                  className="text-foreground hover:text-primary gap-1 h-12"
                  onClick={() => setActiveTab("projects")}
                >
                  Learn more
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Right - Stats Card (2 cols) */}
            <div className="lg:col-span-2">
              <Card className="bg-card/80 backdrop-blur border-border/50 shadow-xl">
                <CardContent className="p-6">
                  <p className="text-sm text-muted-foreground mb-6 flex items-center gap-2">
                    📊 How big are we?
                  </p>
                  
                  <div className="grid grid-cols-2 gap-x-6 gap-y-8">
                    {/* Total Raised */}
                    <div>
                      {statsLoading ? (
                        <Skeleton className="h-10 w-24 mb-1" />
                      ) : (
                        <p className="text-3xl md:text-4xl font-bold text-primary">
                          {formatValue((stats?.totalRaised || 0) * (gPrice || 0.0045), "$")}
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground mt-1">Total Liquidity Raised</p>
                    </div>
                    
                    {/* Total Projects */}
                    <div>
                      {statsLoading ? (
                        <Skeleton className="h-10 w-20 mb-1" />
                      ) : (
                        <p className="text-3xl md:text-4xl font-bold text-primary">
                          {formatValue(stats?.totalProjects || 0)}
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground mt-1">Total Projects</p>
                    </div>
                    
                    {/* Total Participants */}
                    <div>
                      {statsLoading ? (
                        <Skeleton className="h-10 w-20 mb-1" />
                      ) : (
                        <p className="text-3xl md:text-4xl font-bold text-primary">
                          {formatValue(stats?.totalParticipants || 0)}
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground mt-1">Total Participants</p>
                    </div>
                    
                    {/* Live Projects (TVL equivalent) */}
                    <div>
                      {statsLoading ? (
                        <Skeleton className="h-10 w-24 mb-1" />
                      ) : (
                        <p className="text-3xl md:text-4xl font-bold text-primary">
                          {stats?.liveProjects || 0}
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground mt-1">Live Presales</p>
                    </div>
                  </div>

                  {/* LUMIO / G Token Section */}
                  <div className="mt-8 pt-6 border-t border-border/50">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center">
                          <Rocket className="h-4 w-4 text-primary" />
                        </div>
                        <span className="font-semibold">LUMIO</span>
                      </div>
                      {priceLoading ? (
                        <Skeleton className="h-6 w-20" />
                      ) : (
                        <span className="text-lg font-bold text-primary">
                          ${gPrice?.toFixed(4) || "0.0045"}
                        </span>
                      )}
                    </div>
                    <Button 
                      variant="outline" 
                      className="w-full border-primary/30 text-primary hover:bg-primary/10"
                      onClick={() => setActiveTab("projects")}
                    >
                      Explore Lumio Ecosystem
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>

        {/* Main Content Tabs */}
        <div className="border-t border-border/30">
          <div className="container mx-auto px-4 py-8">
            <Card className="bg-card/50 backdrop-blur border-border/50">
              <Tabs value={activeTab} onValueChange={setActiveTab}>
                <div className="border-b border-border/50 px-4 overflow-x-auto">
                  <TabsList className="h-14 bg-transparent gap-2">
                    <TabsTrigger 
                      value="projects" 
                      className={cn(
                        "data-[state=active]:bg-transparent data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:text-primary",
                        "rounded-none px-4 h-full shrink-0"
                      )}
                    >
                      <Users className="h-4 w-4 mr-2" />
                      Projects
                      {stats?.liveProjects ? (
                        <Badge variant="secondary" className="ml-2 bg-green-500/20 text-green-500 text-xs">
                          {stats.liveProjects} Live
                        </Badge>
                      ) : null}
                    </TabsTrigger>
                    <TabsTrigger 
                      value="deploy" 
                      className={cn(
                        "data-[state=active]:bg-transparent data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:text-primary",
                        "rounded-none px-4 h-full shrink-0"
                      )}
                    >
                      <Coins className="h-4 w-4 mr-2" />
                      Deploy Token
                    </TabsTrigger>
                    <TabsTrigger 
                      value="launch" 
                      className={cn(
                        "data-[state=active]:bg-transparent data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:text-primary",
                        "rounded-none px-4 h-full shrink-0"
                      )}
                    >
                      <Rocket className="h-4 w-4 mr-2" />
                      Launch
                    </TabsTrigger>
                    <TabsTrigger 
                      value="swap" 
                      className={cn(
                        "data-[state=active]:bg-transparent data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:text-primary",
                        "rounded-none px-4 h-full shrink-0"
                      )}
                    >
                      <ArrowLeftRight className="h-4 w-4 mr-2" />
                      Swap
                    </TabsTrigger>
                    <TabsTrigger 
                      value="liquidity" 
                      className={cn(
                        "data-[state=active]:bg-transparent data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:text-primary",
                        "rounded-none px-4 h-full shrink-0"
                      )}
                    >
                      <Droplets className="h-4 w-4 mr-2" />
                      Liquidity
                    </TabsTrigger>
                  </TabsList>
                </div>

                <div className="p-6">
                  <TabsContent value="projects" className="mt-0">
                    <LaunchpadProjects searchQuery={searchQuery} />
                  </TabsContent>

                  <TabsContent value="deploy" className="mt-0">
                    {isConnected ? (
                      <LaunchpadTokenDeploy />
                    ) : (
                      <div className="py-20 text-center">
                        <Coins className="h-12 w-12 text-primary mx-auto mb-4" />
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
                        <Rocket className="h-12 w-12 text-primary mx-auto mb-4" />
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
                        <ArrowLeftRight className="h-12 w-12 text-primary mx-auto mb-4" />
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
        </div>
      </div>

      <Footer />
    </div>
  );
};

export default Launchpad;
