import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { CopyableAddress } from "@/components/ui/copyable-address";
import { WalletSwitcher } from "@/components/ui/wallet-switcher";
import { NetworkSwitcher } from "@/components/ui/network-switcher";
import { useWallet } from "@/hooks/useWallet";
import { useAdminPrivileges } from "@/hooks/useAdminPrivileges";
import { useSearch } from "@/hooks/useSearch";
import { 
  Menu, 
  Search, 
  UserIcon, 
  ShieldCheck, 
  Activity, 
  LogOut,
  Home,
  Users,
  Grid,
  Plus,
  Rocket,
  GraduationCap,
  Trophy,
  ArrowDownUp,
  Gift,
  Bot,
  Gamepad2,
  BookOpen,
  Settings
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import lumioLogo from "@/assets/lumio-ai-logo.svg";
import rewardBox from "@/assets/reward-box.png";

export function MobileMenu() {
  const [open, setOpen] = useState(false);
  const { isConnected, user, disconnectWallet } = useWallet();
  const { isAdmin } = useAdminPrivileges();
  const { query, setQuery } = useSearch();
  const navigate = useNavigate();

  const handleNavigate = (path: string) => {
    navigate(path);
    setOpen(false);
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button 
          variant="ghost" 
          size="icon" 
          className="md:hidden h-10 w-10 hover:bg-lumio-surface"
          aria-label="Open menu"
        >
          <Menu className="h-6 w-6" strokeWidth={2.5} />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-[300px] sm:w-[400px] bg-background border-border overflow-y-auto max-h-screen">
        <SheetHeader>
          <SheetTitle>Menu</SheetTitle>
        </SheetHeader>
        
        <div className="mt-6 space-y-6 pb-8">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
            <Input 
              placeholder="Search..." 
              className="pl-10" 
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          {/* User Profile Section */}
          {isConnected && user && (
            <div className="p-4 rounded-lg bg-muted/50 space-y-3">
              <div className="flex items-center gap-3">
                <Avatar className="h-12 w-12 border-2 border-primary">
                  <AvatarImage src={user.avatar_url} />
                  <AvatarFallback className="bg-gradient-to-r from-primary to-secondary text-primary-foreground">
                    {user.display_name?.[0] || 'U'}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">
                    {user.display_name}
                  </p>
                  <CopyableAddress 
                    address={user.wallet_address || ''} 
                    isVerified={user.is_verified_creator}
                    className="text-xs"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Navigation Links */}
          <nav className="space-y-2">
            <Button
              variant="ghost"
              className="w-full justify-start"
              onClick={() => handleNavigate('/')}
            >
              <Home className="w-4 h-4 mr-3" />
              Home
            </Button>

            <Button
              variant="ghost"
              className="w-full justify-start"
              onClick={() => handleNavigate('/collections')}
            >
              <Grid className="w-4 h-4 mr-3" />
              Collections
            </Button>

            <Button
              variant="ghost"
              className="w-full justify-start pl-8 text-muted-foreground"
              onClick={() => handleNavigate('/live')}
            >
              <Rocket className="w-4 h-4 mr-3" />
              Live
            </Button>

            <Button
              variant="ghost"
              className="w-full justify-start pl-8 text-muted-foreground"
              onClick={() => handleNavigate('/creators')}
            >
              <Users className="w-4 h-4 mr-3" />
              Creators
            </Button>

            <Button
              variant="ghost"
              className="w-full justify-start"
              onClick={() => handleNavigate('/swap')}
            >
              <ArrowDownUp className="w-4 h-4 mr-3" />
              Bridge
            </Button>

            <Button
              variant="ghost"
              className="w-full justify-start"
              onClick={() => handleNavigate('/launchpad')}
            >
              <Rocket className="w-4 h-4 mr-3" />
              Launchpad
            </Button>

            <Button
              variant="ghost"
              className="w-full justify-start font-semibold text-lumio-primary"
              onClick={() => handleNavigate('/launchpad?view=deploy')}
            >
              <Plus className="w-4 h-4 mr-3" />
              Create Token
            </Button>

            <Button
              variant="ghost"
              className="w-full justify-start font-semibold text-lumio-primary"
              onClick={() => handleNavigate('/create')}
            >
              <Plus className="w-4 h-4 mr-3" />
              Create NFT
            </Button>

            {/* Lumio AI */}
            <Button
              variant="ghost"
              className="w-full justify-start"
              onClick={() => handleNavigate('/lumio-ai')}
            >
              <img src={lumioLogo} className="w-4 h-4 mr-3" alt="" />
              Lumio AI
            </Button>

            {/* Rewards */}
            {isConnected && (
              <Button
                variant="ghost"
                className="w-full justify-start"
                onClick={() => handleNavigate('/rewards')}
              >
                <img src={rewardBox} className="w-4 h-4 mr-3 object-contain" alt="" />
                Rewards
              </Button>
            )}

            <Button
              variant="ghost"
              className="w-full justify-start"
              onClick={() => handleNavigate('/bootcamp')}
            >
              <GraduationCap className="w-4 h-4 mr-3" />
              Bootcamp
            </Button>

            <Button
              variant="ghost"
              className="w-full justify-start"
              onClick={() => handleNavigate('/games')}
            >
              <Gamepad2 className="w-4 h-4 mr-3" />
              Games
            </Button>

            <Button
              variant="ghost"
              className="w-full justify-start"
              onClick={() => handleNavigate('/top-traders')}
            >
              <Trophy className="w-4 h-4 mr-3" />
              Top Traders
            </Button>

            <Button
              variant="ghost"
              className="w-full justify-start"
              onClick={() => handleNavigate('/about')}
            >
              <BookOpen className="w-4 h-4 mr-3" />
              About Us
            </Button>

            {isConnected && user && (
              <>
                <Button
                  variant="ghost"
                  className="w-full justify-start"
                  onClick={() => handleNavigate(`/profile/${user.wallet_address}`)}
                >
                  <UserIcon className="w-4 h-4 mr-3" />
                  My Profile
                </Button>

                <Button
                  variant="ghost"
                  className="w-full justify-start"
                  onClick={() => handleNavigate('/activity')}
                >
                  <Activity className="w-4 h-4 mr-3" />
                  Activity
                </Button>

                <Button
                  variant="ghost"
                  className="w-full justify-start"
                  onClick={() => handleNavigate('/settings')}
                >
                  <Settings className="w-4 h-4 mr-3" />
                  Settings
                </Button>

                {isAdmin && (
                  <Button
                    variant="ghost"
                    className="w-full justify-start"
                    onClick={() => handleNavigate('/admin')}
                  >
                    <ShieldCheck className="w-4 h-4 mr-3" />
                    Admin Panel
                  </Button>
                )}
              </>
            )}
          </nav>

          {/* Network & Wallet Actions */}
          <div className="pt-4 border-t space-y-3">
            {/* Network Switcher - visible only on mobile where navbar hides it */}
            {isConnected && (
              <div className="flex items-center gap-2 px-1">
                <span className="text-sm text-muted-foreground">Network:</span>
                <NetworkSwitcher />
              </div>
            )}
            {!isConnected ? (
              <WalletSwitcher variant="default" size="default" />
            ) : (
              <Button
                variant="ghost"
                className="w-full justify-start text-destructive hover:text-destructive"
                onClick={() => {
                  disconnectWallet();
                  setOpen(false);
                }}
              >
                <LogOut className="w-4 h-4 mr-3" />
                Disconnect Wallet
              </Button>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
