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
    <Sidebar 
      side="left" 
      className="w-64 bg-gradient-to-b from-background via-background/95 to-background/90 border-r border-border/50 backdrop-blur-sm"
    >
      <SidebarHeader className="p-6 border-b border-border/30">
        <div className="bg-gradient-to-r from-primary/20 via-primary/10 to-secondary/20 rounded-xl p-4 border border-border/20">
          <h2 className="text-lg font-semibold text-foreground mb-4">Profile Menu</h2>
          {isOwnProfile && (
            <div className="bg-card/80 backdrop-blur-sm p-4 rounded-lg border border-border/20 shadow-sm">
              <div className="flex items-center gap-3 mb-3">
                <div className="relative">
                  <img 
                    src={gravityLogo} 
                    alt="Gravity" 
                    className="w-8 h-8 rounded-full ring-2 ring-primary/20"
                  />
                  <div className="absolute -bottom-1 -right-1 w-3 h-3 bg-green-500 rounded-full border-2 border-background animate-pulse"></div>
                </div>
                <div className="flex-1">
                  <div className="text-xs text-muted-foreground mb-1">G Token Balance</div>
                  <div className="text-xl font-bold bg-gradient-to-r from-primary via-primary/80 to-secondary bg-clip-text text-transparent">
                    {loading ? (
                      <div className="w-16 h-6 bg-muted animate-pulse rounded"></div>
                    ) : (
                      `${gTokenBalance}G`
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                <span>Gravity Chain Network</span>
              </div>
            </div>
          )}
        </div>
      </SidebarHeader>
      
      <SidebarContent className="bg-gradient-to-b from-transparent to-background/50 p-3">
        <SidebarGroup>
          <SidebarGroupLabel className="text-muted-foreground font-medium px-3 py-2 text-sm uppercase tracking-wider">
            Navigation
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="space-y-2">
              {menuItems.map((item) => {
                const isActive = activeView === item.id;
                return (
                  <SidebarMenuItem key={item.id}>
                    <SidebarMenuButton
                      onClick={() => onViewChange(item.id)}
                      className={`
                        group relative w-full justify-start rounded-lg transition-all duration-300 h-11 px-3
                        ${isActive 
                          ? 'bg-gradient-to-r from-primary to-secondary text-primary-foreground shadow-lg shadow-primary/25 border border-primary/20' 
                          : 'text-muted-foreground hover:text-foreground hover:bg-accent/50 border border-transparent hover:border-border/50'
                        }
                      `}
                    >
                      <div className={`
                        flex items-center gap-3 relative z-10
                        ${isActive ? 'text-white' : ''}
                      `}>
                        <item.icon className={`
                          w-5 h-5 transition-all duration-300
                          ${isActive ? 'text-white scale-110' : 'group-hover:scale-105'}
                        `} />
                        <span className="font-medium text-sm">{item.title}</span>
                      </div>
                      {isActive && (
                        <div className="absolute inset-0 bg-gradient-to-r from-primary/20 to-secondary/20 rounded-lg blur-sm"></div>
                      )}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        
        {/* Bottom gradient decoration */}
        <div className="mt-auto pt-6">
          <div className="h-px bg-gradient-to-r from-transparent via-border to-transparent"></div>
          <div className="mt-4 text-center">
            <div className="text-xs text-muted-foreground/60">
              Powered by Gravity Chain
            </div>
          </div>
        </div>
      </SidebarContent>
    </Sidebar>
  );
}