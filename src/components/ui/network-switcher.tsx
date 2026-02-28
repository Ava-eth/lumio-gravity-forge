import { useAccount, useSwitchChain } from 'wagmi';
import { Button } from '@/components/ui/button';
import { gravityChain, baseChain } from '@/config/chains';
import { isSupportedChain } from '@/config/chains';
import gravityLogo from '@/assets/gravity-logo.png';
import baseLogo from '@/assets/base-logo.png';
import { AlertCircle, ChevronDown } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const CHAIN_CONFIG = [
  { chain: gravityChain, logo: gravityLogo, label: 'Gravity' },
  { chain: baseChain, logo: baseLogo, label: 'Base' },
];

export function NetworkSwitcher() {
  const { chain, isConnected } = useAccount();
  const { switchChain } = useSwitchChain();

  if (!isConnected) return null;

  const isSupported = isSupportedChain(chain?.id);
  const currentChainConfig = CHAIN_CONFIG.find(c => c.chain.id === chain?.id);

  return (
    <DropdownMenu>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className={`h-10 gap-1.5 px-2 rounded-full transition-all duration-300 ${
                  isSupported
                    ? 'ring-2 ring-green-500 hover:ring-green-400'
                    : 'ring-2 ring-yellow-500 hover:ring-yellow-400 animate-pulse'
                }`}
              >
                {currentChainConfig ? (
                  <img
                    src={currentChainConfig.logo}
                    alt={currentChainConfig.label}
                    className="h-6 w-6 rounded-full"
                  />
                ) : (
                  <AlertCircle className="h-6 w-6 text-yellow-500" />
                )}
                <ChevronDown className="h-3 w-3 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="bg-background border border-border">
            <p className="text-sm">
              {isSupported ? (
                <span className="text-green-500 font-medium">
                  Connected to {currentChainConfig?.label}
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

      <DropdownMenuContent align="end" className="w-48 bg-background border-border z-[100]">
        {CHAIN_CONFIG.map(({ chain: c, logo, label }) => (
          <DropdownMenuItem
            key={c.id}
            onClick={() => switchChain?.({ chainId: c.id })}
            className="flex items-center gap-2 cursor-pointer"
          >
            <img src={logo} alt={label} className="h-5 w-5 rounded-full" />
            <span className={chain?.id === c.id ? 'font-semibold text-foreground' : ''}>
              {label}
            </span>
            {chain?.id === c.id && (
              <span className="ml-auto text-xs text-green-500">●</span>
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
