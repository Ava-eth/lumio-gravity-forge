import { Search, User, Plus, Menu, ChevronDown, LogOut, UserIcon, Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { useState } from "react";
import { useWallet } from "@/hooks/useWallet";
import { useNavigate } from "react-router-dom";
import logo from "@/assets/logo.png";

export function Navbar() {
  const [isSearchExpanded, setIsSearchExpanded] = useState(false);
  const { isConnected, user, connectWallet, disconnectWallet, loading } = useWallet();
  const navigate = useNavigate();
  return (
    <nav className="sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur-lg">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <div className="flex items-center gap-2 min-w-0">
            <button onClick={() => navigate('/')} className="flex items-center gap-2 hover:opacity-80 transition-opacity">
              <img src={logo} alt="LUMIO" className="h-10 w-auto object-contain" />
            </button>
          </div>

          {/* Navigation Links - Moved to center */}
          <div className="hidden lg:flex items-center justify-center flex-1 max-w-lg">
            <div className="flex items-center space-x-8">
              <NavigationMenu>
                <NavigationMenuList>
                  <NavigationMenuItem>
                    <NavigationMenuTrigger className="text-foreground hover:text-lumio-primary bg-transparent data-[state=open]:bg-transparent">
                      Explore
                    </NavigationMenuTrigger>
                    <NavigationMenuContent>
                      <div className="w-48 p-2 bg-background border border-border shadow-lg">
                        <div className="grid gap-1">
                          <Button variant="ghost" className="justify-start text-sm hover:bg-lumio-surface">Digital Art</Button>
                          <Button variant="ghost" className="justify-start text-sm hover:bg-lumio-surface">Photography</Button>
                          <Button variant="ghost" className="justify-start text-sm hover:bg-lumio-surface">3D Art</Button>
                          <Button variant="ghost" className="justify-start text-sm hover:bg-lumio-surface">Abstract</Button>
                          <Button variant="ghost" className="justify-start text-sm hover:bg-lumio-surface">Gaming</Button>
                          <Button variant="ghost" className="justify-start text-sm hover:bg-lumio-surface">Music</Button>
                        </div>
                      </div>
                    </NavigationMenuContent>
                  </NavigationMenuItem>
                </NavigationMenuList>
              </NavigationMenu>
              <Button variant="ghost" className="text-foreground hover:text-lumio-primary">
                Collections
              </Button>
            </div>
          </div>

          {/* Search Bar - Moved to right side */}
          <div className="flex items-center gap-4">
            {/* Desktop search bar */}
            <div className="hidden md:block relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
              <Input
                placeholder="Search NFTs..."
                className="pl-10 w-64 bg-lumio-surface border-border focus:border-lumio-primary"
              />
            </div>
            
            {/* Mobile/Tablet search */}
            <div className="md:hidden">
              {isSearchExpanded ? (
                <div className="absolute top-16 left-4 right-4 bg-background border border-border rounded-lg p-2 shadow-lg z-10">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                    <Input
                      placeholder="Search..."
                      className="pl-10 bg-lumio-surface border-border focus:border-lumio-primary"
                      onBlur={() => setIsSearchExpanded(false)}
                      autoFocus
                    />
                  </div>
                </div>
              ) : (
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={() => setIsSearchExpanded(true)}
                  className="p-2"
                >
                  <Search className="w-4 h-4" />
                </Button>
              )}
            </div>

            {/* User Actions */}
            <div className="flex items-center gap-3">
              {!isConnected ? (
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={connectWallet}
                  disabled={loading}
                  className="hidden sm:flex items-center gap-2 border-lumio-primary text-lumio-primary hover:bg-lumio-primary hover:text-background"
                >
                  <Plus className="w-4 h-4" />
                  {loading ? 'Connecting...' : 'Connect Wallet'}
                </Button>
              ) : (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm" className="hidden sm:flex items-center gap-2">
                      <Avatar className="h-6 w-6">
                        <AvatarImage src={user?.avatar_url} />
                        <AvatarFallback className="bg-lumio-primary text-background text-xs">
                          {user?.display_name?.[0] || 'U'}
                        </AvatarFallback>
                      </Avatar>
                      <span className="hidden md:inline">
                        {user?.display_name || `${user?.wallet_address?.substring(0, 6)}...`}
                      </span>
                      <ChevronDown className="w-4 h-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56 bg-background border-border shadow-lg z-50">
                    <DropdownMenuItem onClick={() => navigate(`/profile/${user?.wallet_address}`)}>
                      <UserIcon className="w-4 h-4 mr-2" />
                      Profile
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => navigate('/create')}>
                      <Plus className="w-4 h-4 mr-2" />
                      Create
                    </DropdownMenuItem>
                    <DropdownMenuItem>
                      <Activity className="w-4 h-4 mr-2" />
                      Activity
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={disconnectWallet}>
                      <LogOut className="w-4 h-4 mr-2" />
                      Disconnect Wallet
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}

              <Button variant="ghost" size="sm" className="md:hidden">
                <Menu className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
}