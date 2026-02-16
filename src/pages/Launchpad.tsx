import { useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useAccount } from "wagmi";
import { WalletSwitcher } from "@/components/ui/wallet-switcher";
import { cn } from "@/lib/utils";
import { Rocket, Coins, ArrowLeftRight, Users, Clock, ChevronRight, ChevronUp, ChevronDown, Search, TrendingUp, ExternalLink, Menu, X, Home, LayoutDashboard, Plus, History, Gift, Flame, Lock, Zap, Trophy, Send, Eye, Settings, AlertTriangle, CheckCircle2 } from "lucide-react";
import LaunchpadTokenDeploy from "@/components/launchpad/LaunchpadTokenDeploy";
import LaunchpadFullLaunch from "@/components/launchpad/LaunchpadFullLaunch";
import LaunchpadSwap from "@/components/launchpad/LaunchpadSwap";
import LaunchpadProjects from "@/components/launchpad/LaunchpadProjects";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { useLaunchpadStats, useLaunchpadProjects, useUserLaunchpadLaunches, useUserContributionsWithProjects, formatTimeRemaining } from "@/hooks/useLaunchpadProjects";
import { useLaunchpadEventListener } from "@/hooks/useContractEventListeners";
import { useGTokenPrice } from "@/hooks/useGTokenPrice";
import gravityLogo from "@/assets/gravity-logo.png";
type LaunchpadView = 'dashboard' | 'projects' | 'create-presale' | 'create-fairlaunch' | 'deploy' | 'swap' | 'lock' | 'airdrops' | 'my-launches' | 'my-contributions' | 'leaderboard';

