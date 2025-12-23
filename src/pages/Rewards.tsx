import { useState } from 'react';
import { Navbar } from '@/components/layout/navbar';
import { 
  Gift, 
  ShoppingBag, 
  ShieldCheck, 
  Crown, 
  HandMetal, 
  Users,
  Sparkles,
  Package,
  Gamepad2
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useWallet } from '@/hooks/useWallet';
import { LPClaimCard } from '@/components/leaderboard/LPClaimCard';
import { Alert, AlertDescription } from '@/components/ui/alert';

type RewardSection = 
  | 'lp-market'
  | 'private-testers'
  | 'og-reward'
  | 'welcome-reward'
  | 'ambassador';

interface RewardMenuItem {
  id: RewardSection;
  title: string;
  icon: React.ReactNode;
  description: string;
  badge?: string;
  requirement?: string;
}

export default function Rewards() {
  const [activeSection, setActiveSection] = useState<RewardSection>('lp-market');
  const { user } = useWallet();

  const menuItems: RewardMenuItem[] = [
    {
      id: 'lp-market',
      title: 'LP Market',
      icon: <ShoppingBag className="w-5 h-5" />,
      description: 'Claim bonuses, mint NFTs, and more',
      badge: 'New',
    },
    {
      id: 'private-testers',
      title: 'Private Testers',
      icon: <ShieldCheck className="w-5 h-5" />,
      description: 'Exclusive rewards for early testers',
      requirement: 'Private Tester Badge',
    },
    {
      id: 'og-reward',
      title: 'OG Rewards',
      icon: <Crown className="w-5 h-5" />,
      description: 'Benefits for OG badge holders',
      requirement: 'OG Badge Collection',
    },
    {
      id: 'welcome-reward',
      title: 'Welcome Reward',
      icon: <HandMetal className="w-5 h-5" />,
      description: 'First-time user rewards',
      requirement: 'Welcome Oath NFT',
    },
    {
      id: 'ambassador',
      title: 'Ambassador',
      icon: <Users className="w-5 h-5" />,
      description: 'Community leader benefits',
      requirement: 'Ambassador Badge',
    },
  ];

  const renderContent = () => {
    switch (activeSection) {
      case 'lp-market':
        return <LPMarketSection user={user} />;
      case 'private-testers':
        return <PrivateTestersSection />;
      case 'og-reward':
        return <OGRewardSection />;
      case 'welcome-reward':
        return <WelcomeRewardSection />;
      case 'ambassador':
        return <AmbassadorSection />;
      default:
        return <LPMarketSection user={user} />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background bg-gradient-hero" style={{ backgroundAttachment: 'fixed' }}>
      <Navbar />
      
      <div className="container mx-auto px-4 py-8">
        <div className="flex flex-col lg:flex-row gap-6">
          {/* Sidebar */}
          <aside className="lg:w-64 flex-shrink-0">
            <Card className="bg-card/50 backdrop-blur border-border/50 sticky top-24">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Gift className="w-5 h-5 text-lumio-primary" />
                  Rewards Hub
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1">
                {menuItems.map((item) => (
                  <Button
                    key={item.id}
                    variant={activeSection === item.id ? 'secondary' : 'ghost'}
                    className={cn(
                      'w-full justify-start gap-3 h-auto py-3 px-3',
                      activeSection === item.id
                        ? 'bg-lumio-primary/10 text-lumio-primary border border-lumio-primary/20'
                        : 'hover:bg-muted/50'
                    )}
                    onClick={() => setActiveSection(item.id)}
                  >
                    <div className="flex items-center gap-3 flex-1">
                      {item.icon}
                      <div className="flex flex-col items-start">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm">{item.title}</span>
                          {item.badge && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-lumio-primary/20 text-lumio-primary">
                              {item.badge}
                            </span>
                          )}
                        </div>
                        {item.requirement && (
                          <span className="text-[10px] text-muted-foreground">
                            {item.requirement}
                          </span>
                        )}
                      </div>
                    </div>
                  </Button>
                ))}
              </CardContent>
            </Card>
          </aside>

          {/* Main Content */}
          <main className="flex-1">
            {renderContent()}
          </main>
        </div>
      </div>
    </div>
  );
}

