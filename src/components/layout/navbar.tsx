import { Search, User, Plus, Menu, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
} from "@/components/ui/dropdown-menu";

export function Navbar() {
  return (
    <nav className="sticky top-0 z-50 w-full border-b border-border bg-background/80 backdrop-blur-lg">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <div className="flex items-center gap-8">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-gradient-to-br from-lumio-primary to-lumio-secondary rounded-lg flex items-center justify-center">
                <span className="text-background font-bold text-sm">L</span>
              </div>
              <span className="text-2xl font-bold bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
                LUMIO
              </span>
            </div>
            
            {/* Navigation Links */}
            <div className="hidden md:flex items-center space-x-6">
              <NavigationMenu>
                <NavigationMenuList>
                  <NavigationMenuItem>
                    <NavigationMenuTrigger className="text-foreground hover:text-lumio-primary bg-transparent">
                      Explore
                    </NavigationMenuTrigger>
                    <NavigationMenuContent>
                      <div className="w-48 p-2">
                        <div className="grid gap-1">
                          <Button variant="ghost" className="justify-start text-sm">Digital Art</Button>
                          <Button variant="ghost" className="justify-start text-sm">Photography</Button>
                          <Button variant="ghost" className="justify-start text-sm">3D Art</Button>
                          <Button variant="ghost" className="justify-start text-sm">Abstract</Button>
                          <Button variant="ghost" className="justify-start text-sm">Gaming</Button>
                          <Button variant="ghost" className="justify-start text-sm">Music</Button>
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

          {/* Search Bar */}
          <div className="hidden lg:flex items-center w-full max-w-md mx-8">
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
              <Input
                placeholder="Search NFTs, collections, and creators"
                className="pl-10 bg-lumio-surface border-border focus:border-lumio-primary"
              />
            </div>
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" className="hidden sm:flex items-center gap-2 border-lumio-primary text-lumio-primary hover:bg-lumio-primary hover:text-background">
              <Plus className="w-4 h-4" />
              Create
            </Button>
            
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="hidden sm:flex">
                  <User className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 bg-background border border-border">
                <DropdownMenuItem>
                  <span>Connect Wallet</span>
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <span>Activity</span>
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <span>My Profile</span>
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <span>My Collections</span>
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <span>Settings</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Button variant="ghost" size="sm" className="md:hidden">
              <Menu className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
    </nav>
  );
}