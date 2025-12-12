import { useState } from 'react';
import { useWallet } from '@/hooks/useWallet';
import { useWalletBalance } from '@/hooks/useWalletBalance';
import { useNFTPortfolioValue } from '@/hooks/useNFTPortfolioValue';
import { Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarMenu, SidebarMenuItem, SidebarMenuButton, SidebarHeader } from '@/components/ui/sidebar';
import { Settings, Gavel, Zap, Plus, User, Package, BadgeCheck, Coins, TrendingUp } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import gravityLogo from '@/assets/gravity-logo.png';
interface ProfileSidebarProps {
  activeView: string;
  onViewChange: (view: string) => void;
  isOwnProfile: boolean;
  contractsCount?: number;
  userAddress?: string;
  hasGDomain?: boolean;
  hasDiscord?: boolean;
  hasGalxePassport?: boolean;
}
export function ProfileSidebar({
  activeView,
  onViewChange,
  isOwnProfile,
  contractsCount = 0,
  userAddress,
  hasGDomain = false,
  hasDiscord = false,
  hasGalxePassport = false
}: ProfileSidebarProps) {
  const {
    gTokenBalance,
    loading
  } = useWalletBalance();

  // Get NFT portfolio value
  const { totalValue: nftPortfolioValue, nftCount, isLoading: isLoadingPortfolio } = useNFTPortfolioValue(userAddress);

  // Fetch .g domain from API if has_g_domain flag is true
  const { data: gDomainName } = useQuery({
    queryKey: ['g-domain-sidebar', userAddress, hasGDomain],
    queryFn: async () => {
      if (!userAddress || !hasGDomain) return null;
      
      try {
        const res = await fetch(
          `https://nameapi.space.id/getName?chainid=1625&address=${userAddress}`
        );
        if (!res.ok) return null;
        
        const data = await res.json();
        if (data.code === 0 && data.data?.name && data.data.name.endsWith(".g")) {
          return data.data.name;
        }
        return null;
      } catch {
        return null;
      }
    },
    enabled: !!userAddress && hasGDomain,
    staleTime: 1000 * 60 * 5, // Cache for 5 minutes
  });
  const menuItems = [{
    id: 'overview',
    title: 'Overview',
    icon: User,
    description: 'Profile overview'
  }, 
  {
    id: 'collectibles',
    title: 'Gravity Collectibles',
    icon: Package,
    description: 'My NFTs and listings from Open Marketplace'
  },
  ...(isOwnProfile ? [
    // Only show contracts if user has contracts
    ...(contractsCount > 0 ? [{
      id: 'contracts',
      title: 'My Contracts',
      icon: Package,
      description: 'Deployed NFT contracts'
    }] : []),
    // Only show ERC20 Tokens if Discord is connected
    ...(hasDiscord ? [{
      id: 'erc20',
      title: 'ERC20 Tokens',
      icon: Coins,
      description: 'Manage your ERC20 tokens'
    }] : []),
    // Only show Rewards if Galxe Passport is verified
    ...(hasGalxePassport ? [{
      id: 'commissions',
      title: 'Rewards',
      icon: Zap,
      description: 'Track your earnings'
    }] : []),
    {
    id: 'settings',
    title: 'Settings',
    icon: Settings,
    description: 'Account settings'
  }, {
    id: 'create',
    title: 'Create & Manage',
    icon: Plus,
    description: 'Deploy collections and mint NFTs'
  }, {
    id: 'auction',
    title: 'Auction',
    icon: Gavel,
    description: 'Auction management'
  }, {
    id: 'verification',
    title: 'Verification',
    icon: BadgeCheck,
    description: 'Join our Creators'
  }] : [])];
  return <Sidebar side="left" className="w-64 bg-transparent border-r border-sidebar-border/30 backdrop-blur-md h-screen overflow-y-scroll [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
      <SidebarHeader className="p-6 border-b border-sidebar-border/30 my-[45px]">
        <div className="bg-transparent rounded-xl p-4 border border-sidebar-border/30 px-0 py-0">
          <h2 className="text-lg font-semibold text-sidebar-foreground mb-4 px-[4px]">Profile Menu</h2>
          
          {/* .G Domain Display */}
          {gDomainName && (
            <div className="mb-3 px-[4px]">
              <Badge variant="secondary" className="bg-purple-500/20 text-purple-300 border-purple-500/30 text-xs">
                {gDomainName}
              </Badge>
            </div>
          )}
          
          {isOwnProfile && <div className="bg-transparent backdrop-blur-sm p-4 rounded-lg border border-sidebar-border/30 shadow-sm px-[5px] py-[5px]">
              <div className="flex items-center gap-3 mb-3">
                <div className="relative">
                  <img src={gravityLogo} alt="Gravity" className="w-8 h-8 rounded-full ring-2 ring-sidebar-primary/20" />
                   <div className="absolute -bottom-1 -right-1 w-3 h-3 bg-green-500 rounded-full border-2 border-sidebar-background animate-pulse"></div>
                </div>
                <div className="flex-1">
                  <div className="text-xs text-sidebar-foreground/60 mb-1">G Token Balance</div>
                  <div className="text-xl font-bold text-sidebar-primary">
                    {loading ? <div className="w-16 h-6 bg-sidebar-accent animate-pulse rounded"></div> : `${gTokenBalance}G`}
                  </div>
                </div>
              </div>
              
              {/* NFT Portfolio Value */}
              {(nftPortfolioValue > 0 || isLoadingPortfolio) && (
                <div className="flex items-center gap-3 mb-3 pt-2 border-t border-sidebar-border/20">
                  <div className="relative">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500/20 to-purple-500/20 flex items-center justify-center ring-2 ring-blue-500/20">
                      <TrendingUp className="w-4 h-4 text-blue-400" />
                    </div>
                  </div>
                  <div className="flex-1">
                    <div className="text-xs text-sidebar-foreground/60 mb-1">NFT Portfolio Value</div>
                    <div className="text-lg font-bold text-blue-400">
                      {isLoadingPortfolio ? (
                        <div className="w-16 h-5 bg-sidebar-accent animate-pulse rounded"></div>
                      ) : (
                        `${nftPortfolioValue.toLocaleString(undefined, { maximumFractionDigits: 2 })}G`
                      )}
                    </div>
                    {!isLoadingPortfolio && nftCount > 0 && (
                      <div className="text-xs text-sidebar-foreground/40">
                        {nftCount} NFT{nftCount !== 1 ? 's' : ''} owned
                      </div>
                    )}
                  </div>
                </div>
              )}
              
              <div className="flex items-center gap-2 text-xs text-sidebar-foreground/60">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                <span>Gravity Chain Network</span>
              </div>
            </div>}
        </div>
      </SidebarHeader>
      
      <SidebarContent className="bg-transparent p-3">
        <SidebarGroup>
          <SidebarGroupLabel className="text-sidebar-foreground/60 font-medium px-3 py-2 text-sm uppercase tracking-wider">PROFILE</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="space-y-2">
              {menuItems.map(item => {
              const isActive = activeView === item.id;
              return <SidebarMenuItem key={item.id}>
                    <SidebarMenuButton onClick={() => onViewChange(item.id)} className={`
                        group relative w-full justify-start rounded-lg transition-all duration-300 h-11 px-3
                        ${isActive ? 'bg-sidebar-primary text-sidebar-primary-foreground shadow-lg border border-sidebar-primary/20' : 'text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent border border-transparent hover:border-sidebar-border'}
                      `}>
                      <div className={`
                        flex items-center gap-3 relative z-10
                        ${isActive ? 'text-sidebar-primary-foreground' : ''}
                      `}>
                        <item.icon className={`
                          w-5 h-5 transition-all duration-300
                          ${isActive ? 'text-sidebar-primary-foreground scale-110' : 'group-hover:scale-105'}
                        `} />
                        <span className="font-medium text-sm">{item.title}</span>
                      </div>
                      {isActive && <div className="absolute inset-0 bg-sidebar-primary/20 rounded-lg blur-sm"></div>}
                    </SidebarMenuButton>
                  </SidebarMenuItem>;
            })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        
        {/* Bottom gradient decoration */}
        <div className="mt-auto pt-6">
          <div className="h-px bg-sidebar-border"></div>
          <div className="mt-4 text-center">
            <div className="text-xs text-sidebar-foreground/40">
              Powered by Gravity Chain
            </div>
          </div>
        </div>
      </SidebarContent>
    </Sidebar>;
}