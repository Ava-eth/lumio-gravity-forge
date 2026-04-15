import { Twitter } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ContactForm } from "@/components/contact/ContactForm";
import logo from "@/assets/logo.png";
import gravityLogo from "@/assets/gravity-logo.png";
import monadLogo from "@/assets/monad-logo.png";
import galxeLogo from "@/assets/Galxe-logo.svg";
import { useGTokenPrice } from "@/hooks/useGTokenPrice";
import { useAccount } from "wagmi";
import { monadChain } from "@/config/chains";

export function Footer() {
  const { chain } = useAccount();
  const isMonad = chain?.id === monadChain.id;
  const { usdPrice, isLoading } = useGTokenPrice(isMonad ? 'mon' : 'g');
  const currencyLogo = isMonad ? monadLogo : gravityLogo;
  const currencyLabel = isMonad ? 'MON' : 'G';
  
  return (
    <footer className="sticky bottom-0 z-40 bg-zinc-900/95 backdrop-blur-lg border-t border-border/50">
      <div className="w-full px-4 sm:px-6 lg:px-8 py-2 sm:py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-4">
          {/* Logo */}
          <div className="flex items-center gap-2 shrink-0">
            <img src={logo} alt="LUMIO" className="h-6 sm:h-7 w-auto" />
          </div>

          {/* Center: Galxe badge + Links */}
          <div className="hidden sm:flex flex-wrap justify-center gap-4 lg:gap-6 text-xs sm:text-sm items-center">
            <div className="flex items-center gap-1.5">
              <span className="text-white/90 font-medium tracking-wide whitespace-nowrap">
                Audited and backed by
              </span>
              <a href="https://galxe.com" target="_blank" rel="noopener noreferrer" className="shrink-0">
                <img src={galxeLogo} alt="Galxe" className="h-4 sm:h-5 w-auto opacity-90 hover:opacity-100 transition-opacity" />
              </a>
            </div>
            <ContactForm />
            <a href="/about" className="text-zinc-400 hover:text-lumio-primary transition-colors font-medium">
              Help
            </a>
            <a href="/launchpad" className="text-zinc-400 hover:text-lumio-primary transition-colors font-medium">
              Launchpad
            </a>
            <a href="/bootcamp" className="text-zinc-400 hover:text-lumio-primary transition-colors font-medium">
              Bootcamp
            </a>
            <a href="/lumio-bot" className="text-zinc-400 hover:text-lumio-primary transition-colors font-medium">
              Bot
            </a>
          </div>

          {/* Right side - Token Price + Socials */}
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="flex items-center gap-1.5 bg-zinc-800/80 rounded-lg px-2.5 py-1.5 border border-zinc-700/50">
              <img src={currencyLogo} alt={currencyLabel} className="h-4 w-4 rounded-full" />
              <span className="text-xs sm:text-sm font-semibold text-white">
                {isLoading ? "..." : `$${usdPrice?.toFixed(4) || "0.0045"}`}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <a href="https://x.com/LumioMarket" target="_blank" rel="noopener noreferrer">
                <Button variant="ghost" size="sm" className="p-1.5 sm:p-2 hover:bg-white/10 h-auto">
                  <Twitter className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-zinc-400" />
                </Button>
              </a>
              <a href="https://discord.gg/nWv5h3gUky" target="_blank" rel="noopener noreferrer">
                <Button variant="ghost" size="sm" className="p-1.5 sm:p-2 hover:bg-white/10 h-auto">
                  <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-zinc-400" viewBox="0 0 24 24" fill="currentColor"><path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03z"/></svg>
                </Button>
              </a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}