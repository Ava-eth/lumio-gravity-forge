import { Search, User, Plus, Menu, ChevronDown, LogOut, UserIcon, Activity, Award, Palette, Music, Gamepad2, Camera, Flame, X, ShieldCheck, Gift, Bot } from "lucide-react";
import lumioLogo from "@/assets/lumio-ai-logo.svg";
import { FaTrophy } from "react-icons/fa";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { NavigationMenu, NavigationMenuContent, NavigationMenuItem, NavigationMenuList, NavigationMenuTrigger } from "@/components/ui/navigation-menu";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { useState } from "react";
import { useWallet } from "@/hooks/useWallet";
import { useNavigate } from "react-router-dom";
import { WalletSwitcher } from "@/components/ui/wallet-switcher";
import { CopyableAddress } from "@/components/ui/copyable-address";
import { useAdminPrivileges } from "@/hooks/useAdminPrivileges";
import { useSearch } from "@/hooks/useSearch";
import { SearchResults } from "@/components/ui/search-results";
import { Link } from "react-router-dom";
import { MobileMenu } from "@/components/layout/MobileMenu";
import { NetworkSwitcher } from "@/components/ui/network-switcher";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import logo from "@/assets/logo.png";
import creatorBadgeIcon from "@/assets/creator-badge-icon.png";
import rewardBox from "@/assets/reward-box.png";
export function Navbar() {
  const [isSearchExpanded, setIsSearchExpanded] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const {
    isConnected,
    user,
    connectWallet,
    disconnectWallet,
    loading
  } = useWallet();
  const {
    isAdmin
  } = useAdminPrivileges();
  const {
    query,
    setQuery,
    results,
    loading: searchLoading,
    isOpen: searchOpen,
    setIsOpen: setSearchOpen
  } = useSearch();
  const navigate = useNavigate();
  return <nav className="sticky top-0 z-50 border-border border-b border-t
             bg-[url('')] bg-cover bg-center 
             backdrop-blur-lg">
      <div className="px-4 sm:px-6 lg:px-8">
        <div className="flex items-center h-16">
          {/* Left Section: Logo - Far left edge */}
          <div className="flex items-center shrink-0">
            <button onClick={() => navigate("/")} className="flex items-center gap-2 hover:opacity-80 transition-opacity">
              <img src={logo} alt="LUMIO" className="h-10 w-auto object-contain" />
            </button>
          </div>

          {/* Center Section: Navigation Links + Search - Grows to fill space */}
          <div className="hidden md:flex items-center justify-center flex-1 px-8">
            <div className="flex items-center space-x-2">
              <NavigationMenu>
                <NavigationMenuList>
                  {/* Collections dropdown: Live + Creators */}
                  <NavigationMenuItem>
                    <NavigationMenuTrigger className="text-foreground hover:text-lumio-primary bg-transparent data-[state=open]:bg-transparent data-[active]:bg-transparent focus:bg-transparent transition-all duration-300 hover:bg-lumio-surface/50 rounded-md px-3 py-2">
                      Collections
                    </NavigationMenuTrigger>
                    <NavigationMenuContent>
                      <div className="w-44 p-2 bg-background border border-border shadow-lg z-[60]">
                        <div className="grid gap-1">
                          <Button variant="ghost" className="justify-start text-sm hover:bg-lumio-surface" asChild>
                            <Link to="/live">Live</Link>
                          </Button>
                          <Button variant="ghost" className="justify-start text-sm hover:bg-lumio-surface" asChild>
                            <Link to="/creators">Creators</Link>
                          </Button>
                        </div>
                      </div>
                    </NavigationMenuContent>
                  </NavigationMenuItem>

                  {/* Create dropdown: Token + NFT */}
                  <NavigationMenuItem>
                    <NavigationMenuTrigger className="text-foreground hover:text-lumio-primary bg-transparent data-[state=open]:bg-transparent data-[active]:bg-transparent focus:bg-transparent transition-all duration-300 hover:bg-lumio-surface/50 rounded-md px-3 py-2">
                      + Create
                    </NavigationMenuTrigger>
                    <NavigationMenuContent>
                      <div className="w-44 p-2 bg-background border border-border shadow-lg z-[60]">
                        <div className="grid gap-1">
                          <Button variant="ghost" className="justify-start text-sm hover:bg-lumio-surface" asChild>
                            <Link to="/launchpad?view=deploy">Create New Token</Link>
                          </Button>
                          <Button variant="ghost" className="justify-start text-sm hover:bg-lumio-surface" asChild>
                            <Link to="/launchpad?view=launch-existing">Launch Existing Token</Link>
                          </Button>
                          <Button variant="ghost" className="justify-start text-sm hover:bg-lumio-surface" asChild>
                            <Link to="/create">NFT Collection</Link>
                          </Button>
                        </div>
                      </div>
                    </NavigationMenuContent>
                  </NavigationMenuItem>
                </NavigationMenuList>
              </NavigationMenu>

              <Button variant="ghost" className="text-foreground hover:text-lumio-primary transition-all duration-300 hover:bg-lumio-surface/50 rounded-md relative group" onClick={() => navigate("/swap")}>
                Bridge
              </Button>

              <Button variant="ghost" className="text-foreground hover:text-lumio-primary transition-all duration-300 hover:bg-lumio-surface/50 rounded-md relative group" onClick={() => navigate("/launchpad")}>
                Launchpad
              </Button>
              
              {/* Reward box button - in nav section */}
              {isConnected && (
                <button 
                  onClick={() => navigate('/rewards')} 
                  className="inline-flex items-center justify-center p-1 rounded-md hover:scale-110 transition-transform duration-200" 
                  title="Rewards"
                >
                  <img src={rewardBox} alt="Rewards" className="h-7 w-7 object-contain" />
                </button>
              )}
            </div>

            {/* Desktop search bar */}
            <div className="hidden lg:flex items-center ml-6">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                <Input placeholder="Search NFTs, creators, collections..." className="pl-10 w-64 bg-lumio-surface border-border focus:border-lumio-primary" value={query} onChange={e => setQuery(e.target.value)} onFocus={() => setSearchOpen(true)} onBlur={() => setTimeout(() => setSearchOpen(false), 200)} />
                {searchOpen && query && <div className="absolute top-full left-0 right-0 bg-background border border-border rounded-lg shadow-lg mt-1 z-[60]">
                    <SearchResults results={results} onResultClick={() => setSearchOpen(false)} />
                  </div>}
              </div>
            </div>
          </div>

          {/* Right Section: User Actions - Far right edge */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0 ml-auto">
            {/* Mobile/Tablet search - Shows for tablet and mobile */}
            <div className="lg:hidden">
              {isSearchExpanded ? <div className="absolute top-16 left-4 right-4 bg-background border border-border rounded-lg shadow-lg z-[60]">
                  <div className="relative p-2">
                    <Search className="absolute left-5 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                    <Input placeholder="Search NFTs, creators, collections..." className="pl-10 bg-lumio-surface border-border focus:border-lumio-primary" value={query} onChange={e => setQuery(e.target.value)} onFocus={() => setSearchOpen(true)} onBlur={() => setTimeout(() => setSearchOpen(false), 200)} autoFocus />
                    {searchOpen && query && <div className="absolute top-full left-0 right-0 bg-background border border-border rounded-lg shadow-lg mt-1 z-[70]">
                        <SearchResults results={results} onResultClick={() => {
                    setSearchOpen(false);
                    setIsSearchExpanded(false);
                  }} />
                      </div>}
                  </div>
                </div> : <Button variant="ghost" size="sm" onClick={() => setIsSearchExpanded(true)} className="p-1.5 sm:p-2 h-8 w-8 sm:h-9 sm:w-9">
                  <Search className="w-4 h-4" />
                </Button>}
            </div>

            {/* Top Traders Button - hidden on very small screens */}
            <Button variant="ghost" className="hidden sm:flex h-8 w-8 sm:h-9 sm:w-9 p-0" onClick={() => navigate("/top-traders")}>
              <FaTrophy className="h-4 w-4 text-amber-600" />
            </Button>

            {/* Lumio AI Button */}
            <button
              onClick={() => navigate("/lumio-ai")}
              className="flex items-center h-8 sm:h-9 w-8 sm:w-9 text-orange-500 hover:text-orange-600 transition-colors shrink-0 justify-center"
              title="Lumio AI"
            >
              <img src={lumioLogo} className="h-5 w-5 sm:h-[22px] sm:w-[22px] animate-color-shimmer" alt="Lumio AI" />
            </button>
            
            {/* Notification Bell - Shows for connected users, smaller on mobile */}
            {isConnected && <div className="[&>button]:h-8 [&>button]:w-8 sm:[&>button]:h-9 sm:[&>button]:w-9"><NotificationBell /></div>}
            
            {/* Network Switcher - hidden on small mobile, shown on sm+ */}
            <div className="hidden sm:block">
              <NetworkSwitcher />
            </div>
            
            {/* User Profile / Connect Wallet */}
            {!isConnected ? <>
                {/* Desktop wallet switcher */}
                <div className="hidden sm:block">
                  <WalletSwitcher variant="outline" size="sm" />
                </div>
                {/* Mobile compact connect button */}
                <div className="sm:hidden [&_button]:px-2 [&_button]:text-xs [&_button]:h-8">
                  <WalletSwitcher variant="outline" size="sm" />
                </div>
              </> : <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex items-center gap-2 hover:opacity-80 transition-opacity">
                    <Avatar className="h-8 w-8 sm:h-10 sm:w-10 border-2 border-lumio-primary shadow-lg">
                      <AvatarImage src={user?.avatar_url} />
                      <AvatarFallback className="bg-gradient-to-r from-lumio-primary to-lumio-secondary text-background text-xs sm:text-sm font-bold">
                        {user?.display_name?.[0] || "U"}
                      </AvatarFallback>
                    </Avatar>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56 bg-background border-border shadow-lg z-50">
                  <div className="px-3 py-2 border-b border-border">
                    <p className="text-sm font-medium">{user?.display_name}</p>
                    <div className="mt-1">
                      <CopyableAddress address={user?.wallet_address || ""} isVerified={user?.is_verified_creator} />
                    </div>
                  </div>
                  <DropdownMenuItem onClick={() => navigate(`/profile/${user?.wallet_address}`)}>
                    <UserIcon className="w-4 h-4 mr-2" />
                    Profile
                  </DropdownMenuItem>

                  {isAdmin && <DropdownMenuItem onClick={() => navigate("/admin")}>
                      <ShieldCheck className="w-4 h-4 mr-2" />
                      Admin Panel
                    </DropdownMenuItem>}
                  <DropdownMenuSeparator />
                  <div className="px-1 py-1">
                    <WalletSwitcher variant="ghost" size="sm" />
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>}

            <MobileMenu />
          </div>
        </div>
      </div>
    </nav>;
}