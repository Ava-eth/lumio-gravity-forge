import { useState } from 'react';
import { useWallet } from '@/hooks/useWallet';
import { useWalletBalance } from '@/hooks/useWalletBalance';
import { 
  Sidebar, 
  SidebarContent, 
  SidebarGroup, 
  SidebarGroupContent, 
  SidebarGroupLabel,
  SidebarMenu, 
  SidebarMenuItem, 
  SidebarMenuButton,
  SidebarHeader
} from '@/components/ui/sidebar';
import { Settings, Gavel, Zap, Plus, User, Package } from 'lucide-react';
import gravityLogo from '@/assets/gravity-logo.png';

interface ProfileSidebarProps {
  activeView: string;
  onViewChange: (view: string) => void;
  isOwnProfile: boolean;
}

export function ProfileSidebar({ activeView, onViewChange, isOwnProfile }: ProfileSidebarProps) {
  const { gTokenBalance, loading } = useWalletBalance();
  const menuItems = [
    {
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
      {
        id: 'settings',
        title: 'Settings',
        icon: Settings,
        description: 'Account settings'
      },
      {
        id: 'create',
        title: 'Create NFT',
        icon: Plus,
        description: 'Create new NFT'
      },
      {
        id: 'live-mint',
        title: 'Live Mint',
        icon: Zap,
        description: 'Mint from existing contracts'
      },
      {
        id: 'auction',
        title: 'Auction',
        icon: Gavel,
        description: 'Auction management'
      }
    ] : [])
  ];

  return (
    <Sidebar side="left" className="w-64 bg-lumio-surface border-r border-border/40">
      <SidebarHeader className="p-6 border-b border-border/40 bg-gradient-to-r from-lumio-primary/10 to-lumio-secondary/10">
        <h2 className="text-lg font-semibold text-foreground">Profile Menu</h2>
        {isOwnProfile && (
          <div className="mt-4">
            <div className="bg-lumio-surface/80 backdrop-blur-sm p-4 rounded-xl border border-border/20 shadow-lg">
              <div className="flex items-center gap-3 mb-2">
                <img 
                  src={gravityLogo} 
                  alt="Gravity" 
                  className="w-6 h-6 rounded-full"
                />
                <div>
                  <div className="text-xs text-muted-foreground">G Token Balance</div>
                  <div className="text-lg font-bold bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
                    {loading ? '...' : `${gTokenBalance}G`}
                  </div>
                </div>
              </div>
              <div className="text-xs text-muted-foreground/80 flex items-center gap-1">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                Gravity Chain Network
              </div>
            </div>
          </div>
        )}
      </SidebarHeader>
      
      <SidebarContent className="bg-lumio-surface/50">
        <SidebarGroup>
          <SidebarGroupLabel className="text-muted-foreground font-medium px-6 py-2">Navigation</SidebarGroupLabel>
          <SidebarGroupContent className="px-3"
>
            <SidebarMenu className="space-y-1">
              {menuItems.map((item) => (
                <SidebarMenuItem key={item.id}>
                  <SidebarMenuButton
                    isActive={activeView === item.id}
                    onClick={() => onViewChange(item.id)}
                    tooltip={item.description}
                    className={`
                      w-full justify-start rounded-xl transition-all duration-200 
                      ${activeView === item.id 
                        ? 'bg-gradient-to-r from-lumio-primary to-lumio-secondary text-white shadow-lg' 
                        : 'hover:bg-lumio-surface-hover text-foreground hover:text-lumio-primary'
                      }
                    `}
                  >
                    <item.icon className="w-5 h-5" />
                    <span className="font-medium">{item.title}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}