import { Twitter, Github, Globe } from "lucide-react";
import { FaDiscord } from "react-icons/fa";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ContactForm } from "@/components/contact/ContactForm";
import logo from "@/assets/logo.png";
export function Footer() {
  return <footer className="bg-[url('')] bg-cover bg-center backdrop-blur-lg border-t border-b border-blue-220 border-border rounded-3xl">
      <div className="container mx-auto px-4 py-[10px]">
        {/* Main Content */}
        <div className="flex flex-col md:flex-row justify-between items-center gap-6">
          {/* Logo */}
          <div className="flex items-center gap-2">
            <img src={logo} alt="LUMIO" className="h-8 w-auto drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]" />
          </div>

          {/* Links */}
          <div className="flex flex-wrap justify-center gap-6 text-sm items-center">
            <ContactForm />
            <a href="/about" className="text-muted-foreground hover:text-lumio-primary transition-colors drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">Help Center</a>
            <a href="/bootcamp" className="text-muted-foreground hover:text-lumio-primary transition-colors drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">Bootcamp</a>
            <a href="/lumio-bot" className="text-muted-foreground hover:text-lumio-primary transition-colors drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">Lumio BOT</a>
            
            {/* <a href="/terms" className="text-muted-foreground hover:text-lumio-primary transition-colors">
              Terms of Service
             </a>
             <a href="/privacy" className="text-muted-foreground hover:text-lumio-primary transition-colors">
              Privacy Policy
             </a> */}
          </div>

          {/* Social Media */}
          <div className="flex items-center gap-2">
            <a href="https://x.com/LumioMarket" target="_blank" rel="noopener noreferrer">
              <Button variant="ghost" size="sm" className="p-2 hover:bg-white/10">
                <Twitter className="w-4 h-4 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]" />
              </Button>
            <a href="https://discord.gg/nWv5h3gUky" target="_blank" rel="noopener noreferrer">
              <Button variant="ghost" size="sm" className="p-2 hover:bg-white/10">
                <FaDiscord className="w-4 h-4 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]" />
              </Button>
            </a>Button>
            </a>
            {/* <a href="https://github.com/your-username" target="_blank" rel="noopener noreferrer">
              <Button variant="ghost" size="sm" className="p-2 hover:bg-white/10">
                <Github className="w-4 h-4" />
              </Button>
             </a> */}
          </div>
        </div>
      </div>
    </footer>;
}