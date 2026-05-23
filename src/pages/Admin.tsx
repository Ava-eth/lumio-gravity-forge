import { useState, useEffect } from 'react';
import { useAdminPrivileges } from '@/hooks/useAdminPrivileges';
import { UpcomingProjectsManager } from '@/components/admin/UpcomingProjectsManager';
import { ContractsManager } from '@/components/admin/ContractsManager';
import { AdminManager } from '@/components/admin/AdminManager';
import { PublicContractsManager } from '@/components/admin/PublicContractsManager';
import { SupportTicketsManager } from '@/components/admin/SupportTicketsManager';
import { ERC20TokensManager } from '@/components/admin/ERC20TokensManager';
import { AdminBootcamp } from '@/components/admin/AdminBootcamp';
import { AdminRewardClaims } from '@/components/admin/AdminRewardClaims';
import { AdminLPClaims } from '@/components/admin/AdminLPClaims';
import CollectionVerificationManager from '@/components/admin/CollectionVerificationManager';
import { VerificationRequestsAdmin } from '@/components/admin/VerificationRequestsAdmin';
import UserTracking from '@/components/admin/UserTracking';
import TreasuryManager from '@/components/admin/TreasuryManager';
import PlatformFeesManager from '@/components/admin/PlatformFeesManager';
import { ExternalCollectionsManager } from '@/components/admin/ExternalCollectionsManager';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { 
  Loader2, 
  Shield, 
  ShieldCheck, 
  FileText, 
  Code, 
  Users, 
  Globe, 
  BookOpen, 
  MessageCircle, 
  Mail,
  Coins, 
  CheckCircle2,
  LayoutDashboard,
  GraduationCap,
  Settings,
  BarChart3,
  Menu,
  X,
  Home,
  DollarSign,
  Wallet,
  Diamond,
  Star,
  Database,
  Ticket,
  Package
} from 'lucide-react';
import { AboutUsEditorNew } from '@/components/admin/AboutUsEditorNew';
import { LiveMintSpotlightManager } from '@/components/admin/LiveMintSpotlightManager';
import { CollectionPriorityManager } from '@/components/admin/CollectionPriorityManager';
import { CreatorPriorityManager } from '@/components/admin/CreatorPriorityManager';
import { CollectionsPriorityManager } from '@/components/admin/CollectionsPriorityManager';
import { HomepagePriorityManager } from '@/components/admin/HomepagePriorityManager';
import { HeroSlidesManager } from '@/components/admin/HeroSlidesManager';
import { AdminNFTClaims } from '@/components/admin/AdminNFTClaims';
import { AdminLPRaffleManager } from '@/components/admin/AdminLPRaffleManager';
import { AdminMysteryBoxManagerV2 } from '@/components/admin/AdminMysteryBoxManagerV2';
import { AdminRewardsManager } from '@/components/admin/AdminRewardsManager';
import { AdminMessageComposer } from '@/components/admin/AdminMessageComposer';
import { LaunchpadEscrowManager } from '@/components/admin/LaunchpadEscrowManager';
import { LaunchpadVerificationManager } from '@/components/admin/LaunchpadVerificationManager';
import { AIUsersAdmin } from '@/components/admin/AIUsersAdmin';
import { Rocket, Bot, Wrench, ArrowRightLeft } from 'lucide-react';
import { AdminContractFeesManager } from '@/components/admin/AdminContractFeesManager';
import { AdminLPMigrationManager } from '@/components/admin/AdminLPMigrationManager';
import { AdminLaunchpadV3Manager } from '@/components/admin/AdminLaunchpadV3Manager';
import { AdminQuickSwapManager } from '@/components/admin/AdminQuickSwapManager';

