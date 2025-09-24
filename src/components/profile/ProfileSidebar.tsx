import { useState } from 'react';
import { useWallet } from '@/hooks/useWallet';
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