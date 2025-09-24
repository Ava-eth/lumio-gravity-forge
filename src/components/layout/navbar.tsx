import { Search, User, Plus, Menu, ChevronDown, LogOut, UserIcon, Activity, Award, Trophy, Palette, Music, Gamepad2, Camera, Flame, X, ShieldCheck } from "lucide-react";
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
import logo from "@/assets/logo.png";

export function Navbar() {
  const [isSearchExpanded, setIsSearchExpanded] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { isConnected, user, connectWallet, disconnectWallet, loading } = useWallet();
  const { isAdmin } = useAdminPrivileges();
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

          {/* Navigation Links - Responsive */}
          <div className="hidden md:flex items-center justify-center flex-1 max-w-lg">
            <div className="flex items-center space-x-6">
              <NavigationMenu>
                <NavigationMenuList>
                  <NavigationMenuItem>
                     <NavigationMenuTrigger className="text-foreground hover:text-lumio-primary bg-transparent data-[state=open]:bg-transparent transition-all duration-300 hover:bg-lumio-surface/50 rounded-md px-3 py-2">
                       Explore
                     </NavigationMenuTrigger>
                     <NavigationMenuContent>
                       <div className="w-56 p-2 bg-background border border-border shadow-lg z-50">
                         <div className="grid gap-1">
                           <Button 
                             variant="ghost" 
                             className="justify-start text-sm hover:bg-lumio-surface font-bold text-red-500"
                             onClick={() => navigate('/live')}
                           >
                             <Flame className="w-4 h-4 mr-2 text-red-500" />
                             LIVE
                           </Button>
                           <div className="border-t border-border my-1" />
                           <Button variant="ghost" className="justify-start text-sm hover:bg-lumio-surface">
                             <Palette className="w-4 h-4 mr-2 text-purple-400" />
                             Digital Art
                           </Button>
                           <Button variant="ghost" className="justify-start text-sm hover:bg-lumio-surface">
                             <Camera className="w-4 h-4 mr-2 text-blue-400" />
                             Photography
                           </Button>
                           <Button variant="ghost" className="justify-start text-sm hover:bg-lumio-surface">
                             <div className="w-4 h-4 mr-2 bg-gradient-to-r from-cyan-400 to-blue-500 rounded" />
                             3D Art
                           </Button>
                           <Button variant="ghost" className="justify-start text-sm hover:bg-lumio-surface">
                             <div className="w-4 h-4 mr-2 bg-gradient-to-r from-pink-400 to-purple-500 rounded" />
                             Abstract
                           </Button>
                           <Button variant="ghost" className="justify-start text-sm hover:bg-lumio-surface">
                             <Gamepad2 className="w-4 h-4 mr-2 text-green-400" />
                             Gaming
                           </Button>
                           <Button variant="ghost" className="justify-start text-sm hover:bg-lumio-surface">
                             <Music className="w-4 h-4 mr-2 text-yellow-400" />
                             Music
                           </Button>
                           <div className="border-t border-border my-1" />
                           <Button variant="ghost" className="justify-start text-sm hover:bg-lumio-surface">
                             <Award className="w-4 h-4 mr-2 text-orange-400" />
                             SBT
                           </Button>
                           <Button variant="ghost" className="justify-start text-sm hover:bg-lumio-surface">
                             <Trophy className="w-4 h-4 mr-2 text-amber-400" />
                             OATS
                           </Button>
                         </div>
                       </div>
                     </NavigationMenuContent>
                  </NavigationMenuItem>
                </NavigationMenuList>
               </NavigationMenu>
                <Button 
                  variant="ghost" 
                  className="text-foreground hover:text-lumio-primary transition-all duration-300 hover:bg-lumio-surface/50 rounded-md"
                  onClick={() => navigate('/creators')}
                >
                  Creators
                </Button>
                <Button variant="ghost" className="text-foreground hover:text-lumio-primary transition-all duration-300 hover:bg-lumio-surface/50 rounded-md">
                  Collections
                </Button>
              {/* Gradient Create Text for tablets/desktop when connected */}
              {isConnected && (
                <button 
                  onClick={() => navigate('/create')}
                  className="hidden md:inline bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent font-semibold hover:opacity-80 transition-opacity cursor-pointer"
                >
                  Create
                </button>
              )}
            </div>
          </div>

          {/* User Actions and Search */}
          <div className="flex items-center gap-3">
            
            {/* Mobile/Tablet search - Shows for tablet and mobile */}
            <div className="lg:hidden">
              {isSearchExpanded ? (
                <div className="absolute top-16 left-4 right-4 bg-background border border-border rounded-lg p-2 shadow-lg z-50">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                    <Input
                      placeholder="Search NFTs..."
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
            
            {/* Desktop search bar - Only shows on large screens */}
            <div className="hidden lg:block relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
              <Input
                placeholder="Search NFTs..."
                className="pl-10 w-64 bg-lumio-surface border-border focus:border-lumio-primary"
              />
            </div>

            {/* User Actions */}
            <div className="flex items-center gap-3">
              {!isConnected ? (
                <div className="hidden sm:block">
                  <WalletSwitcher 
                    variant="outline"
                    size="sm"
                  />
                </div>
              ) : (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="flex items-center gap-2 hover:opacity-80 transition-opacity">
                      <Avatar className="h-10 w-10 border-2 border-lumio-primary shadow-lg">
                        <AvatarImage src={user?.avatar_url} />
                        <AvatarFallback className="bg-gradient-to-r from-lumio-primary to-lumio-secondary text-background text-sm font-bold">
                          {user?.display_name?.[0] || 'U'}
                        </AvatarFallback>
                      </Avatar>
                    </button>
                  </DropdownMenuTrigger>
                   <DropdownMenuContent align="end" className="w-56 bg-background border-border shadow-lg z-50">
                     <div className="px-3 py-2 border-b border-border">
                       <p className="text-sm font-medium">
                         {user?.display_name || 'Anonymous User'}
                       </p>
                       <div className="mt-1">
                         <CopyableAddress 
                           address={user?.wallet_address || ''}
                           isVerified={user?.is_verified_creator}
                         />
                       </div>
                     </div>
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
                     {isAdmin && (
                       <DropdownMenuItem onClick={() => navigate('/admin')}>
                         <ShieldCheck className="w-4 h-4 mr-2" />
                         Admin Panel
                       </DropdownMenuItem>
                     )}
                    <DropdownMenuSeparator />
                    <div className="px-1 py-1">
                      <WalletSwitcher 
                        variant="ghost"
                        size="sm"
                      />
                    </div>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}

              <Button 
                variant="ghost" 
                size="sm" 
                className="md:hidden"
                onClick={() => setIsMobileMenuOpen(true)}
              >
                <Menu className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
        
        {/* Mobile Menu Overlay */}
        {isMobileMenuOpen && (
          <div className="fixed inset-0 z-50 md:hidden">
            <div className="fixed inset-0 bg-black/50" onClick={() => setIsMobileMenuOpen(false)} />
            <div className="fixed top-0 right-0 h-full w-80 bg-background border-l border-border shadow-lg">
              <div className="flex items-center justify-between p-4 border-b border-border">
                <h2 className="text-lg font-semibold">Menu</h2>
                <Button variant="ghost" size="sm" onClick={() => setIsMobileMenuOpen(false)}>
                  <X className="w-4 h-4" />
                </Button>
              </div>
              
              <div className="p-4 space-y-4">
                {/* Search */}
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                  <Input
                    placeholder="Search NFTs..."
                    className="pl-10 bg-lumio-surface border-border focus:border-lumio-primary"
                  />
                </div>
                
                {/* Navigation Items */}
                <div className="space-y-2">
                  <div>
                    <h3 className="text-sm font-medium text-muted-foreground mb-2">Explore</h3>
                    <div className="space-y-1 ml-4">
                       <Button 
                         variant="ghost" 
                         className="w-full justify-start text-sm font-bold text-red-500"
                         onClick={() => {
                           navigate('/live');
                           setIsMobileMenuOpen(false);
                         }}
                       >
                         <Flame className="w-4 h-4 mr-2 text-red-500" />
                         LIVE
                       </Button>
                       <Button variant="ghost" className="w-full justify-start text-sm">
                        <Palette className="w-4 h-4 mr-2 text-purple-400" />
                        Digital Art
                      </Button>
                      <Button variant="ghost" className="w-full justify-start text-sm">
                        <Camera className="w-4 h-4 mr-2 text-blue-400" />
                        Photography
                      </Button>
                      <Button variant="ghost" className="w-full justify-start text-sm">
                        <div className="w-4 h-4 mr-2 bg-gradient-to-r from-cyan-400 to-blue-500 rounded" />
                        3D Art
                      </Button>
                      <Button variant="ghost" className="w-full justify-start text-sm">
                        <div className="w-4 h-4 mr-2 bg-gradient-to-r from-pink-400 to-purple-500 rounded" />
                        Abstract
                      </Button>
                      <Button variant="ghost" className="w-full justify-start text-sm">
                        <Gamepad2 className="w-4 h-4 mr-2 text-green-400" />
                        Gaming
                      </Button>
                      <Button variant="ghost" className="w-full justify-start text-sm">
                        <Music className="w-4 h-4 mr-2 text-yellow-400" />
                        Music
                      </Button>
                      <Button variant="ghost" className="w-full justify-start text-sm">
                        <Award className="w-4 h-4 mr-2 text-orange-400" />
                        SBT
                      </Button>
                      <Button variant="ghost" className="w-full justify-start text-sm">
                        <Trophy className="w-4 h-4 mr-2 text-amber-400" />
                        OATS
                      </Button>
                    </div>
                  </div>
                   
                   <Button 
                     variant="ghost" 
                     className="w-full justify-start"
                     onClick={() => {
                       navigate('/creators');
                       setIsMobileMenuOpen(false);
                     }}
                   >
                     Creators
                   </Button>
                   
                   <Button variant="ghost" className="w-full justify-start">
                     Collections
                   </Button>
                  
                  {isConnected && (
                    <button 
                      onClick={() => {
                        navigate('/create');
                        setIsMobileMenuOpen(false);
                      }}
                      className="w-full text-left bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent font-semibold hover:opacity-80 transition-opacity cursor-pointer"
                    >
                      Create
                    </button>
                  )}
                </div>
                
                {/* User Actions */}
                <div className="border-t border-border pt-4">
                  {!isConnected ? (
                    <WalletSwitcher 
                      variant="outline"
                      size="default"
                    />
                  ) : (
                    <div className="space-y-2">
                      <div className="flex items-center gap-3 p-2 rounded-lg bg-lumio-surface">
                        <Avatar className="h-8 w-8 border-2 border-lumio-primary">
                          <AvatarImage src={user?.avatar_url} />
                          <AvatarFallback className="bg-gradient-to-r from-lumio-primary to-lumio-secondary text-background text-sm font-bold">
                            {user?.display_name?.[0] || 'U'}
                          </AvatarFallback>
                        </Avatar>
                         <div>
                           <p className="text-sm font-medium">
                             {user?.display_name || 'Anonymous User'}
                           </p>
                           <div className="mt-1">
                             <CopyableAddress 
                               address={user?.wallet_address || ''}
                               isVerified={user?.is_verified_creator}
                               className="text-xs"
                             />
                           </div>
                         </div>
                      </div>
                      
                      <Button variant="ghost" className="w-full justify-start" onClick={() => {
                        navigate(`/profile/${user?.wallet_address}`);
                        setIsMobileMenuOpen(false);
                      }}>
                        <UserIcon className="w-4 h-4 mr-2" />
                        Profile
                      </Button>
                      
                      <Button variant="ghost" className="w-full justify-start" onClick={() => {
                        navigate('/create');
                        setIsMobileMenuOpen(false);
                      }}>
                        <Plus className="w-4 h-4 mr-2" />
                        Create
                      </Button>
                      
                      <Button variant="ghost" className="w-full justify-start">
                        <Activity className="w-4 h-4 mr-2" />
                        Activity
                      </Button>
                      
                      <Button variant="ghost" className="w-full justify-start text-red-500 hover:text-red-400" onClick={() => {
                        disconnectWallet();
                        setIsMobileMenuOpen(false);
                      }}>
                        <LogOut className="w-4 h-4 mr-2" />
                        Disconnect Wallet
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </nav>
  );
}