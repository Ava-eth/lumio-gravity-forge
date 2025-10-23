import { useState } from "react";
import { useWallet } from "@/hooks/useWallet";
import { useWalletBalance } from "@/hooks/useWalletBalance";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarHeader,
} from "@/components/ui/sidebar";
import { Settings, Gavel, Zap, Plus, User, Package } from "lucide-react";
import gravityLogo from "@/assets/gravity-logo.png";
interface ProfileSidebarProps {
  activeView: string;
  onViewChange: (view: string) => void;
  isOwnProfile: boolean;
}
export function ProfileSidebar({ activeView, onViewChange, isOwnProfile }: ProfileSidebarProps) {
  const { gTokenBalance, loading } = useWalletBalance();
  const menuItems = [
    {
      id: "overview",
      title: "Overview",
      icon: User,
      description: "Profile overview",
    },
    ...(isOwnProfile
      ? [
          {
            id: "contracts",
            title: "My Contracts",
            icon: Package,
            description: "Deployed NFT contracts",
          },
          {
            id: "settings",
            title: "Settings",
            icon: Settings,
            description: "Account settings",
          },
          {
            id: "create",
            title: "Create & Manage",
            icon: Plus,
            description: "Deploy collections and mint NFTs",
          },
          {
            id: "auction",
            title: "Auction",
            icon: Gavel,
            description: "Auction management",
          },
          {
            id: "verification",
            title: "Verification",
            icon: (
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="size-6">
                <path
                  fillRule="evenodd"
                  d="M8.603 3.799A4.49 4.49 0 0 1 12 2.25c1.357 0 2.573.6 3.397 1.549a4.49 4.49 0 0 1 3.498 1.307 4.491 4.491 0 0 1 1.307 3.497A4.49 4.49 0 0 1 21.75 12a4.49 4.49 0 0 1-1.549 3.397 4.491 4.491 0 0 1-1.307 3.497 4.491 4.491 0 0 1-3.497 1.307A4.49 4.49 0 0 1 12 21.75a4.49 4.49 0 0 1-3.397-1.549 4.49 4.49 0 0 1-3.498-1.306 4.491 4.491 0 0 1-1.307-3.498A4.49 4.49 0 0 1 2.25 12c0-1.357.6-2.573 1.549-3.397a4.49 4.49 0 0 1 1.307-3.497 4.49 4.49 0 0 1 3.497-1.307Zm7.007 6.387a.75.75 0 1 0-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 0 0-1.06 1.06l2.25 2.25a.75.75 0 0 0 1.14-.094l3.75-5.25Z"
                  clipRule="evenodd"
                />
              </svg>
            ),
            description: "Auction management",
          },
        ]
      : []),
  ];
  return (
    <Sidebar
      side="left"
      className="w-64 bg-sidebar border-r border-sidebar-border backdrop-blur-sm h-screen overflow-y-scroll [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
    >
      <SidebarHeader className="p-6 border-b border-sidebar-border my-[45px]">
        <div className="bg-sidebar-accent/50 rounded-xl p-4 border border-sidebar-border px-0 py-0">
          <h2 className="text-lg font-semibold text-sidebar-foreground mb-4 px-[4px]">Profile Menu</h2>
          {isOwnProfile && (
            <div className="bg-sidebar-background/80 backdrop-blur-sm p-4 rounded-lg border border-sidebar-border shadow-sm px-[5px] py-[5px]">
              <div className="flex items-center gap-3 mb-3">
                <div className="relative">
                  <img
                    src={gravityLogo}
                    alt="Gravity"
                    className="w-8 h-8 rounded-full ring-2 ring-sidebar-primary/20"
                  />
                  <div className="absolute -bottom-1 -right-1 w-3 h-3 bg-green-500 rounded-full border-2 border-sidebar-background animate-pulse"></div>
                </div>
                <div className="flex-1">
                  <div className="text-xs text-sidebar-foreground/60 mb-1">G Token Balance</div>
                  <div className="text-xl font-bold text-sidebar-primary">
                    {loading ? (
                      <div className="w-16 h-6 bg-sidebar-accent animate-pulse rounded"></div>
                    ) : (
                      `${gTokenBalance}G`
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs text-sidebar-foreground/60">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                <span>Gravity Chain Network</span>
              </div>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="bg-sidebar/50 p-3">
        <SidebarGroup>
          <SidebarGroupLabel className="text-sidebar-foreground/60 font-medium px-3 py-2 text-sm uppercase tracking-wider">
            PROFILE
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
                        ${isActive ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-lg border border-sidebar-primary/20" : "text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent border border-transparent hover:border-sidebar-border"}
                      `}
                    >
                      <div
                        className={`
                        flex items-center gap-3 relative z-10
                        ${isActive ? "text-sidebar-primary-foreground" : ""}
                      `}
                      >
                        <item.icon
                          className={`
                          w-5 h-5 transition-all duration-300
                          ${isActive ? "text-sidebar-primary-foreground scale-110" : "group-hover:scale-105"}
                        `}
                        />
                        <span className="font-medium text-sm">{item.title}</span>
                      </div>
                      {isActive && <div className="absolute inset-0 bg-sidebar-primary/20 rounded-lg blur-sm"></div>}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Bottom gradient decoration */}
        <div className="mt-auto pt-6">
          <div className="h-px bg-sidebar-border"></div>
          <div className="mt-4 text-center">
            <div className="text-xs text-sidebar-foreground/40">Powered by Gravity Chain</div>
          </div>
        </div>
      </SidebarContent>
    </Sidebar>
  );
}
