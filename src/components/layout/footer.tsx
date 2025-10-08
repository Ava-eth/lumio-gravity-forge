import { Twitter, MessageCircle, Github, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ContactForm } from "@/components/contact/ContactForm";
import logo from "@/assets/logo.png";
export function Footer() {
  return (
    <footer className="bg-[url('https://imgur.com/jswpbV0.png')] bg-cover bg-center backdrop-blur-lg border-t border-border rounded-3xl">
      <div className="container mx-auto px-4 py-[10px]">
        {/* Main Content */}
        <div className="flex flex-col md:flex-row justify-between items-center gap-6">
          {/* Logo */}
          <div className="flex items-center gap-2">
            <img src={logo} alt="LUMIO" className="h-8 w-auto" />
          </div>

          {/* Links */}
          <div className="flex flex-wrap justify-center gap-6 text-sm items-center">
            <ContactForm />
            <a href="/about" className="text-muted-foreground hover:text-lumio-primary transition-colors">
              About us
            </a>
            <a href="/terms" className="text-muted-foreground hover:text-lumio-primary transition-colors">
              Terms of Service
            </a>
            <a href="/privacy" className="text-muted-foreground hover:text-lumio-primary transition-colors">
              Privacy Policy
            </a>
          </div>

          {/* Social Media */}
          <div className="flex items-center gap-2">
            <a href="https://twitter.com/your-profile" target="_blank" rel="noopener noreferrer">
              <Button variant="ghost" size="sm" className="p-2 hover:bg-white/10">
                <Twitter className="w-4 h-4" />
              </Button>
            </a>
            <Button variant="ghost" size="sm" className="p-2 hover:bg-white/10">
              <MessageCircle className="w-4 h-4" />
            </Button>
            <a href="https://github.com/your-username" target="_blank" rel="noopener noreferrer">
              <Button variant="ghost" size="sm" className="p-2 hover:bg-white/10">
                <Github className="w-4 h-4" />
              </Button>
            </a>
            {/* External link to Discord */}
            <a href="https://discord.gg/yourinvitecode" target="_blank" rel="noopener noreferrer">
              <Button variant="ghost" size="sm" className="p-2 hover:bg-white/10">
                <FaDiscord className="w-4 h-4" />
              </Button>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