// Sidebar section type
type SidebarSection = {
  id: string;
  label: string;
  icon: React.ElementType;
  badge?: string;
  hot?: boolean;
  items?: {
    id: LaunchpadView;
    label: string;
    comingSoon?: boolean;
  }[];
  action?: LaunchpadView;
  comingSoon?: boolean;
  requiresWallet?: boolean;
};
const Launchpad = () => {
  const {
    isConnected,
    address
  } = useAccount();
  const [activeView, setActiveView] = useState<LaunchpadView>('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedSections, setExpandedSections] = useState<string[]>([]);

  // Enable launchpad event listeners for real-time updates
  useLaunchpadEventListener();

  // Real data hooks
  const {
    data: stats,
    isLoading: statsLoading
  } = useLaunchpadStats();
  const {
    data: projects,
    isLoading: projectsLoading
  } = useLaunchpadProjects({
    limit: 12
  });
  const {
    usdPrice: gPrice,
    isLoading: priceLoading
  } = useGTokenPrice();
  
  // User-specific data
  const { data: myLaunches, isLoading: launchesLoading } = useUserLaunchpadLaunches(address);
  const { data: myContributions, isLoading: contributionsLoading } = useUserContributionsWithProjects(address);

  // Get trending projects (live or upcoming with most raised)
  const trendingProjects = projects?.filter(p => p.status === "live" || p.status === "upcoming")?.sort((a, b) => b.raised_amount - a.raised_amount)?.slice(0, 12) || [];
  const hasTrendingProjects = trendingProjects.length > 0;
  const hasProjects = projects && projects.length > 0;

  // Format large numbers
  const formatValue = (value: number, prefix = "") => {
    if (value >= 1_000_000_000) return `${prefix}${(value / 1_000_000_000).toFixed(1)}B`;
    if (value >= 1_000_000) return `${prefix}${(value / 1_000_000).toFixed(1)}M`;
    if (value >= 1_000) return `${prefix}${(value / 1_000).toFixed(1)}K`;
    return `${prefix}${value.toLocaleString()}`;
  };

  // Toggle section expansion
  const toggleSection = (sectionId: string) => {
    setExpandedSections(prev => prev.includes(sectionId) ? prev.filter(id => id !== sectionId) : [...prev, sectionId]);
  };

  // Sidebar sections like PinkSale
  const sidebarSections: SidebarSection[] = [{
    id: 'launchpads',
    label: 'Launchpads',
    icon: Rocket,
    hot: true,
    items: [{
      id: 'create-presale',
      label: 'Create Presale'
    }, {
      id: 'projects',
      label: 'Lumio Launch'
    }]
  }, {
    id: 'token',
    label: 'Token',
    icon: Coins,
    items: [{
      id: 'deploy',
      label: 'Create Token'
    }, {
      id: 'swap',
      label: 'Swap'
    }]
  }, {
    id: 'lock',
    label: 'Lock',
    icon: Lock,
    items: [{
      id: 'lock',
      label: 'Create Lock',
      comingSoon: true
    }]
  }, {
    id: 'airdrops',
    label: 'Airdrops',
    icon: Send,
    action: 'airdrops',
    comingSoon: true
  }, {
    id: 'leaderboard',
    label: 'Leaderboard',
    icon: Trophy,
    action: 'leaderboard',
    comingSoon: true
  }];

  // Bottom menu items
  const bottomMenuItems = [{
    id: 'my-launches' as LaunchpadView,
    label: 'My Launches',
    icon: Gift,
    requiresWallet: true
  }, {
    id: 'my-contributions' as LaunchpadView,
    label: 'My Contributions',
    icon: History,
    requiresWallet: true
  }];
  const renderView = () => {
    switch (activeView) {
      case 'dashboard':
        return <div className="space-y-8">
            {/* Hero Section */}
            <div className="grid lg:grid-cols-5 gap-8">
              {/* Left - Hero Content */}
              <div className="lg:col-span-3 flex flex-col justify-center">
                <h1 className="text-4xl md:text-5xl font-bold mb-6 leading-tight">Initiate, Deploy   <br />
                  <span className="text-primary">for You</span>
                </h1>
                <p className="text-lg text-muted-foreground mb-8 max-w-2xl leading-relaxed">Deploy token in seconds and start public sale in minutes.</p>
                <div className="flex items-center gap-4">
                  {isConnected ? <Button size="lg" className="bg-primary hover:bg-primary/90 text-primary-foreground px-8 h-12 text-base" onClick={() => setActiveView("create-presale")}>
                      Create now
                    </Button> : <WalletSwitcher variant="default" size="lg" />}
                  <Button variant="link" className="text-foreground hover:text-primary gap-1 h-12" onClick={() => setActiveView("projects")}>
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
                      � Aiming towards growth
                    </p>
                    
                    <div className="grid grid-cols-2 gap-x-6 gap-y-8">
                      <div>
                        {statsLoading ? <Skeleton className="h-10 w-24 mb-1" /> : <p className="text-3xl md:text-4xl font-bold text-primary">
                            {formatValue((stats?.totalRaised || 0) * (gPrice || 0.0045), "$")}
                          </p>}
                        <p className="text-xs text-muted-foreground mt-1">Total Liquidity Raised</p>
                      </div>
                      
                      <div>
                        {statsLoading ? <Skeleton className="h-10 w-20 mb-1" /> : <p className="text-3xl md:text-4xl font-bold text-primary">
                            {formatValue(stats?.totalProjects || 0)}
                          </p>}
                        <p className="text-xs text-muted-foreground mt-1">Total Projects</p>
                      </div>
                      
                      <div>
                        {statsLoading ? <Skeleton className="h-10 w-20 mb-1" /> : <p className="text-3xl md:text-4xl font-bold text-primary">
                            {formatValue(stats?.totalParticipants || 0)}
                          </p>}
                        <p className="text-xs text-muted-foreground mt-1">Total Participants</p>
                      </div>
                      
                      <div>
                        {statsLoading ? <Skeleton className="h-10 w-24 mb-1" /> : <p className="text-3xl md:text-4xl font-bold text-primary">
                            {stats?.liveProjects || 0}
                          </p>}
                        <p className="text-xs text-muted-foreground mt-1">Live Presales</p>
                      </div>
                    </div>

                    <div className="mt-8 pt-6 border-t border-border/50">
                      <Button variant="outline" className="w-full border-primary/30 text-primary hover:bg-primary/10" onClick={() => window.location.href = "/"}>
                        Explore Lumio Ecosystem
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>

            {/* Recent Projects Preview - Only show if there are projects */}
            {hasProjects && <div>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-bold">Recent Projects</h2>
                  <Button variant="ghost" size="sm" onClick={() => setActiveView("projects")}>
                    View All <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </div>
                <LaunchpadProjects searchQuery="" />
              </div>}
          </div>;
      case 'projects':
        return <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">Lumio Launch</h2>
              <p className="text-muted-foreground mt-1">
                Browse all token launches and presales
              </p>
            </div>
            <LaunchpadProjects searchQuery={searchQuery} />
          </div>;
      case 'create-presale':
        return <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">Create Presale</h2>
              <p className="text-muted-foreground mt-1">
                Launch a token presale with escrow protection
              </p>
            </div>
            {isConnected ? <LaunchpadFullLaunch /> : <Card className="py-20 text-center">
                <Rocket className="h-12 w-12 text-primary mx-auto mb-4" />
                <h3 className="text-2xl font-bold mb-3">Connect Wallet</h3>
                <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                  Connect your wallet to create a presale
                </p>
                <WalletSwitcher variant="default" size="lg" />
              </Card>}
          </div>;
      case 'create-fairlaunch':
        return <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">Create Fairlaunch</h2>
              <p className="text-muted-foreground mt-1">
                Launch a fair token distribution without presale
              </p>
            </div>
            {isConnected ? <Card className="py-20 text-center">
                <Zap className="h-12 w-12 text-primary mx-auto mb-4 animate-pulse" />
                <h3 className="text-2xl font-bold mb-3">Coming Soon</h3>
                <p className="text-muted-foreground max-w-md mx-auto">
                  Fairlaunch mode will be available in the next update. Use Presale for now.
                </p>
                <Button className="mt-6" onClick={() => setActiveView("create-presale")}>
                  Create Presale Instead
                </Button>
              </Card> : <Card className="py-20 text-center">
                <Zap className="h-12 w-12 text-primary mx-auto mb-4" />
                <h3 className="text-2xl font-bold mb-3">Connect Wallet</h3>
                <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                  Connect your wallet to create a fairlaunch
                </p>
                <WalletSwitcher variant="default" size="lg" />
              </Card>}
          </div>;
      case 'deploy':
        return <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">Create Token</h2>
              <p className="text-muted-foreground mt-1">
                Deploy your own ERC20 token with advanced features
              </p>
            </div>
            {isConnected ? <LaunchpadTokenDeploy /> : <Card className="py-20 text-center">
                <Coins className="h-12 w-12 text-primary mx-auto mb-4" />
                <h3 className="text-2xl font-bold mb-3">Connect Wallet</h3>
                <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                  Connect your wallet to deploy custom ERC20 tokens
                </p>
                <WalletSwitcher variant="default" size="lg" />
              </Card>}
          </div>;
      case 'swap':
        return <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">Swap</h2>
              <p className="text-muted-foreground mt-1">
                Trade tokens with slippage protection
              </p>
            </div>
            {isConnected ? <LaunchpadSwap /> : <Card className="py-20 text-center">
                <ArrowLeftRight className="h-12 w-12 text-primary mx-auto mb-4" />
                <h3 className="text-2xl font-bold mb-3">Connect Wallet</h3>
                <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                  Connect your wallet to swap tokens
                </p>
                <WalletSwitcher variant="default" size="lg" />
              </Card>}
          </div>;
      case 'lock':
        return <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">Create Lock</h2>
              <p className="text-muted-foreground mt-1">
                Lock liquidity or tokens for your project
              </p>
            </div>
            <Card className="py-20 text-center">
              <Lock className="h-12 w-12 text-primary mx-auto mb-4 animate-pulse" />
              <h3 className="text-2xl font-bold mb-3">Coming Soon</h3>
              <p className="text-muted-foreground max-w-md mx-auto">
                Token and LP locking features will be available in the next update
              </p>
            </Card>
          </div>;
      case 'airdrops':
        return <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">Airdrops</h2>
              <p className="text-muted-foreground mt-1">
                Create and manage token airdrops
              </p>
            </div>
            <Card className="py-20 text-center">
              <Send className="h-12 w-12 text-primary mx-auto mb-4 animate-pulse" />
              <h3 className="text-2xl font-bold mb-3">Coming Soon</h3>
              <p className="text-muted-foreground max-w-md mx-auto">
                Airdrop creation and distribution tools will be available soon
              </p>
            </Card>
          </div>;
      case 'leaderboard':
        return <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">Leaderboard</h2>
              <p className="text-muted-foreground mt-1">
                Top contributors and projects
              </p>
            </div>
            <Card className="py-20 text-center">
              <Trophy className="h-12 w-12 text-primary mx-auto mb-4 animate-pulse" />
              <h3 className="text-2xl font-bold mb-3">Coming Soon</h3>
              <p className="text-muted-foreground max-w-md mx-auto">
                Leaderboard rankings will be available when we have more data
              </p>
            </Card>
          </div>;
      case 'my-launches':
        return <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-3xl font-bold">My Launches</h2>
                <p className="text-muted-foreground mt-1">
                  Manage your token launches
                </p>
              </div>
              {isConnected && (
                <Button onClick={() => setActiveView("create-presale")}>
                  <Plus className="h-4 w-4 mr-2" />
                  Create Launch
                </Button>
              )}
            </div>
            {!isConnected ? (
              <Card className="py-20 text-center">
                <Gift className="h-12 w-12 text-primary mx-auto mb-4" />
                <h3 className="text-2xl font-bold mb-3">Connect Wallet</h3>
                <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                  Connect your wallet to view your launches
                </p>
                <WalletSwitcher variant="default" size="lg" />
              </Card>
            ) : launchesLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3].map((i) => (
                  <Card key={i} className="p-6 animate-pulse">
                    <div className="h-32 bg-muted rounded-lg mb-4" />
                    <div className="h-4 bg-muted rounded w-3/4 mb-2" />
                    <div className="h-3 bg-muted rounded w-1/2" />
                  </Card>
                ))}
              </div>
            ) : !myLaunches || myLaunches.length === 0 ? (
              <Card className="py-20 text-center">
                <Gift className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-xl font-bold mb-2">No Launches Yet</h3>
                <p className="text-muted-foreground mb-6">
                  You haven't created any token launches yet
                </p>
                <Button onClick={() => setActiveView("create-presale")}>
                  <Plus className="h-4 w-4 mr-2" />
                  Create Your First Launch
                </Button>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {myLaunches.map((project) => {
                  const raised = parseFloat(String((project as any).amount_raised || project.raised_amount || '0'));
                  const target = parseFloat(String((project as any).funding_goal || project.hard_cap || '1'));
                  const progress = Math.min((raised / target) * 100, 100);
                  const endTime = project.end_time ? new Date(project.end_time).getTime() : 0;
                  const isEnded = endTime < Date.now();
                  const isFunded = raised >= target;
                  
                  return (
                    <Card key={project.id} className="overflow-hidden hover:shadow-lg transition-shadow">
                      <div className="relative h-32 bg-gradient-to-br from-primary/20 to-purple-600/20">
                        {(project as any).logo_url && (
                          <img
                            src={(project as any).logo_url}
                            alt={project.token_name}
                            className="absolute inset-0 w-full h-full object-cover"
                          />
                        )}
                        <div className="absolute top-2 right-2">
                          <Badge variant={project.status === 'live' ? 'default' : project.status === 'upcoming' ? 'secondary' : 'outline'}>
                            {project.status}
                          </Badge>
                        </div>
                        {project.is_verified && (
                          <div className="absolute top-2 left-2">
                            <Badge variant="secondary" className="bg-green-500/20 text-green-400">
                              <CheckCircle2 className="h-3 w-3 mr-1" />
                              Verified
                            </Badge>
                          </div>
                        )}
                      </div>
                      <div className="p-4 space-y-4">
                        <div>
                          <h3 className="font-bold text-lg">{project.token_name}</h3>
                          <p className="text-sm text-muted-foreground">${project.token_symbol}</p>
                        </div>
                        
                        <div className="space-y-2">
                          <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Progress</span>
                            <span className="font-medium">{progress.toFixed(1)}%</span>
                          </div>
                          <Progress value={progress} className="h-2" />
                          <div className="flex justify-between text-xs text-muted-foreground">
                            <span>{raised.toFixed(2)} G</span>
                            <span>{target.toFixed(2)} G</span>
                          </div>
                        </div>
                        
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">
                            {isEnded ? (isFunded ? 'Funded!' : 'Ended') : formatTimeRemaining(String(endTime))}
                          </span>
                          <span className="text-muted-foreground">
                            {(project as any).contributors_count || project.participants_count || 0} contributors
                          </span>
                        </div>
                        
                        <div className="flex gap-2">
                          <Button asChild variant="outline" size="sm" className="flex-1">
                            <Link to={`/launchpad/project/${project.id}`}>
                              <Eye className="h-4 w-4 mr-1" />
                              View
                            </Link>
                          </Button>
                          <Button asChild variant="outline" size="sm" className="flex-1">
                            <Link to={`/launchpad/project/${project.id}`}>
                              <Settings className="h-4 w-4 mr-1" />
                              Manage
                            </Link>
                          </Button>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>;
      case 'my-contributions':
        return <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">My Contributions</h2>
              <p className="text-muted-foreground mt-1">
                Track your investments in token launches
              </p>
            </div>
            {!isConnected ? (
              <Card className="py-20 text-center">
                <History className="h-12 w-12 text-primary mx-auto mb-4" />
                <h3 className="text-2xl font-bold mb-3">Connect Wallet</h3>
                <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                  Connect your wallet to view your contributions
                </p>
                <WalletSwitcher variant="default" size="lg" />
              </Card>
            ) : contributionsLoading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <Card key={i} className="p-6 animate-pulse">
                    <div className="flex items-center gap-4">
                      <div className="h-16 w-16 bg-muted rounded-lg" />
                      <div className="flex-1">
                        <div className="h-4 bg-muted rounded w-1/4 mb-2" />
                        <div className="h-3 bg-muted rounded w-1/3" />
                      </div>
                      <div className="h-8 bg-muted rounded w-24" />
                    </div>
                  </Card>
                ))}
              </div>
            ) : !myContributions || myContributions.length === 0 ? (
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
              <div className="space-y-4">
                {myContributions.map((contribution) => {
                  const project = (contribution as any).launchpad_projects || (contribution as any).project;
                  if (!project) return null;
                  
                  const raised = parseFloat(String(project.amount_raised || project.raised_amount || '0'));
                  const target = parseFloat(String(project.funding_goal || project.hard_cap || '1'));
                  const progress = Math.min((raised / target) * 100, 100);
                  const endTime = project.end_time ? new Date(project.end_time).getTime() : 0;
                  const isEnded = endTime < Date.now();
                  const isFunded = raised >= target;
                  const contributedAmount = parseFloat(String(contribution.amount || '0'));
                  const tokensAllocated = parseFloat(String(contribution.tokens_allocated || '0'));
                  
                  return (
                    <Card key={contribution.id} className="p-4 hover:shadow-lg transition-shadow">
                      <div className="flex items-center gap-4">
                        {/* Project Logo */}
                        <div className="h-16 w-16 rounded-lg bg-gradient-to-br from-primary/20 to-purple-600/20 flex-shrink-0 overflow-hidden">
                          {project.logo_url || project.token_logo_url ? (
                            <img
                              src={project.logo_url || project.token_logo_url}
                              alt={project.token_name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-2xl font-bold text-primary">
                              {project.token_symbol?.charAt(0) || '?'}
                            </div>
                          )}
                        </div>
                        
                        {/* Project Info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="font-bold truncate">{project.token_name}</h3>
                            <Badge variant={project.status === 'live' ? 'default' : project.status === 'completed' ? 'secondary' : 'outline'}>
                              {project.status}
                            </Badge>
                            {project.is_verified && (
                              <CheckCircle2 className="h-4 w-4 text-green-500" />
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground">${project.token_symbol}</p>
                          <div className="flex items-center gap-4 mt-1 text-sm">
                            <span className="text-muted-foreground">
                              Contributed: <span className="text-foreground font-medium">{contributedAmount.toFixed(4)} G</span>
                            </span>
                            {tokensAllocated > 0 && (
                              <span className="text-muted-foreground">
                                Allocated: <span className="text-foreground font-medium">{tokensAllocated.toLocaleString()} {project.token_symbol}</span>
                              </span>
                            )}
                          </div>
                        </div>
                        
                        {/* Progress & Actions */}
                        <div className="flex flex-col items-end gap-2 text-right">
                          <div className="text-sm">
                            <span className="text-muted-foreground">{progress.toFixed(1)}% funded</span>
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {isEnded ? (isFunded ? 'Successfully Funded' : 'Not Funded') : formatTimeRemaining(String(endTime))}
                          </div>
                          <div className="flex gap-2">
                            {isEnded && isFunded && !(contribution as any).claimed && (
                              <Button size="sm" variant="default">
                                Claim Tokens
                              </Button>
                            )}
                            {isEnded && !isFunded && !contribution.refunded && (
                              <Button size="sm" variant="outline">
                                <AlertTriangle className="h-4 w-4 mr-1" />
                                Refund
                              </Button>
                            )}
                            <Button asChild size="sm" variant="outline">
                              <Link to={`/launchpad/project/${project.id}`}>
                                <Eye className="h-4 w-4" />
                              </Link>
                            </Button>
                          </div>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>;
      default:
        return null;
    }
  };
  return <div className="min-h-screen bg-background flex flex-col">
      <Navbar />
      
      {/* Search & Trending Header - Only show trending if there are projects */}
      <div className="border-b border-border/50 bg-card/30 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input type="text" placeholder="Type token symbol, address to find your launchpad" value={searchQuery} onChange={e => {
              setSearchQuery(e.target.value);
              if (e.target.value) setActiveView("projects");
            }} className="pl-10 bg-background/50 border-border/50 h-10" />
            </div>
            
            {/* Trending - Only show if there are trending projects */}
            {hasTrendingProjects && <div className="hidden md:flex items-center gap-3 flex-1 overflow-x-auto">
                <span className="text-sm font-medium text-muted-foreground shrink-0 flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-primary" />
                  Trending
                </span>
                {trendingProjects.slice(0, 6).map((project, index) => <button key={project.id} onClick={() => setActiveView("projects")} className="flex items-center gap-1.5 text-sm shrink-0 hover:text-primary transition-colors group">
                    <span className="text-muted-foreground">#{index + 1}</span>
                    <span className={cn("font-medium uppercase", project.status === "live" ? "text-green-500 group-hover:text-green-400" : "text-primary")}>
                      {project.token_symbol}
                    </span>
                    {project.status === "live" && <span className="h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse" />}
                  </button>)}
              </div>}
            
            
          </div>
        </div>
      </div>

      {/* Main Layout with Sidebar */}
      <div className="flex-1 flex">
        {/* Sidebar - PinkSale Style with Collapsible Sections */}
        <aside className={cn("fixed left-0 top-[140px] z-40 h-[calc(100vh-140px)] transition-all duration-300 bg-card/50 backdrop-blur-sm border-r border-border/50", isSidebarOpen ? "w-56" : "w-0 lg:w-14")}>
          <div className="flex flex-col h-full">
            {/* Sidebar Header */}
            <div className="p-3 border-b border-border/50 flex items-center justify-between">
              {isSidebarOpen && <div className="flex items-center gap-2">
                  
                  <span className="font-bold">Dashboard</span>
                </div>}
              <Button variant="ghost" size="sm" onClick={() => setIsSidebarOpen(!isSidebarOpen)} className={cn("h-8 w-8 p-0", !isSidebarOpen && "mx-auto")}>
                {isSidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </Button>
            </div>

            {/* Navigation with Collapsible Sections */}
            <nav className="flex-1 p-2 space-y-1 overflow-y-auto">
              {/* Dashboard - Always visible */}
              <button onClick={() => setActiveView('dashboard')} className={cn("w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all", activeView === 'dashboard' ? "bg-primary text-primary-foreground" : "hover:bg-accent text-muted-foreground hover:text-foreground")}>
                <LayoutDashboard className="w-5 h-5 flex-shrink-0" />
                {isSidebarOpen && <span className="text-sm font-medium truncate">Overview</span>}
              </button>

              {/* Collapsible Sections */}
              {sidebarSections.map(section => {
              const Icon = section.icon;
              const isExpanded = expandedSections.includes(section.id);
              const hasItems = section.items && section.items.length > 0;
              const isActiveSection = section.items?.some(item => item.id === activeView) || section.action === activeView;
              return <div key={section.id}>
                    <button onClick={() => {
                  if (hasItems) {
                    toggleSection(section.id);
                  } else if (section.action && !section.comingSoon) {
                    setActiveView(section.action);
                  }
                }} className={cn("w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all", isActiveSection && !hasItems ? "bg-primary text-primary-foreground" : isActiveSection ? "text-primary" : section.comingSoon ? "opacity-50 cursor-not-allowed text-muted-foreground" : "hover:bg-accent text-muted-foreground hover:text-foreground")}>
                      <Icon className="w-5 h-5 flex-shrink-0" />
                      {isSidebarOpen && <>
                          <span className="text-sm font-medium truncate flex-1 text-left">
                            {section.label}
                          </span>
                          {section.hot && <Badge className="bg-orange-500/20 text-orange-500 border-orange-500/30 text-[10px] px-1">
                              Hot
                            </Badge>}
                          {section.comingSoon && <Badge variant="secondary" className="text-[10px] px-1">Soon</Badge>}
                          {hasItems && <ChevronRight className={cn("h-4 w-4 transition-transform", isExpanded && "rotate-90")} />}
                        </>}
                    </button>
                    
                    {/* Sub-items */}
                    {hasItems && isExpanded && isSidebarOpen && <div className="ml-4 mt-1 space-y-0.5 border-l border-border/50 pl-3">
                        {section.items!.map(item => <button key={item.id} onClick={() => !item.comingSoon && setActiveView(item.id)} disabled={item.comingSoon} className={cn("w-full flex items-center gap-2 px-2 py-2 rounded-md text-sm transition-all", activeView === item.id ? "bg-primary/10 text-primary font-medium" : item.comingSoon ? "opacity-50 cursor-not-allowed text-muted-foreground" : "hover:bg-accent/50 text-muted-foreground hover:text-foreground")}>
                            <span className="truncate">{item.label}</span>
                            {item.comingSoon && <Badge variant="secondary" className="text-[9px] px-1 ml-auto">Soon</Badge>}
                          </button>)}
                      </div>}
                  </div>;
            })}

              {/* Divider */}
              <div className="my-3 border-t border-border/30" />

              {/* Bottom Menu Items */}
              {bottomMenuItems.map(item => {
              const Icon = item.icon;
              const isDisabled = item.requiresWallet && !isConnected;
              return <button key={item.id} onClick={() => !isDisabled && setActiveView(item.id)} disabled={isDisabled} className={cn("w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all", activeView === item.id ? "bg-primary text-primary-foreground" : isDisabled ? "opacity-50 cursor-not-allowed text-muted-foreground" : "hover:bg-accent text-muted-foreground hover:text-foreground")}>
                    <Icon className="w-5 h-5 flex-shrink-0" />
                    {isSidebarOpen && <span className="text-sm font-medium truncate">{item.label}</span>}
                  </button>;
            })}
            </nav>

            {/* Sidebar Footer */}
            <div className="p-2 border-t border-border/50 space-y-1">
              <Button variant="ghost" className="w-full justify-start gap-3 h-10" onClick={() => window.location.href = "/"}>
                <Home className="w-5 h-5 flex-shrink-0" />
                {isSidebarOpen && <span className="text-sm">Back to Home</span>}
              </Button>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className={cn("flex-1 transition-all duration-300", isSidebarOpen ? "lg:ml-56" : "lg:ml-14")}>
          <div className="container mx-auto px-4 py-8 lg:px-8">
            {renderView()}
          </div>
        </main>

        {/* Mobile Menu Toggle */}
        <Button variant="outline" size="sm" className="fixed bottom-4 left-4 lg:hidden z-50 shadow-lg" onClick={() => setIsSidebarOpen(!isSidebarOpen)}>
          <Menu className="w-4 h-4" />
        </Button>
      </div>

      <Footer />
    </div>;
};
export default Launchpad;