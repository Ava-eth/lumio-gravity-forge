import { Twitter } from "lucide-react";
import { FaDiscord } from "react-icons/fa";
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
  const { usdPrice, isLoading } = useGTokenPrice();
  const { chain } = useAccount();
  const isMonad = chain?.id === monadChain.id;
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
                  <FaDiscord className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-zinc-400" />
                </Button>
              </a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}