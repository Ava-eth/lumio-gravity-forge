import { useState, useMemo } from 'react';
import { ChainLogo as ChainLogoComponent } from '@/components/ui/token-logo';
import { useAccount, useSwitchChain } from 'wagmi';
import { useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { gravityChain, baseChain, monadChain, isSupportedChain } from '@/config/chains';
import gravityLogo from '@/assets/gravity-logo.png';
import baseLogo from '@/assets/base-logo.png';
import monadLogo from '@/assets/monad-logo.png';
import { AlertCircle, ChevronDown, Search } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useBridgeChains } from '@/hooks/useBridgeChains';
import { cn } from '@/lib/utils';

const APP_CHAIN_CONFIG = [
  { id: gravityChain.id, logo: gravityLogo, label: 'Gravity' },
  { id: baseChain.id, logo: baseLogo, label: 'Base' },
  { id: monadChain.id, logo: monadLogo, label: 'Monad' },
];

/** Routes where all bridge chains should be available */
const BRIDGE_ROUTES = ['/swap', '/bridge'];

export function NetworkSwitcher() {
  const { chain, isConnected } = useAccount();
  const { switchChain } = useSwitchChain();
  const location = useLocation();
  const { chains: bridgeChains } = useBridgeChains();
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);

  if (!isConnected) return null;

  const isBridgePage = BRIDGE_ROUTES.some((r) => location.pathname.startsWith(r));

  // On bridge pages: show all LI.FI chains. Otherwise: Gravity + Base only.
  const isKnown = isBridgePage
    ? bridgeChains.some((c) => c.id === chain?.id)
    : isSupportedChain(chain?.id);

  // Current chain display info — prefer local logos for known chains
  const currentAppChain = APP_CHAIN_CONFIG.find((c) => c.id === chain?.id);
  const currentBridgeChain = bridgeChains.find((c) => c.id === chain?.id);

  // Always prefer local imported logos (reliable) over remote URLs
  const displayLogo = currentAppChain?.logo || currentBridgeChain?.logoURI;
  const displayLabel = currentAppChain?.label || currentBridgeChain?.name || chain?.name;

  return (
    <DropdownMenu open={open} onOpenChange={(v) => { setOpen(v); if (!v) setSearch(''); }}>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className={cn(
                  'h-10 gap-1.5 px-2 rounded-full transition-all duration-300',
                  isKnown
                    ? 'ring-2 ring-green-500 hover:ring-green-400'
                    : 'ring-2 ring-yellow-500 hover:ring-yellow-400 animate-pulse'
                )}
              >
                {isKnown ? (
                  <ChainIcon logoURI={displayLogo} name={displayLabel || ''} coin={displayLabel || '??'} size="h-6 w-6" chainId={chain?.id} />
                ) : (
                  <AlertCircle className="h-6 w-6 text-yellow-500" />
                )}
                <ChevronDown className="h-3 w-3 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="bg-background border border-border">
            <p className="text-sm">
              {isKnown ? (
                <span className="text-green-500 font-medium">
                  Connected to {displayLabel}
                </span>
              ) : (
                <span className="text-yellow-500 font-medium">
                  {chain?.name || 'Unknown Network'} – Switch to a supported chain
                </span>
              )}
            </p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>

      <DropdownMenuContent align="end" className="w-56 bg-background border-border z-[100] p-0">
        {isBridgePage ? (
          <BridgeChainList
            bridgeChains={bridgeChains}
            currentChainId={chain?.id}
            search={search}
            onSearchChange={setSearch}
            onSelect={(id) => { switchChain?.({ chainId: id }); setOpen(false); }}
          />
        ) : (
          <div className="p-1">
            {APP_CHAIN_CONFIG.map(({ id, logo, label }) => (
              <button
                key={id}
                onClick={() => { switchChain?.({ chainId: id }); setOpen(false); }}
                className="flex items-center gap-2 cursor-pointer w-full px-2.5 py-2 rounded-lg text-sm hover:bg-muted/80 transition-colors"
              >
                <img src={logo} alt={label} className="h-5 w-5 rounded-full" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                <span className={chain?.id === id ? 'font-semibold text-foreground' : ''}>
                  {label}
                </span>
                {chain?.id === id && (
                  <span className="ml-auto text-xs text-green-500">●</span>
                )}
              </button>
            ))}
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Known chain logo fallbacks */
const CHAIN_LOGO_FALLBACKS: Record<number, string> = {
  1: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png',
  56: 'https://assets.coingecko.com/coins/images/825/small/bnb-icon2_2x.png',
  137: 'https://assets.coingecko.com/coins/images/4713/small/polygon.png',
  42161: 'https://assets.coingecko.com/coins/images/16547/small/photo_2023-03-29_21.47.00.jpeg',
  10: 'https://assets.coingecko.com/coins/images/25244/small/Optimism.png',
  8453: 'https://assets.coingecko.com/asset_platforms/images/131/small/base.jpeg',
  43114: 'https://assets.coingecko.com/coins/images/12559/small/Avalanche_Circle_RedWhite_Trans.png',
  250: 'https://assets.coingecko.com/coins/images/4001/small/Fantom_round.png',
  1625: 'https://assets.gravity.xyz/token_logo.png',
  100: 'https://assets.coingecko.com/coins/images/11062/small/Identity-Primary-DarkBG.png',
  324: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png',
  59144: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png',
  534352: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png',
  5000: 'https://assets.coingecko.com/coins/images/30980/small/token-logo.png',
  42220: 'https://assets.coingecko.com/coins/images/11090/small/InjssVmx_400x400.jpg',
  81457: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png',
  34443: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png',
  143: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png', // Monad placeholder
};

/** Image with gradient fallback for chain logos */
function ChainIcon({ logoURI, name, coin, size = 'h-5 w-5', chainId }: { logoURI?: string; name: string; coin: string; size?: string; chainId?: number }) {
  return <ChainLogoComponent src={logoURI} fallbackSrc={chainId ? CHAIN_LOGO_FALLBACKS[chainId] : undefined} alt={name} fallback={coin || name} size={size} />;
}

/** Scrollable chain list with search for bridge pages */
function BridgeChainList({
  bridgeChains,
  currentChainId,
  search,
  onSearchChange,
  onSelect,
}: {
  bridgeChains: Array<{ id: number; name: string; coin: string; logoURI: string }>;
  currentChainId?: number;
  search: string;
  onSearchChange: (v: string) => void;
  onSelect: (chainId: number) => void;
}) {
  const filtered = useMemo(() => {
    if (!search) return bridgeChains;
    const q = search.toLowerCase();
    return bridgeChains.filter(
      (c) => c.name.toLowerCase().includes(q) || c.coin.toLowerCase().includes(q)
    );
  }, [bridgeChains, search]);

  return (
    <div>
      <div className="p-2 border-b border-border/40">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Search networks..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="h-8 text-xs pl-8"
            autoFocus
          />
        </div>
      </div>
      <div className="max-h-72 overflow-y-auto p-1">
        {filtered.map((c) => (
          <button
            key={c.id}
            onClick={() => onSelect(c.id)}
            className={cn(
              'flex items-center gap-2.5 w-full px-2.5 py-2 rounded-lg text-sm transition-colors',
              currentChainId === c.id ? 'bg-primary/10 text-primary' : 'hover:bg-muted/80'
            )}
          >
            <ChainIcon logoURI={c.logoURI} name={c.name} coin={c.coin} size="h-5 w-5" chainId={c.id} />
            <span className="font-medium">{c.name}</span>
            <span className="text-xs text-muted-foreground ml-auto">{c.coin}</span>
            {currentChainId === c.id && (
              <span className="text-xs text-green-500">●</span>
            )}
          </button>
        ))}
        {filtered.length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-4">No networks found</p>
        )}
      </div>
    </div>
  );
}
