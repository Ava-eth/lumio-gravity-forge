import {
  Search,
  User,
  Plus,
  Menu,
  ChevronDown,
  LogOut,
  UserIcon,
  Activity,
  Award,
  Trophy,
  Palette,
  Music,
  Gamepad2,
  Camera,
  Flame,
  X,
  ShieldCheck,
} from "lucide-react";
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
import { WalletSwitcher } from "@/components/ui/wallet-switcher";
import { CopyableAddress } from "@/components/ui/copyable-address";
import { useAdminPrivileges } from "@/hooks/useAdminPrivileges";
import { StakingSection } from "@/components/sections/StakingSection";
import { useSearch } from "@/hooks/useSearch";
import { SearchResults } from "@/components/ui/search-results";
import { Link } from "react-router-dom";
import { MobileMenu } from "@/components/layout/MobileMenu";
import { TokenDeployerDialog } from "@/components/contract/TokenDeployerDialog";
import logo from "@/assets/logo.png";

export function Navbar() {
  const [isSearchExpanded, setIsSearchExpanded] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isTokenDeployerOpen, setIsTokenDeployerOpen] = useState(false);
  const { isConnected, user, connectWallet, disconnectWallet, loading } = useWallet();
  const { isAdmin } = useAdminPrivileges();
  const {
    query,
    setQuery,
    results,
    loading: searchLoading,
    isOpen: searchOpen,
    setIsOpen: setSearchOpen,
  } = useSearch();
  const navigate = useNavigate();
  return (
    <nav
      className="sticky top-0 z-50 border-border border-b border-t border-blue-220
             bg-[url('')] bg-cover bg-center 
             backdrop-blur-lg rounded-3xl"
    >
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={() => navigate("/")}
              className="flex items-center gap-2 hover:opacity-80 transition-opacity"
            >
              <img src={logo} alt="LUMIO" className="h-10 w-auto object-contain" />
            </button>
          </div>

          {/* Navigation Links - Responsive */}
          <div className="hidden md:flex items-center justify-center flex-1 max-w-lg">
            <div className="flex items-center space-x-4">
              <NavigationMenu>
          _       <NavigationMenuList>
                  <NavigationMenuItem>
                    <NavigationMenuTrigger className="text-foreground hover:text-lumio-primary bg-transparent data-[state=open]:bg-transparent data-[active]:bg-transparent focus:bg-transparent transition-all duration-300 hover:bg-lumio-surface/50 rounded-md px-3 py-2">
                      Product
                    </NavigationMenuTrigger>
                    <NavigationMenuContent>
                      <div className="w-56 p-2 bg-background border border-border shadow-lg z-[60]">
                        <div className="grid gap-1">
                          <Button
                            variant="ghost"
                            className="justify-start text-sm hover:bg-lumio-surface"
                            onClick={() => setIsTokenDeployerOpen(true)}
                          >
                            Token Deployer
                          </Button>
                          <Button variant="ghost" className="justify-start text-sm hover:bg-lumio-surface" asChild>
                            <Link to="/#StakeNFT">NFT Staking</Link>
                          </Button>
                        </div>
                      </div>
                    </NavigationMenuContent>
                  </NavigationMenuItem>
                </NavigationMenuList>
              </NavigationMenu>

              <Button
                variant="ghost"
                className="text-foreground hover:text-lumio-primary transition-all duration-300 hover:bg-lumio-surface/50 rounded-md relative group"
                onClick={() => navigate("/creators")}
              >
                Creators
                <div className="absolute bottom-0 left-1/2 w-0 h-0.5 bg-gradient-to-r from-lumio-primary to-lumio-secondary transition-all duration-300 group-hover:w-full group-hover:left-0"></div>
              </Button>

              {/* --- START OF FIX --- */}
              <Button
                variant="ghost"
                className="text-foreground transition-all duration-300 hover:bg-lumio-surface/50 rounded-md relative group"
                onClick={() => navigate("/live")}
              >
                <span 
                  className="bg-cover bg-center bg-clip-text text-transparent"
                  style={{ backgroundImage: "url('https://i.imgur.com/Eosb4Ip.gif')" }}
                >
                  Live
                </span>
                <div className="absolute bottom-0 left-1/2 w-0 h-0.5 bg-gradient-to-r from-lumio-primary to-lumio-secondary transition-all duration-300 group-hover:w-full group-hover:left-0"></div>
  _           </Button>
              {/* --- END OF FIX --- */}
            
              <Button
                variant="ghost"
                className="text-foreground hover:text-lumio-primary transition-all duration-300 hover:bg-lumio-surface/50 rounded-md relative group"
                onClick={() => navigate("/collections")}
              >
                Collections
                <div className="absolute bottom-0 left-1/2 w-0 h-0.5 bg-gradient-to-r from-lumio-primary to-lumio-secondary transition-all duration-300 group-hover:w-full group-hover:left-0"></div>
              </Button>
              <Button
                variant="ghost"
                className="text-foreground hover:text-lumio-primary transition-all duration-300 hover:bg-lumio-surface/50 rounded-md relative group"
                onClick={() => navigate("/games")}
              >
      _         Games
                <div className="absolute bottom-0 left-1/2 w-0 h-0.5 bg-gradient-to-r from-lumio-primary to-lumio-secondary transition-all duration-300 group-hover:w-full group-hover:left-0"></div>
              </Button>
              {/* Gradient Create Text for tablets/desktop when connected and verified */}
              {isConnected && user?.is_verified_creator && (
                <button
                  onClick={() => navigate(`/profile/${user?.wallet_address}`)}
                  className="hidden md:inline bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent font-semibold hover:opacity-none transition-opacity cursor-pointer"
                >
                  +Create
                </button>
              )}
            </div>
          </div>

          {/* User Actions and Search */}
          <div className="flex items-center gap-3">
            {/* Mobile/Tablet search - Shows for tablet and mobile */}
            <div className="lg:hidden">
              {isSearchExpanded ? (
                <div className="absolute top-16 left-4 right-4 bg-background border border-border rounded-lg shadow-lg z-[60]">
                  <div className="relative p-2">
              _       <Search className="absolute left-5 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                    <Input
                      placeholder="Search NFTs, creators, collections..."
                      className="pl-10 bg-lumio-surface border-border focus:border-lumio-primary"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      onFocus={() => setSearchOpen(true)}
                      onBlur={() => setTimeout(() => setSearchOpen(false), 200)}
                      autoFocus
                    />
                    {searchOpen && query && (
                      <div className="absolute top-full left-0 right-0 bg-background border border-border rounded-lg shadow-lg mt-1 z-[70]">
                        <SearchResults
                          results={results}
                          onResultClick={() => {
                            setSearchOpen(false);
                            setIsSearchExpanded(false);
                          }}
                        />
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <Button variant="ghost" size="sm" onClick={() => setIsSearchExpanded(true)} className="p-2">
                  <Search className="w-4 h-4" />
                </Button>
              )}
            </div>

            {/* Desktop search bar - Only shows on large screens */}
            <div className="hidden lg:block relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
              <Input
                placeholder="Search NFTs, creators, collections..."
                className="pl-10 w-64 bg-lumio-surface border-border focus:border-lumio-primary"
                value={query}
            _   onChange={(e) => setQuery(e.target.value)}
                onFocus={() => setSearchOpen(true)}
                onBlur={() => setTimeout(() => setSearchOpen(false), 200)}
              />
    _         {searchOpen && query && (
                <div className="absolute top-full left-0 right-0 bg-background border border-border rounded-lg shadow-lg mt-1 z-[60]">
                  <SearchResults results={results} onResultClick={() => setSearchOpen(false)} />
                </div>
              )}
            </div>

            {/* User Actions */}
            <div className="flex items-center gap-3">
              {!isConnected ? (
                <div className="hidden sm:block">
                  <WalletSwitcher variant="outline" size="sm" />
                </div>
              ) : (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="flex items-center gap-2 hover:opacity-80 transition-opacity">
                      <Avatar className="h-10 w-10 border-2 border-lumio-primary shadow-lg">
                        <AvatarImage src={user?.avatar_url} />
                        <AvatarFallback className="bg-gradient-to-r from-lumio-primary to-lumio-secondary text-background text-sm font-bold">
                          {user?.display_name?.[0] || "U"}
                        </AvatarFallback>
                      </Avatar>
        _           </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56 bg-background border-border shadow-lg z-50">
                    <div className="px-3 py-2 border-b border-border">
                      <p className="text-sm font-medium">{user?.display_name || "Anonymous User"}</p>
                      <div className="mt-1">
                        <CopyableAddress address={user?.wallet_address || ""} isVerified={user?.is_verified_creator} />
Note: The `style` attribute applies standard CSS. The Tailwind classes `bg-cover`, `bg-center`, `bg-clip-text`, and `text-transparent` are all still necessary to create the clipping effect.

---

### Alternative (Cleaner) Fix: `tailwind.config.js`

For a cleaner, more "Tailwind-native" approach, you can add this image to your `tailwind.config.js` file.

1.  **Add to `tailwind.config.js`:**
    ```js
    /** @type {import('tailwindcss').Config} */
    module.exports = {
      // ...other config
      theme: {
        extend: {
          backgroundImage: {
            'live-gif': "url('[https://i.imgur.com/Eosb4Ip.gif](https://i.imgur.com/Eosb4Ip.gif)')",
          }
        },
      },
      // ...other config
    }
    ```

2.  **Use the new class in your component:**
    After adding this and restarting your development server, you can change your `span` to this:

    ```jsx
    <Button
      variant="ghost"
      className="text-foreground transition-all duration-300 hover:bg-lumio-surface/50 rounded-md relative group"
      onClick={() => navigate("/live")}
    >
      <span 
        className="bg-live-gif bg-cover bg-center bg-clip-text text-transparent"
      >
        Live
      </span>
      <div className="absolute bottom-0 left-1/2 w-0 h-0.5 bg-gradient-to-r from-lumio-primary to-lumio-secondary transition-all duration-300 group-hover:w-full group-hover:left-0"></div>
    </Button>
    ```