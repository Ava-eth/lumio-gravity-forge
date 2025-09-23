import { Search, User, Plus, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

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
              <Badge variant="outline" className="ml-2 text-xs border-lumio-accent text-lumio-accent">
                Gravity L1
              </Badge>
            </div>
            
            {/* Navigation Links */}
            <div className="hidden md:flex items-center space-x-6">
              <Button variant="ghost" className="text-foreground hover:text-lumio-primary">
                Explore
              </Button>
              <Button variant="ghost" className="text-foreground hover:text-lumio-primary">
                Collections
              </Button>
              <Button variant="ghost" className="text-foreground hover:text-lumio-primary">
                Activity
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
            
            <Button variant="ghost" size="sm" className="hidden sm:flex">
              <User className="w-4 h-4" />
            </Button>

            <Button variant="ghost" size="sm" className="md:hidden">
              <Menu className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
    </nav>
  );
}