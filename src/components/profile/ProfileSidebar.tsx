import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWallet } from '@/hooks/useWallet';
import { useWalletBalance } from '@/hooks/useWalletBalance';
import { Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarMenu, SidebarMenuItem, SidebarMenuButton, SidebarHeader } from '@/components/ui/sidebar';
import { Settings, Gavel, Plus, User, Package, BadgeCheck, Coins } from 'lucide-react';
import gravityLogo from '@/assets/gravity-logo.png';
import monadLogo from '@/assets/monad-logo.png';
import { useAccount } from 'wagmi';
import { monadChain } from '@/config/chains';
interface ProfileSidebarProps {
  activeView: string;
  onViewChange: (view: string) => void;
  isOwnProfile: boolean;
  contractsCount?: number;
  userAddress?: string;
  hasDiscord?: boolean;
  hasGalxePassport?: boolean;
}
export function ProfileSidebar({
  activeView,
  onViewChange,
  isOwnProfile,
  contractsCount = 0,
  userAddress,
  hasDiscord = false,
  hasGalxePassport = false
}: ProfileSidebarProps) {
  const navigate = useNavigate();
  const { chain } = useAccount();
  const {
    gTokenBalance,
    currencySymbol,
    loading
  } = useWalletBalance();
  const isMonad = chain?.id === monadChain.id;
  const networkLogo = isMonad ? monadLogo : gravityLogo;
  const networkName = isMonad ? 'Monad Network' : 'Gravity Chain Network';

  const menuItems = [{
    id: 'overview',
    title: 'Overview',
    icon: User,
    description: 'Profile overview'
  }, 
  ...(isOwnProfile ? [
    {
      id: 'contracts',
      title: 'My Contracts',
      icon: Package,
      description: 'Deployed NFT contracts'
    },
    // Only show ERC20 Tokens if Discord is connected
    ...(hasDiscord ? [{
      id: 'erc20',
      title: 'ERC20 Tokens',
      icon: Coins,
      description: 'Manage your ERC20 tokens'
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
  return <Sidebar side="left" className="w-56 bg-transparent border-r border-sidebar-border/30 backdrop-blur-md h-screen overflow-y-scroll [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
      <SidebarHeader className="p-4 mt-[45px]">
        <div className="bg-transparent rounded-xl">
          {isOwnProfile && <div className="bg-transparent backdrop-blur-sm p-3 rounded-lg border border-sidebar-border/30 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="relative shrink-0">
                  <img src={gravityLogo} alt="Network" className="w-8 h-8 rounded-full ring-2 ring-sidebar-primary/20" />
                   <div className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-green-500 rounded-full border-2 border-sidebar-background animate-pulse"></div>
                </div>
                <div>
                  <div className="text-[11px] text-white/50 leading-tight">{currencySymbol} Balance</div>
                  <div className="text-lg font-bold text-white leading-tight">
                    {loading ? <div className="w-14 h-5 bg-sidebar-accent animate-pulse rounded"></div> : `${gTokenBalance} ${currencySymbol}`}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-[10px] text-white/40 mt-2 pt-2 border-t border-sidebar-border/20">
                <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></div>
                <span>{currencySymbol === 'MON' ? 'Monad Network' : 'Gravity Chain Network'}</span>
              </div>
            </div>}
        </div>
      </SidebarHeader>
      
      <SidebarContent className="bg-transparent p-2">
        <SidebarGroup>
          <SidebarGroupLabel className="text-white/60 font-medium px-2 py-1.5 text-[10px] uppercase tracking-wider">PROFILE</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="space-y-1">
              {menuItems.map(item => {
              const isActive = activeView === item.id;
              
              // Handle navigation - use dedicated routes for own profile sections
              const handleClick = () => {
                if (isOwnProfile && item.id !== 'overview') {
                  // Navigate to dedicated route like /settings, /contracts, etc.
                  navigate(`/${item.id}`);
                } else if (item.id === 'overview') {
                  // Navigate to profile root
                  navigate(userAddress ? `/profile/${userAddress}` : '/profile');
                } else {
                  // For viewing other profiles, just update view state
                  onViewChange(item.id);
                }
              };
              
              return <SidebarMenuItem key={item.id}>
                    <SidebarMenuButton onClick={handleClick} className={`
                        group relative w-full justify-start rounded-none transition-all duration-200 h-8 px-2 bg-transparent border-none
                        ${isActive ? 'text-white font-bold' : 'text-white/70 hover:text-white font-normal'}
                      `}>
                      <div className={`
                        flex items-center gap-2 relative z-10
                        ${isActive ? 'border-b-2 border-white pb-0.5' : ''}
                      `}>
                        <item.icon className="w-4 h-4" />
                        <span className="text-xs">{item.title}</span>
                      </div>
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
            <div className="text-xs text-white/40">
              Powered by Gravity Chain
            </div>
          </div>
        </div>
      </SidebarContent>
    </Sidebar>;
}
