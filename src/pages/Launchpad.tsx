import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useAccount } from "wagmi";
import { WalletSwitcher } from "@/components/ui/wallet-switcher";
import { cn } from "@/lib/utils";
import { Rocket, Coins, ArrowLeftRight, Users, Clock, ChevronRight, ChevronUp, ChevronDown, Search, TrendingUp, ExternalLink, Menu, X, Home, LayoutDashboard, Plus, History, Gift, Flame, Lock, Zap, Trophy, Send, Eye, Settings, AlertTriangle, CheckCircle2, Droplets } from "lucide-react";
import LaunchpadTokenDeploy from "@/components/launchpad/LaunchpadTokenDeploy";
import LaunchpadFullLaunch from "@/components/launchpad/LaunchpadFullLaunch";
import ExternalTokenLaunch from "@/components/launchpad/ExternalTokenLaunch";
import LaunchpadSwap from "@/components/launchpad/LaunchpadSwap";
import LaunchpadProjects from "@/components/launchpad/LaunchpadProjects";
import { DegenTokenExplorer } from "@/components/launchpad/DegenTokenExplorer";
import DegenLiquidity from "@/components/launchpad/DegenLiquidity";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { useLaunchpadStats, useLaunchpadProjects, useUserLaunchpadLaunches, useUserContributionsWithProjects, formatTimeRemaining } from "@/hooks/useLaunchpadProjects";
import { useLaunchpadEventListener } from "@/hooks/useContractEventListeners";
import { useGTokenPrice } from "@/hooks/useGTokenPrice";
import gravityLogo from "@/assets/gravity-logo.png";