type AdminView = 
  | 'dashboard'
  | 'projects' 
  | 'live-mint-spotlight'
  | 'collection-priority'
  | 'homepage-priority'
  | 'hero-slides'
  | 'creator-priority'
  | 'collections-priority'
  | 'bootcamp'
  | 'claims'
  | 'lp-claims'
  | 'nft-claims'
  | 'fees'
  | 'contract-fees'
  | 'treasury'
  | 'launchpad-escrows'
  | 'launchpad-v3-admin'
  | 'quickswap-admin'
  | 'launchpad-verification'
  | 'users'
  | 'analytics'
  | 'tracking'
  | 'verification'
  | 'open-marketplace-verification'
  | 'support'
  | 'messaging'
  | 'public'
  | 'contracts'
  | 'external-collections'
  | 'tokens'
  | 'raffle'
  | 'mystery-boxes'
  | 'rewards'
  | 'ai-users'
  | 'about'
  | 'lp-migration'
  | 'settings';

export default function Admin() {
  const { isAdmin, isLoading } = useAdminPrivileges();
  const [activeView, setActiveView] = useState<AdminView>('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [dashboardStats, setDashboardStats] = useState({
    totalProjects: 0,
    activeUsers: 0,
    supportTickets: 0,
    bootcampClasses: 0,
    loading: true,
  });

  // Fetch real dashboard statistics
  useEffect(() => {
    const fetchDashboardStats = async () => {
      try {
        // Get total upcoming projects
        const { count: projectsCount } = await supabase
          .from('upcoming_projects')
          .select('*', { count: 'exact', head: true });

        // Get active users from users table
        const { count: usersCount } = await supabase
          .from('users')
          .select('*', { count: 'exact', head: true });

        // Get support tickets
        const { count: ticketsCount } = await supabase
          .from('support_tickets')
          .select('*', { count: 'exact', head: true });

        // Get bootcamp classes
        const { count: classesCount } = await supabase
          .from('bootcamp_classes')
          .select('*', { count: 'exact', head: true });

        setDashboardStats({
          totalProjects: projectsCount || 0,
          activeUsers: usersCount || 0,
          supportTickets: ticketsCount || 0,
          bootcampClasses: classesCount || 0,
          loading: false,
        });
      } catch (error) {
        console.error('Error fetching dashboard stats:', error);
        setDashboardStats(prev => ({ ...prev, loading: false }));
      }
    };

    if (isAdmin && activeView === 'dashboard') {
      fetchDashboardStats();
    }
  }, [isAdmin, activeView]);

  const menuItems = [
    { id: 'dashboard' as AdminView, label: 'Dashboard', icon: LayoutDashboard },
    { id: 'projects' as AdminView, label: 'Upcoming Projects', icon: FileText },
    { id: 'live-mint-spotlight' as AdminView, label: 'Live Mint Spotlight', icon: Star },
    { id: 'collection-priority' as AdminView, label: 'Live Collections Priority', icon: BarChart3 },
    { id: 'homepage-priority' as AdminView, label: 'Homepage Priority', icon: Home },
    { id: 'hero-slides' as AdminView, label: 'Hero Carousel Slides', icon: LayoutDashboard },
    { id: 'creator-priority' as AdminView, label: 'Creator Priority', icon: Users },
    { id: 'collections-priority' as AdminView, label: 'Collections Priority', icon: Diamond },
    { id: 'bootcamp' as AdminView, label: 'Bootcamp', icon: GraduationCap },
    { id: 'claims' as AdminView, label: 'Reward Claims', icon: Coins },
    { id: 'lp-claims' as AdminView, label: 'LP Claims', icon: Diamond },
    { id: 'nft-claims' as AdminView, label: 'NFT Holder Bonus', icon: Star },
    { id: 'fees' as AdminView, label: 'Platform Fees', icon: DollarSign },
    { id: 'contract-fees' as AdminView, label: 'Contract Fees', icon: Wrench },
    { id: 'treasury' as AdminView, label: 'Treasury', icon: Wallet },
    { id: 'launchpad-escrows' as AdminView, label: 'Launchpad Escrows', icon: Rocket },
    { id: 'launchpad-v3-admin' as AdminView, label: 'Launchpad V3 Admin', icon: Wrench },
    { id: 'quickswap-admin' as AdminView, label: 'QuickSwap Admin', icon: ArrowRightLeft },
    { id: 'launchpad-verification' as AdminView, label: 'Launchpad Verify', icon: Shield },
    { id: 'users' as AdminView, label: 'Users & Admins', icon: Users },
    { id: 'tracking' as AdminView, label: 'User Tracking', icon: BarChart3 },
    { id: 'verification' as AdminView, label: 'Lumio Verification', icon: CheckCircle2 },
    { id: 'open-marketplace-verification' as AdminView, label: 'Open Market Verify', icon: Shield },
    { id: 'support' as AdminView, label: 'Support Tickets', icon: MessageCircle },
    { id: 'messaging' as AdminView, label: 'Send Message', icon: Mail },
    { id: 'public' as AdminView, label: 'Public Contracts', icon: Globe },
    { id: 'external-collections' as AdminView, label: 'External Collections', icon: Database },
    { id: 'tokens' as AdminView, label: 'ERC20 Tokens', icon: Coins },
    { id: 'raffle' as AdminView, label: 'LP Raffle', icon: Ticket },
    { id: 'mystery-boxes' as AdminView, label: 'Mystery Boxes', icon: Package },
    { id: 'rewards' as AdminView, label: 'Rewards Manager', icon: Coins },
    { id: 'lp-migration' as AdminView, label: 'LP Migration', icon: ArrowRightLeft },
    { id: 'ai-users' as AdminView, label: 'AI Users', icon: Bot },
    { id: 'about' as AdminView, label: 'About Us', icon: BookOpen },
    { id: 'contracts' as AdminView, label: 'Contracts', icon: Code },
    { id: 'settings' as AdminView, label: 'Settings', icon: Settings },
  ];

  const renderView = () => {
    switch (activeView) {
      case 'dashboard':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">Dashboard</h2>
              <p className="text-muted-foreground mt-1">
                Welcome to the admin control center
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">
                        Total Projects
                      </p>
                      <p className="text-2xl font-bold mt-2">
                        {dashboardStats.loading ? '...' : dashboardStats.totalProjects}
                      </p>
                    </div>
                    <FileText className="w-8 h-8 text-muted-foreground" />
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">
                        Active Users
                      </p>
                      <p className="text-2xl font-bold mt-2">
                        {dashboardStats.loading ? '...' : dashboardStats.activeUsers.toLocaleString()}
                      </p>
                    </div>
                    <Users className="w-8 h-8 text-muted-foreground" />
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">
                        Support Tickets
                      </p>
                      <p className="text-2xl font-bold mt-2">
                        {dashboardStats.loading ? '...' : dashboardStats.supportTickets}
                      </p>
                    </div>
                    <MessageCircle className="w-8 h-8 text-muted-foreground" />
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">
                        Bootcamp Classes
                      </p>
                      <p className="text-2xl font-bold mt-2">
                        {dashboardStats.loading ? '...' : dashboardStats.bootcampClasses}
                      </p>
                    </div>
                    <GraduationCap className="w-8 h-8 text-muted-foreground" />
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        );
      case 'projects':
        return <UpcomingProjectsManager />;
      case 'live-mint-spotlight':
        return <LiveMintSpotlightManager />;
      case 'collection-priority':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">Live Collections Priority</h2>
              <p className="text-muted-foreground mt-1">
                Control the display order of collections on the Live page. Lumio official collections should have priority 1000+.
              </p>
            </div>
            <CollectionPriorityManager />
          </div>
        );
      case 'creator-priority':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">Creator Priority</h2>
              <p className="text-muted-foreground mt-1">
                Control the display order of creators on the Creators page. Official creators should have priority 1000+.
              </p>
            </div>
            <CreatorPriorityManager />
          </div>
        );
      case 'homepage-priority':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">Homepage Collections Priority</h2>
              <p className="text-muted-foreground mt-1">
                Control the display order of collections on the homepage (New Collections, Hot Collections).
                This includes <strong>both Lumio Factory and External Gravity collections</strong>.
              </p>
            </div>
            <HomepagePriorityManager />
          </div>
        );
      case 'hero-slides':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">Hero Carousel Slides</h2>
              <p className="text-muted-foreground mt-1">
                Manage homepage hero carousel slides. Create events, adverts, or showcase collections without requiring collection linking.
              </p>
            </div>
            <HeroSlidesManager />
          </div>
        );
      case 'collections-priority':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">Collections Marketplace Priority</h2>
              <p className="text-muted-foreground mt-1">
                Control the display order of collections on the Collections marketplace page. Official collections should have priority 1000+.
              </p>
            </div>
            <CollectionsPriorityManager />
          </div>
        );
      case 'bootcamp':
        return <AdminBootcamp />;
      case 'claims':
        return <AdminRewardClaims />;
      case 'lp-claims':
        return <AdminLPClaims />;
      case 'nft-claims':
        return <AdminNFTClaims />;
      case 'fees':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">Platform Fees</h2>
              <p className="text-muted-foreground mt-1">
                Track all platform fees collected from marketplace sales, mints, and deployments
              </p>
            </div>
            <PlatformFeesManager />
          </div>
        );
      case 'contract-fees':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">Contract Fee Management</h2>
              <p className="text-muted-foreground mt-1">
                Set on-chain fees for NFT Factory and Launchpad contracts across all chains
              </p>
            </div>
            <AdminContractFeesManager />
          </div>
        );
      case 'treasury':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">Treasury Management</h2>
              <p className="text-muted-foreground mt-1">
                View on-chain balances and withdraw accumulated platform fees
              </p>
            </div>
            <TreasuryManager />
          </div>
        );
      case 'launchpad-escrows':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">Launchpad Escrows</h2>
              <p className="text-muted-foreground mt-1">
                Manage escrow wallets for launchpad projects. Each project has its own escrow holding tokens and G.
              </p>
              <div className="mt-3 p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-md text-sm">
                <p className="text-yellow-600 dark:text-yellow-400">
                  <strong>Warning:</strong> Admin withdrawal should only be used for emergency fund recovery.
                  Project creators can withdraw their funds through the normal flow.
                </p>
              </div>
            </div>
            <LaunchpadEscrowManager />
          </div>
        );
      case 'launchpad-verification':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">Launchpad Verification</h2>
              <p className="text-muted-foreground mt-1">
                Verify and feature launchpad projects. Verified projects get a badge and featured projects appear prominently.
              </p>
            </div>
            <LaunchpadVerificationManager />
          </div>
        );
      case 'launchpad-v3-admin':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">Launchpad V3 Admin</h2>
              <p className="text-muted-foreground mt-1">
                Manage LaunchpadFactoryV3: fees, treasury, duration, QuickSwap router, escrow withdrawals, and external token verification on Gravity & Monad.
              </p>
            </div>
            <AdminLaunchpadV3Manager />
          </div>
        );
      case 'quickswap-admin':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">QuickSwap Admin</h2>
              <p className="text-muted-foreground mt-1">
                Curate QuickSwap AMM: allowed stablecoins, listing admins, swap fees, treasury, and live token-price tracker per pair.
              </p>
              <div className="mt-3 p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-md text-sm">
                <p className="text-yellow-600 dark:text-yellow-400">
                  <strong>Security:</strong> Only whitelisted listing admins can create pairs. Pause halts all trading instantly. Confirm destructive actions before submitting.
                </p>
              </div>
            </div>
            <AdminQuickSwapManager />
          </div>
        );
      case 'users':
        return <AdminManager />;
      case 'tracking':
        return <UserTracking />;
      case 'verification':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">Lumio Marketplace Verification</h2>
              <p className="text-muted-foreground mt-1">
                Verify Lumio factory collections for the main marketplace
              </p>
            </div>
            <CollectionVerificationManager />
          </div>
        );
      case 'open-marketplace-verification':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">Open Marketplace Verification</h2>
              <p className="text-muted-foreground mt-1">
                Review and approve verification requests for <strong>external NFT collections</strong> on the Open Marketplace
              </p>
              <div className="mt-3 p-3 bg-blue-500/10 border border-blue-500/20 rounded-md text-sm">
                <p className="text-blue-600 dark:text-blue-400">
                  <strong>Note:</strong> This is separate from the main Lumio Marketplace verification. 
                  The Open Marketplace allows users to list NFTs from any external collection (not created through Lumio factory).
                </p>
              </div>
            </div>
            <VerificationRequestsAdmin />
          </div>
        );
      case 'support':
        return <SupportTicketsManager />;
      case 'messaging':
        return <AdminMessageComposer />;
      case 'public':
        return <PublicContractsManager />;
      case 'external-collections':
        return <ExternalCollectionsManager />;
      case 'contracts':
        return <ContractsManager />;
      case 'tokens':
        return <ERC20TokensManager />;
      case 'raffle':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">LP Raffle System</h2>
              <p className="text-muted-foreground mt-1">
                Create fast raffles • Users spend LP for tickets • Win G tokens
              </p>
            </div>
            <AdminLPRaffleManager />
          </div>
        );
      case 'mystery-boxes':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">Mystery Box Management</h2>
              <p className="text-muted-foreground mt-1">
                Shared reward pool • Configure boxes and link rewards with drop weights
              </p>
            </div>
            <AdminMysteryBoxManagerV2 />
          </div>
        );
      case 'rewards':
        return <AdminRewardsManager />;
      case 'lp-migration':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold">LP Migration</h2>
              <p className="text-muted-foreground mt-1">
                Configure LP-to-Token migration. Set presale gate, contract addresses, and exchange rate.
              </p>
            </div>
            <AdminLPMigrationManager />
          </div>
        );
      case 'ai-users':
        return <AIUsersAdmin />;
      case 'about':
        return <AboutUsEditorNew />;
      case 'settings':
        return (
          <div>
            <h2 className="text-3xl font-bold mb-4">Settings</h2>
            <p className="text-muted-foreground">
              Platform configuration and preferences
            </p>
          </div>
        );
      default:
        return null;
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="p-8 text-center">
            <Shield className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
            <h1 className="text-2xl font-bold mb-2">Access Denied</h1>
            <p className="text-muted-foreground">
              You need administrator privileges to access this page.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex">
      {/* Sidebar */}
      <aside
        className={cn(
          'fixed left-0 top-0 z-40 h-screen transition-all duration-300 bg-card border-r',
          isSidebarOpen ? 'w-64' : 'w-0 lg:w-16'
        )}
      >
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="p-4 border-b flex items-center justify-between">
            {isSidebarOpen && (
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-6 h-6 text-primary" />
                <span className="font-bold text-lg">Admin</span>
              </div>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className={cn(!isSidebarOpen && 'mx-auto')}
            >
              {isSidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </Button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 p-2 space-y-1 overflow-y-auto">
            {menuItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveView(item.id)}
                  className={cn(
                    'w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors',
                    activeView === item.id
                      ? 'bg-primary text-primary-foreground'
                      : 'hover:bg-accent text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Icon className="w-5 h-5 flex-shrink-0" />
                  {isSidebarOpen && (
                    <span className="text-sm font-medium truncate">
                      {item.label}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Footer */}
          <div className="p-2 border-t">
            <Button
              variant="ghost"
              className="w-full justify-start gap-3"
              onClick={() => (window.location.href = '/')}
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
          'flex-1 transition-all duration-300',
          isSidebarOpen ? 'lg:ml-64' : 'lg:ml-16'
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
  );
}
