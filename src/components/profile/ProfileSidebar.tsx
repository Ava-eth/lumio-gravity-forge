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
import { Settings, Gavel, Zap, Plus, User } from 'lucide-react';

interface ProfileSidebarProps {
  activeView: string;
  onViewChange: (view: string) => void;
  isOwnProfile: boolean;
}

export function ProfileSidebar({ activeView, onViewChange, isOwnProfile }: ProfileSidebarProps) {
  const { gTokenBalance, ethBalance, loading } = useWalletBalance();
  const menuItems = [
    {
      id: 'overview',
      title: 'Overview',
      icon: User,
      description: 'Profile overview'
    },
    ...(isOwnProfile ? [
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
    <Sidebar side="left" className="w-64">
      <SidebarHeader className="p-4">
        <h2 className="text-lg font-semibold">Profile Menu</h2>
        {isOwnProfile && (
          <div className="mt-3 space-y-2">
            <div className="bg-muted/50 p-3 rounded-lg">
              <div className="text-xs text-muted-foreground">G Token Balance</div>
              <div className="text-lg font-bold text-primary">
                {loading ? '...' : `${gTokenBalance}G`}
              </div>
            </div>
            <div className="bg-muted/50 p-3 rounded-lg">
              <div className="text-xs text-muted-foreground">ETH Balance</div>
              <div className="text-sm font-medium">
                {loading ? '...' : `${ethBalance} ETH`}
              </div>
            </div>
          </div>
        )}
      </SidebarHeader>
      
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {menuItems.map((item) => (
                <SidebarMenuItem key={item.id}>
                  <SidebarMenuButton
                    isActive={activeView === item.id}
                    onClick={() => onViewChange(item.id)}
                    tooltip={item.description}
                  >
                    <item.icon className="w-4 h-4" />
                    <span>{item.title}</span>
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