type LaunchpadView = 'dashboard' | 'projects' | 'create-launch' | 'launch-existing' | 'deploy' | 'swap' | 'liquidity' | 'tokens' | 'lock' | 'airdrops' | 'my-launches' | 'my-contributions' | 'leaderboard';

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
  const [searchParams] = useSearchParams();
  const initialView = (searchParams.get('view') as LaunchpadView) || 'dashboard';
  const [activeView, setActiveView] = useState<LaunchpadView>(initialView);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedSections, setExpandedSections] = useState<string[]>([]);

  const { data: stats, isLoading: statsLoading } = useLaunchpadStats();
  const { data: allProjects } = useLaunchpadProjects({ enabled: true });
  const { data: myLaunches, isLoading: launchesLoading } = useUserLaunchpadLaunches(address);
  const { data: myContributions, isLoading: contributionsLoading } = useUserContributionsWithProjects(address);
  const { usdPrice: gPrice } = useGTokenPrice();

  // Enable event listeners for real-time updates
  useLaunchpadEventListener();

  const hasProjects = allProjects && allProjects.length > 0;
  const toggleSection = (sectionId: string) => {
    setExpandedSections((prev) => prev.includes(sectionId) ? prev.filter((id) => id !== sectionId) : [...prev, sectionId]);
  };
  const formatValue = (value: number, prefix = "") => {
    if (value >= 1_000_000_000) return `${prefix}${(value / 1_000_000_000).toFixed(2)}B`;
    if (value >= 1_000_000) return `${prefix}${(value / 1_000_000).toFixed(2)}M`;
    if (value >= 1_000) return `${prefix}${(value / 1_000).toFixed(2)}K`;
    return `${prefix}${value.toLocaleString()}`;
  };

  const sidebarSections: SidebarSection[] = [{
    id: 'launchpad',
    label: 'Launchpad',
    icon: Rocket,
    badge: `${stats?.totalProjects || 0}`,
    items: [{
      id: 'create-launch',
      label: 'Create New Token'
    }, {
      id: 'launch-existing',
      label: 'Launch Existing Token'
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
    }, {
      id: 'liquidity',
      label: 'Liquidity'
    }, {
      id: 'tokens',
      label: 'Token Explorer'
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
                <h1 className="text-4xl md:text-5xl font-bold mb-6 leading-tight">Zero-Knowledge<br />
                  <span className="text-primary">Token Deployment</span>
                </h1>
                <p className="text-lg text-muted-foreground mb-8 max-w-2xl leading-relaxed">Trustless, permissionless Token Launchpad — deployed in seconds, live in minutes.</p>
                <div className="flex items-center gap-4">
                  {isConnected ? <>
                    <Button size="lg" className="bg-primary hover:bg-primary/90 text-primary-foreground px-6 h-12 text-base" onClick={() => setActiveView("create-launch")}>
                      <Rocket className="h-4 w-4 mr-2" />
                      Create New Token
                    </Button>
                    <Button size="lg" variant="outline" className="px-6 h-12 text-base" onClick={() => setActiveView("launch-existing")}>
                      <ExternalLink className="h-4 w-4 mr-2" />
                      Launch Existing Token
                    </Button>
                  </> : <WalletSwitcher variant="default" size="lg" />}
                  <Button variant="link" className="text-foreground hover:text-primary gap-1 h-12" asChild>
                    <a href="https://medium.com/@LumioMarkets/the-complete-guide-to-lumios-token-launchpad-9158badb2caf" target="_blank" rel="noopener noreferrer">
                      Learn more
                      <ChevronRight className="h-4 w-4" />
                    </a>
                  </Button>
                </div>
              </div>

              {/* Right - Stats Card */}
              <div className="lg:col-span-2">
                <Card className="bg-card/80 backdrop-blur border-border/50 shadow-xl">
                  <CardContent className="p-6">
                    <p className="text-sm text-muted-foreground mb-6 flex items-center gap-2">
                      🚀 Aiming towards growth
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
      case 'create-launch':
        return <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">Create Launch</h2>
              <p className="text-muted-foreground mt-1">
                Launch a token with presale, degen mode, IDO, ICO, TGE, or fair launch
              </p>
            </div>
            {isConnected ? <LaunchpadFullLaunch /> : <Card className="py-20 text-center">
                <Rocket className="h-12 w-12 text-primary mx-auto mb-4" />
                <h3 className="text-2xl font-bold mb-3">Connect Wallet</h3>
                <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                  Connect your wallet to create a token launch
                </p>
                <WalletSwitcher variant="default" size="lg" />
              </Card>}
          </div>;
      case 'launch-existing':
        return <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">Launch Existing Token</h2>
              <p className="text-muted-foreground mt-1">
                Create a presale, ICO, or IEO for your already-deployed ERC-20 token
              </p>
            </div>
            {isConnected ? <ExternalTokenLaunch /> : <Card className="py-20 text-center">
                <Coins className="h-12 w-12 text-primary mx-auto mb-4" />
                <h3 className="text-2xl font-bold mb-3">Connect Wallet</h3>
                <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                  Connect your wallet to launch an existing token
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
      case 'tokens':
        return <DegenTokenExplorer onNavigateToSwap={(addr) => {
            setActiveView('swap');
          }} />;
      case 'liquidity':
        return isConnected ? <DegenLiquidity /> : <Card className="py-20 text-center">
                <Droplets className="h-12 w-12 text-primary mx-auto mb-4" />
                <h3 className="text-2xl font-bold mb-3">Connect Wallet</h3>
                <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                  Connect your wallet to manage liquidity
                </p>
                <WalletSwitcher variant="default" size="lg" />
              </Card>;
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
              {isConnected




            }
            </div>
            {!isConnected ?
          <Card className="py-20 text-center">
                <Gift className="h-12 w-12 text-primary mx-auto mb-4" />
                <h3 className="text-2xl font-bold mb-3">Connect Wallet</h3>
                <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                  Connect your wallet to view your launches
                </p>
                <WalletSwitcher variant="default" size="lg" />
              </Card> :
          launchesLoading ?
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3].map((i) =>
            <Card key={i} className="p-6 animate-pulse">
                    <div className="h-32 bg-muted rounded-lg mb-4" />
                    <div className="h-4 bg-muted rounded w-3/4 mb-2" />
                    <div className="h-3 bg-muted rounded w-1/2" />
                  </Card>
            )}
              </div> :
          !myLaunches || myLaunches.length === 0 ?
          <Card className="py-20 text-center">
                <Gift className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-xl font-bold mb-2">No Launches Yet</h3>
                <p className="text-muted-foreground mb-6">
                  You haven't created any token launches yet
                </p>
                <Button onClick={() => setActiveView("create-launch")}>
                  <Plus className="h-4 w-4 mr-2" />
                  Create Your First Launch
                </Button>
              </Card> :

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {myLaunches.map((project) => {
              const raised = parseFloat(String((project as any).amount_raised || project.raised_amount || '0'));
              const target = parseFloat(String((project as any).funding_goal || project.hard_cap || '1'));
              const progress = Math.min(raised / target * 100, 100);
              const endTime = project.end_time ? new Date(project.end_time).getTime() : 0;
              const isEnded = endTime < Date.now();
              const isFunded = raised >= target;

              return (
                <Card key={project.id} className="overflow-hidden hover:shadow-lg transition-shadow">
                      <div className="relative h-32 bg-gradient-to-br from-primary/20 to-purple-600/20">
                        {(project as any).logo_url &&
                    <img
                      src={(project as any).logo_url}
                      alt={project.token_name}
                      className="absolute inset-0 w-full h-full object-cover" />

                    }
                        <div className="absolute top-2 right-2">
                          <Badge variant={project.status === 'live' ? 'default' : project.status === 'upcoming' ? 'secondary' : 'outline'}>
                            {project.status}
                          </Badge>
                        </div>
                        {project.is_verified &&
                    <div className="absolute top-2 left-2">
                            <Badge variant="secondary" className="bg-blue-500/20 text-blue-400">
                              <CheckCircle2 className="h-3 w-3 mr-1" />
                              Verified
                            </Badge>
                          </div>
                    }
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
                            {isEnded ? isFunded ? 'Funded!' : 'Ended' : formatTimeRemaining(String(endTime))}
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
                    </Card>);

            })}
              </div>
          }
          </div>;
      case 'my-contributions':
        return <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">My Contributions</h2>
              <p className="text-muted-foreground mt-1">
                Track your presale investments
              </p>
            </div>
            {!isConnected ?
          <Card className="py-20 text-center">
                <History className="h-12 w-12 text-primary mx-auto mb-4" />
                <h3 className="text-2xl font-bold mb-3">Connect Wallet</h3>
                <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                  Connect your wallet to view your contributions
                </p>
                <WalletSwitcher variant="default" size="lg" />
              </Card> :
          contributionsLoading ?
          <div className="space-y-4">
                {[1, 2, 3].map((i) =>
            <Card key={i} className="p-6 animate-pulse">
                    <div className="flex items-center gap-4">
                      <div className="h-12 w-12 rounded-full bg-muted" />
                      <div className="flex-1">
                        <div className="h-4 bg-muted rounded w-1/3 mb-2" />
                        <div className="h-3 bg-muted rounded w-1/4" />
                      </div>
                      <div className="h-8 bg-muted rounded w-24" />
                    </div>
                  </Card>
            )}
              </div> :
          !myContributions || myContributions.length === 0 ?
          <Card className="py-20 text-center">
                <History className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-xl font-bold mb-2">No Contributions Yet</h3>
                <p className="text-muted-foreground mb-6">
                  You haven't contributed to any presales yet
                </p>
                <Button onClick={() => setActiveView("projects")}>
                  Browse Projects
                </Button>
              </Card> :

          <div className="space-y-4">
                {myContributions.map((contribution) => {
              const project = contribution.project;
              return (
                <Card key={contribution.id} className="p-4 hover:shadow-md transition-shadow">
                      <div className="flex items-center gap-4">
                        <div className="h-12 w-12 rounded-xl bg-primary/20 flex items-center justify-center text-sm font-bold">
                          {project?.token_symbol?.slice(0, 2) || '??'}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="font-bold truncate">{project?.token_name || 'Unknown Project'}</h3>
                          <p className="text-sm text-muted-foreground">
                            ${project?.token_symbol || '???'} · {contribution.amount} G contributed
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-primary">{contribution.tokens_allocated.toLocaleString()} tokens</p>
                          <p className="text-xs text-muted-foreground">
                            {contribution.tokens_claimed > 0 ? `${contribution.tokens_claimed} claimed` : 'Not claimed'}
                          </p>
                        </div>
                        <Button asChild variant="outline" size="sm">
                          <Link to={`/launchpad/project/${contribution.project_id}`}>
                            <Eye className="h-4 w-4" />
                          </Link>
                        </Button>
                      </div>
                    </Card>);

            })}
              </div>
          }
          </div>;
      default:
        return null;
    }
  };

  return <div className="min-h-screen bg-background flex flex-col">
      <Navbar />
      <div className="flex flex-1">
        {/* Mobile Sidebar Toggle */}
        <Button variant="ghost" size="icon" className="fixed bottom-4 left-4 z-50 lg:hidden bg-card shadow-lg border" onClick={() => setIsSidebarOpen(!isSidebarOpen)}>
          {isSidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </Button>

        {/* Mobile Backdrop */}
        {isSidebarOpen &&
      <div
        className="fixed inset-0 bg-black/60 z-[39] lg:hidden"
        aria-hidden="true"
        onClick={() => setIsSidebarOpen(false)} />

      }

        {/* Sidebar */}
        <aside className={cn("w-56 border-r border-border/50 bg-card/50 backdrop-blur flex-shrink-0 flex flex-col transition-all duration-300 overflow-y-auto", "fixed lg:sticky top-[64px] h-[calc(100vh-64px)] z-40", isSidebarOpen ? "left-0" : "-left-56 lg:left-0")}>
          {/* Navigation */}
          <nav className="flex-1 p-3 space-y-1">
            {/* Dashboard */}
            <button onClick={() => {
            setActiveView('dashboard');
            setIsSidebarOpen(false);
          }} className={cn("w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors", activeView === 'dashboard' ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground hover:bg-muted/50")}>
              <Home className="h-4 w-4" />
              Dashboard
            </button>

            {/* Sections */}
            {sidebarSections.map((section) => <div key={section.id}>
                <button onClick={() => {
              if (section.action) {
                setActiveView(section.action);
                setIsSidebarOpen(false);
              } else {
                toggleSection(section.id);
              }
            }} className={cn("w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors", section.comingSoon && "opacity-50 cursor-not-allowed", section.action && activeView === section.action ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground hover:bg-muted/50")} disabled={section.comingSoon}>
                  <section.icon className="h-4 w-4" />
                  <span className="flex-1 text-left">{section.label}</span>
                  {section.badge && <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-5">
                      {section.badge}
                    </Badge>}
                  {section.hot && <Badge className="text-[10px] px-1.5 py-0 h-5 bg-primary/20 text-primary border-0">
                      HOT
                    </Badge>}
                  {section.comingSoon && <Badge variant="outline" className="text-[9px] px-1 py-0 h-4">
                      Soon
                    </Badge>}
                  {section.items && !section.comingSoon && (expandedSections.includes(section.id) ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />)}
                </button>
                
                {/* Sub Items */}
                {section.items && expandedSections.includes(section.id) && <div className="ml-4 mt-1 space-y-0.5 border-l border-border/50 pl-3">
                    {section.items.map((item) => <button key={item.id} onClick={() => {
                if (!item.comingSoon) {
                  setActiveView(item.id);
                  setIsSidebarOpen(false);
                }
              }} className={cn("w-full text-left px-3 py-2 rounded-md text-sm transition-colors", item.comingSoon && "opacity-50 cursor-not-allowed", activeView === item.id ? "bg-foreground text-background font-medium" : "text-muted-foreground hover:text-foreground hover:bg-muted/50")} disabled={item.comingSoon}>
                        {item.label}
                        {item.comingSoon && <Badge variant="outline" className="ml-2 text-[9px] px-1 py-0 h-4">
                            Soon
                          </Badge>}
                      </button>)}
                  </div>}
              </div>)}
          </nav>

          {/* Bottom Section */}
          <div className="p-3 border-t border-border/50 space-y-1">
            {bottomMenuItems.map((item) => <button key={item.id} onClick={() => {
            if (!item.requiresWallet || isConnected) {
              setActiveView(item.id);
              setIsSidebarOpen(false);
            }
          }} className={cn("w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors", item.requiresWallet && !isConnected && "opacity-50 cursor-not-allowed", activeView === item.id ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground hover:bg-muted/50")} disabled={item.requiresWallet && !isConnected}>
                <item.icon className="h-4 w-4" />
                {item.label}
              </button>)}
            
            {/* Wallet Status */}
            <div className="mt-3 p-3 bg-muted/30 rounded-md">
              {isConnected ? <div className="flex items-center gap-2">
                  <div className="h-2 w-2 rounded-full bg-green-500" />
                  <span className="text-xs text-muted-foreground truncate">
                    {address?.slice(0, 6)}...{address?.slice(-4)}
                  </span>
                </div> : <div className="text-center">
                  <p className="text-xs text-muted-foreground mb-2">Connect to access all features</p>
                  <WalletSwitcher variant="outline" size="sm" />
                </div>}
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 min-w-0">
          <div className="p-4 md:p-6 lg:p-8 max-w-6xl mx-auto">
            {/* Search Bar (visible in projects view) */}
            {activeView === 'projects' && <div className="mb-6 relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Search by name, symbol, or address..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-9 bg-card/50" />
              </div>}
            
            {renderView()}
          </div>
        </main>
      </div>
      <Footer />
    </div>;
};
export default Launchpad;