// LP Market Section
function LPMarketSection({ user }: { user: any }) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2 bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
          LP Market
        </h1>
        <p className="text-muted-foreground">
          Use your LP to claim bonuses, mint NFTs, and unlock exclusive rewards
        </p>
      </div>

      {/* LP Claim Card */}
      <LPClaimCard
        discordId={user?.discord_id || null}
        discordUsername={user?.discord_username || null}
        walletAddress={user?.wallet_address || null}
      />

      {/* Marketplace Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Mint NFTs with LP */}
        <Card className="bg-card/50 backdrop-blur border-border/50 hover:border-lumio-primary/30 transition-all group cursor-pointer">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Sparkles className="w-5 h-5 text-lumio-primary" />
              Mint with LP
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Mint exclusive collections using your LP points. Pay only the platform fee!
            </p>
            <Button className="w-full bg-gradient-to-r from-lumio-primary to-lumio-secondary hover:opacity-90">
              Explore Collections
            </Button>
          </CardContent>
        </Card>

        {/* Mystery Box */}
        <Card className="bg-card/50 backdrop-blur border-border/50 hover:border-lumio-secondary/30 transition-all group cursor-pointer">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Package className="w-5 h-5 text-lumio-secondary" />
              Mystery Box
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Purchase mystery boxes with LP and reveal random rewards after the timer!
            </p>
            <Button className="w-full bg-gradient-to-r from-lumio-secondary to-lumio-primary hover:opacity-90">
              Open Mystery Box
            </Button>
          </CardContent>
        </Card>

        {/* Russian Doll */}
        <Card className="bg-card/50 backdrop-blur border-border/50 hover:border-lumio-primary/30 transition-all group cursor-pointer">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Gift className="w-5 h-5 text-lumio-primary" />
              LP Doll
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Unlock layers of rewards with each progressive unlock. High risk, high reward!
            </p>
            <Button className="w-full bg-gradient-to-r from-lumio-primary to-lumio-secondary hover:opacity-90">
              Start Unlocking
            </Button>
          </CardContent>
        </Card>

        {/* In-Game NFT */}
        <Card className="bg-card/50 backdrop-blur border-border/50 hover:border-lumio-secondary/30 transition-all group cursor-pointer">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Gamepad2 className="w-5 h-5 text-lumio-secondary" />
              In-Game NFTs
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Purchase game-related NFTs using LP. Enhance your gameplay experience!
            </p>
            <Button className="w-full bg-gradient-to-r from-lumio-secondary to-lumio-primary hover:opacity-90">
              Browse NFTs
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// Private Testers Section
function PrivateTestersSection() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2">Private Testers Reward</h1>
        <p className="text-muted-foreground">
          Exclusive rewards for users who participated in private testing
        </p>
      </div>

      <Alert>
        <ShieldCheck className="h-4 w-4" />
        <AlertDescription>
          This section is only accessible to users with the Private Tester badge.
        </AlertDescription>
      </Alert>

      <Card className="bg-card/50 backdrop-blur border-border/50">
        <CardHeader>
          <CardTitle>Coming Soon</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">
            Rewards for private testers will be configured by administrators.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

// OG Reward Section
function OGRewardSection() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2 flex items-center gap-2">
          <Crown className="w-8 h-8 text-amber-500" />
          OG Rewards
        </h1>
        <p className="text-muted-foreground">
          Exclusive benefits for OG badge collection holders
        </p>
      </div>

      <Alert>
        <Crown className="h-4 w-4 text-amber-500" />
        <AlertDescription>
          This section is only accessible to users holding the OG Badge collection.
        </AlertDescription>
      </Alert>

      <Card className="bg-card/50 backdrop-blur border-border/50">
        <CardHeader>
          <CardTitle>Coming Soon</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">
            OG rewards will be configured by administrators.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

// Welcome Reward Section
function WelcomeRewardSection() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2 flex items-center gap-2">
          <HandMetal className="w-8 h-8 text-purple-500" />
          Welcome Reward
        </h1>
        <p className="text-muted-foreground">
          First-time user rewards for Welcome Oath NFT holders
        </p>
      </div>

      <Alert>
        <HandMetal className="h-4 w-4 text-purple-500" />
        <AlertDescription>
          This section is only accessible to users holding the Welcome Oath NFT.
        </AlertDescription>
      </Alert>

      <Card className="bg-card/50 backdrop-blur border-border/50">
        <CardHeader>
          <CardTitle>Coming Soon</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">
            Welcome rewards will be configured by administrators.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

// Ambassador Section
function AmbassadorSection() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2 flex items-center gap-2">
          <Users className="w-8 h-8 text-cyan-500" />
          Ambassador Rewards
        </h1>
        <p className="text-muted-foreground">
          Special benefits for community leaders and ambassadors
        </p>
      </div>

      <Alert>
        <Users className="h-4 w-4 text-cyan-500" />
        <AlertDescription>
          This section is only accessible to users with the Ambassador badge.
        </AlertDescription>
      </Alert>

      <Card className="bg-card/50 backdrop-blur border-border/50">
        <CardHeader>
          <CardTitle>Coming Soon</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">
            Ambassador rewards will be configured by administrators.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
