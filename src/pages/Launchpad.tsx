import { useState } from "react";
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
  ExternalLink,
  Menu,
  X,
  Home,
  LayoutDashboard,
  Plus,
  History,
  Settings,
  Shield,
  Gift,
  Flame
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

type LaunchpadView = 
  | 'dashboard'
  | 'projects' 
  | 'deploy'
  | 'launch'
  | 'swap'
  | 'liquidity'
  | 'my-launches'
  | 'my-contributions'
  | 'settings';

const Launchpad = () => {
  const { isConnected } = useAccount();
  const [activeView, setActiveView] = useState<LaunchpadView>('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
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

  // Menu items for sidebar
  const menuItems = [
    { id: 'dashboard' as LaunchpadView, label: 'Dashboard', icon: LayoutDashboard },
    { id: 'projects' as LaunchpadView, label: 'All Projects', icon: Users, badge: stats?.liveProjects },
    { id: 'deploy' as LaunchpadView, label: 'Deploy Token', icon: Coins, requiresWallet: true },
    { id: 'launch' as LaunchpadView, label: 'Create Launch', icon: Rocket, requiresWallet: true, hot: true },
    { id: 'swap' as LaunchpadView, label: 'Swap', icon: ArrowLeftRight, requiresWallet: true },
    { id: 'liquidity' as LaunchpadView, label: 'Liquidity', icon: Droplets, comingSoon: true },
    { id: 'my-launches' as LaunchpadView, label: 'My Launches', icon: Gift, requiresWallet: true },
    { id: 'my-contributions' as LaunchpadView, label: 'My Contributions', icon: History, requiresWallet: true },
  ];

  const renderView = () => {
    switch (activeView) {
      case 'dashboard':
        return (
          <div className="space-y-8">
            {/* Hero Section */}
            <div className="grid lg:grid-cols-5 gap-8">
              {/* Left - Hero Content */}
              <div className="lg:col-span-3 flex flex-col justify-center">
                <h1 className="text-4xl md:text-5xl font-bold mb-6 leading-tight">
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
                      onClick={() => setActiveView("deploy")}
                    >
                      Create now
                    </Button>
                  ) : (
                    <WalletSwitcher variant="default" size="lg" />
                  )}
                  <Button 
                    variant="link" 
                    className="text-foreground hover:text-primary gap-1 h-12"
                    onClick={() => setActiveView("projects")}
                  >
                    Learn more
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Right - Stats Card */}
              <div className="lg:col-span-2">
                <Card className="bg-card/80 backdrop-blur border-border/50 shadow-xl">
                  <CardContent className="p-6">
                    <p className="text-sm text-muted-foreground mb-6 flex items-center gap-2">
                      📊 How big are we?
                    </p>
                    
                    <div className="grid grid-cols-2 gap-x-6 gap-y-8">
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
                        onClick={() => setActiveView("projects")}
                      >
                        Explore Lumio Ecosystem
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>

            {/* Quick Actions Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card 
                className="cursor-pointer hover:border-primary/50 transition-all group"
                onClick={() => setActiveView("deploy")}
              >
                <CardContent className="p-6 text-center">
                  <div className="h-12 w-12 rounded-full bg-blue-500/10 flex items-center justify-center mx-auto mb-3 group-hover:scale-110 transition-transform">
                    <Coins className="h-6 w-6 text-blue-500" />
                  </div>
                  <h3 className="font-semibold mb-1">Deploy Token</h3>
                  <p className="text-xs text-muted-foreground">Create ERC20 token</p>
                </CardContent>
              </Card>
              
              <Card 
                className="cursor-pointer hover:border-primary/50 transition-all group border-orange-500/30"
                onClick={() => setActiveView("launch")}
              >
                <CardContent className="p-6 text-center relative overflow-hidden">
                  <Badge className="absolute top-2 right-2 bg-orange-500/20 text-orange-500 border-orange-500/30">
                    <Flame className="h-3 w-3 mr-1" />
                    Hot
                  </Badge>
                  <div className="h-12 w-12 rounded-full bg-orange-500/10 flex items-center justify-center mx-auto mb-3 group-hover:scale-110 transition-transform">
                    <Rocket className="h-6 w-6 text-orange-500" />
                  </div>
                  <h3 className="font-semibold mb-1">Create Launch</h3>
                  <p className="text-xs text-muted-foreground">Start a presale</p>
                </CardContent>
              </Card>
              
              <Card 
                className="cursor-pointer hover:border-primary/50 transition-all group"
                onClick={() => setActiveView("swap")}
              >
                <CardContent className="p-6 text-center">
                  <div className="h-12 w-12 rounded-full bg-green-500/10 flex items-center justify-center mx-auto mb-3 group-hover:scale-110 transition-transform">
                    <ArrowLeftRight className="h-6 w-6 text-green-500" />
                  </div>
                  <h3 className="font-semibold mb-1">Swap</h3>
                  <p className="text-xs text-muted-foreground">Trade tokens</p>
                </CardContent>
              </Card>
              
              <Card 
                className="cursor-pointer hover:border-primary/50 transition-all group opacity-60"
              >
                <CardContent className="p-6 text-center relative">
                  <Badge variant="secondary" className="absolute top-2 right-2 text-xs">
                    Soon
                  </Badge>
                  <div className="h-12 w-12 rounded-full bg-purple-500/10 flex items-center justify-center mx-auto mb-3">
                    <Droplets className="h-6 w-6 text-purple-500" />
                  </div>
                  <h3 className="font-semibold mb-1">Liquidity</h3>
                  <p className="text-xs text-muted-foreground">Lock & burn LP</p>
                </CardContent>
              </Card>
            </div>

            {/* Recent Projects Preview */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold">Recent Projects</h2>
                <Button variant="ghost" size="sm" onClick={() => setActiveView("projects")}>
                  View All <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
              <LaunchpadProjects searchQuery="" />
            </div>
          </div>
        );

      case 'projects':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">All Projects</h2>
              <p className="text-muted-foreground mt-1">
                Browse all token launches and presales
              </p>
            </div>
            <LaunchpadProjects searchQuery={searchQuery} />
          </div>
        );

      case 'deploy':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">Deploy Token</h2>
              <p className="text-muted-foreground mt-1">
                Create your own ERC20 token with advanced features
              </p>
            </div>
            {isConnected ? (
              <LaunchpadTokenDeploy />
            ) : (
              <Card className="py-20 text-center">
                <Coins className="h-12 w-12 text-primary mx-auto mb-4" />
                <h3 className="text-2xl font-bold mb-3">Connect Wallet</h3>
                <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                  Connect your wallet to deploy custom ERC20 tokens
                </p>
                <WalletSwitcher variant="default" size="lg" />
              </Card>
            )}
          </div>
        );

      case 'launch':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">Create Launch</h2>
              <p className="text-muted-foreground mt-1">
                Launch a token presale with escrow protection
              </p>
            </div>
            {isConnected ? (
              <LaunchpadFullLaunch />
            ) : (
              <Card className="py-20 text-center">
                <Rocket className="h-12 w-12 text-primary mx-auto mb-4" />
                <h3 className="text-2xl font-bold mb-3">Connect Wallet</h3>
                <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                  Connect your wallet to create a token launch
                </p>
                <WalletSwitcher variant="default" size="lg" />
              </Card>
            )}
          </div>
        );

      case 'swap':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">Swap</h2>
              <p className="text-muted-foreground mt-1">
                Trade tokens with slippage protection
              </p>
            </div>
            {isConnected ? (
              <LaunchpadSwap />
            ) : (
              <Card className="py-20 text-center">
                <ArrowLeftRight className="h-12 w-12 text-primary mx-auto mb-4" />
                <h3 className="text-2xl font-bold mb-3">Connect Wallet</h3>
                <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                  Connect your wallet to swap tokens
                </p>
                <WalletSwitcher variant="default" size="lg" />
              </Card>
            )}
          </div>
        );

      case 'liquidity':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">Liquidity</h2>
              <p className="text-muted-foreground mt-1">
                Lock or burn liquidity for your tokens
              </p>
            </div>
            <Card className="py-20 text-center">
              <Clock className="h-12 w-12 text-primary mx-auto mb-4 animate-pulse" />
              <h3 className="text-2xl font-bold mb-3">Coming Soon</h3>
              <p className="text-muted-foreground max-w-md mx-auto">
                Time-locked and burned liquidity options will be available in the next update
              </p>
            </Card>
          </div>
        );

      case 'my-launches':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">My Launches</h2>
              <p className="text-muted-foreground mt-1">
                Manage your token launches
              </p>
            </div>
            {isConnected ? (
              <Card className="py-20 text-center">
                <Gift className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-xl font-bold mb-2">No Launches Yet</h3>
                <p className="text-muted-foreground mb-6">
                  You haven't created any token launches yet
                </p>
                <Button onClick={() => setActiveView("launch")}>
                  <Plus className="h-4 w-4 mr-2" />
                  Create Your First Launch
                </Button>
              </Card>
            ) : (
              <Card className="py-20 text-center">
                <Gift className="h-12 w-12 text-primary mx-auto mb-4" />
                <h3 className="text-2xl font-bold mb-3">Connect Wallet</h3>
                <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                  Connect your wallet to view your launches
                </p>
                <WalletSwitcher variant="default" size="lg" />
              </Card>
            )}
          </div>
        );

      case 'my-contributions':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">My Contributions</h2>
              <p className="text-muted-foreground mt-1">
                Track your investments in token launches
              </p>
            </div>
            {isConnected ? (
              <Card className="py-20 text-center">
                <History className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-xl font-bold mb-2">No Contributions Yet</h3>
                <p className="text-muted-foreground mb-6">
                  You haven't contributed to any token launches yet
                </p>
                <Button onClick={() => setActiveView("projects")}>
                  Browse Projects
                </Button>
              </Card>
            ) : (
              <Card className="py-20 text-center">
                <History className="h-12 w-12 text-primary mx-auto mb-4" />
                <h3 className="text-2xl font-bold mb-3">Connect Wallet</h3>
                <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                  Connect your wallet to view your contributions
                </p>
                <WalletSwitcher variant="default" size="lg" />
              </Card>
            )}
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />
      
      {/* Search & Trending Header */}
      <div className="border-b border-border/50 bg-card/30 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Search token symbol or address..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (e.target.value) setActiveView("projects");
                }}
                className="pl-10 bg-background/50 border-border/50 h-10"
              />
            </div>
            <div className="hidden md:flex items-center gap-3 flex-1 overflow-x-auto">
              <span className="text-sm font-medium text-muted-foreground shrink-0 flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-primary" />
                Trending
              </span>
              {trendingProjects.slice(0, 6).map((project, index) => (
                <button
                  key={project.id}
                  onClick={() => setActiveView("projects")}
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
              ))}
            </div>
            <a 
              href="https://explorer.gravity.xyz" 
              target="_blank" 
              rel="noopener noreferrer"
              className="hidden lg:flex items-center gap-2 text-sm text-muted-foreground hover:text-primary transition-colors shrink-0"
            >
              <img src={gravityLogo} alt="Gravity" className="h-5 w-5 rounded-full" />
              Explorer
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </div>

      {/* Announcement Banner */}
      <div className="border-b border-border/30">
        <div className="container mx-auto px-4">
          <button
            onClick={() => setShowAnnouncement(!showAnnouncement)}
            className="w-full flex items-center justify-between py-2 text-sm"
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
            <div className="pb-2 text-sm text-muted-foreground">
              Create your own tokens and token sales in seconds. All tokens are verified and published on the Gravity explorer.
            </div>
          )}
        </div>
      </div>

      {/* Main Layout with Sidebar */}
      <div className="flex-1 flex">
        {/* Sidebar */}
        <aside
          className={cn(
            "fixed left-0 top-[140px] z-40 h-[calc(100vh-140px)] transition-all duration-300 bg-card/50 backdrop-blur-sm border-r border-border/50",
            isSidebarOpen ? "w-56" : "w-0 lg:w-14"
          )}
        >
          <div className="flex flex-col h-full">
            {/* Sidebar Header */}
            <div className="p-3 border-b border-border/50 flex items-center justify-between">
              {isSidebarOpen && (
                <div className="flex items-center gap-2">
                  <Rocket className="w-5 h-5 text-primary" />
                  <span className="font-bold">Launchpad</span>
                </div>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                className={cn("h-8 w-8 p-0", !isSidebarOpen && "mx-auto")}
              >
                {isSidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </Button>
            </div>

            {/* Navigation */}
            <nav className="flex-1 p-2 space-y-1 overflow-y-auto">
              {menuItems.map((item) => {
                const Icon = item.icon;
                const isDisabled = item.comingSoon || (item.requiresWallet && !isConnected);
                
                return (
                  <button
                    key={item.id}
                    onClick={() => !isDisabled && setActiveView(item.id)}
                    disabled={isDisabled}
                    className={cn(
                      "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all relative",
                      activeView === item.id
                        ? "bg-primary text-primary-foreground"
                        : isDisabled
                        ? "opacity-50 cursor-not-allowed text-muted-foreground"
                        : "hover:bg-accent text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <Icon className="w-5 h-5 flex-shrink-0" />
                    {isSidebarOpen && (
                      <>
                        <span className="text-sm font-medium truncate flex-1 text-left">
                          {item.label}
                        </span>
                        {item.badge && item.badge > 0 && (
                          <Badge variant="secondary" className="bg-green-500/20 text-green-500 text-xs px-1.5 py-0">
                            {item.badge}
                          </Badge>
                        )}
                        {item.hot && (
                          <Flame className="h-3.5 w-3.5 text-orange-500" />
                        )}
                        {item.comingSoon && (
                          <Badge variant="secondary" className="text-[10px] px-1">Soon</Badge>
                        )}
                      </>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Sidebar Footer */}
            <div className="p-2 border-t border-border/50 space-y-1">
              <Button
                variant="ghost"
                className="w-full justify-start gap-3 h-10"
                onClick={() => (window.location.href = "/")}
              >
                <Home className="w-5 h-5 flex-shrink-0" />
                {isSidebarOpen && <span className="text-sm">Back to Home</span>}
              </Button>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main
          className={cn(
            "flex-1 transition-all duration-300",
            isSidebarOpen ? "lg:ml-56" : "lg:ml-14"
          )}
        >
          <div className="container mx-auto px-4 py-8 lg:px-8">
            {renderView()}
          </div>
        </main>

        {/* Mobile Menu Toggle */}
        <Button
          variant="outline"
          size="sm"
          className="fixed bottom-4 left-4 lg:hidden z-50 shadow-lg"
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
        >
          <Menu className="w-4 h-4" />
        </Button>
      </div>

      <Footer />
    </div>
  );
};

export default Launchpad;
