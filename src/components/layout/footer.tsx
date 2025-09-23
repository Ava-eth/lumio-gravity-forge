import { Twitter, MessageCircle, Github, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export function Footer() {
  return (
    <footer className="bg-lumio-surface border-t border-border">
      <div className="container mx-auto px-4 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Brand */}
          <div className="lg:col-span-1">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 bg-gradient-to-br from-lumio-primary to-lumio-secondary rounded-lg flex items-center justify-center">
                <span className="text-background font-bold text-sm">L</span>
              </div>
              <span className="text-2xl font-bold bg-gradient-to-r from-lumio-primary to-lumio-secondary bg-clip-text text-transparent">
                LUMIO
              </span>
            </div>
            <p className="text-muted-foreground mb-4">
              The premier NFT marketplace on Gravity L1 blockchain, offering fast transactions and low fees.
            </p>
            <Badge variant="outline" className="border-lumio-accent text-lumio-accent">
              Built on Gravity L1
            </Badge>
          </div>

          {/* Marketplace */}
          <div>
            <h3 className="font-semibold text-foreground mb-4">Marketplace</h3>
            <ul className="space-y-2">
              <li><a href="#" className="text-muted-foreground hover:text-lumio-primary transition-colors">Explore NFTs</a></li>
              <li><a href="#" className="text-muted-foreground hover:text-lumio-primary transition-colors">Collections</a></li>
              <li><a href="#" className="text-muted-foreground hover:text-lumio-primary transition-colors">Activity</a></li>
              <li><a href="#" className="text-muted-foreground hover:text-lumio-primary transition-colors">Stats</a></li>
            </ul>
          </div>

          {/* Create */}
          <div>
            <h3 className="font-semibold text-foreground mb-4">Create</h3>
            <ul className="space-y-2">
              <li><a href="#" className="text-muted-foreground hover:text-lumio-secondary transition-colors">Create NFT</a></li>
              <li><a href="#" className="text-muted-foreground hover:text-lumio-secondary transition-colors">Create Collection</a></li>
              <li><a href="#" className="text-muted-foreground hover:text-lumio-secondary transition-colors">Creator Tools</a></li>
              <li><a href="#" className="text-muted-foreground hover:text-lumio-secondary transition-colors">Guidelines</a></li>
            </ul>
          </div>

          {/* Support */}
          <div>
            <h3 className="font-semibold text-foreground mb-4">Support</h3>
            <ul className="space-y-2">
              <li><a href="#" className="text-muted-foreground hover:text-lumio-accent transition-colors">Help Center</a></li>
              <li><a href="#" className="text-muted-foreground hover:text-lumio-accent transition-colors">Contact Us</a></li>
              <li><a href="#" className="text-muted-foreground hover:text-lumio-accent transition-colors">Privacy Policy</a></li>
              <li><a href="#" className="text-muted-foreground hover:text-lumio-accent transition-colors">Terms of Service</a></li>
            </ul>
          </div>
        </div>

        {/* Bottom Section */}
        <div className="flex flex-col md:flex-row justify-between items-center pt-8 mt-8 border-t border-border">
          <p className="text-muted-foreground text-sm">
            © 2024 LUMIO. All rights reserved.
          </p>
          
          <div className="flex items-center gap-4 mt-4 md:mt-0">
            <span className="text-sm text-muted-foreground">Follow us:</span>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" className="p-2">
                <Twitter className="w-4 h-4" />
              </Button>
              <Button variant="ghost" size="sm" className="p-2">
                <MessageCircle className="w-4 h-4" />
              </Button>
              <Button variant="ghost" size="sm" className="p-2">
                <Github className="w-4 h-4" />
              </Button>
              <Button variant="ghost" size="sm" className="p-2">
                <Globe className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}