import { useAccount, useSwitchChain } from 'wagmi';
import { Button } from '@/components/ui/button';
import { gravityChain } from '@/config/wagmi';
import gravityLogo from '@/assets/gravity-logo.png';
import { AlertCircle } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export function NetworkSwitcher() {
  const { chain, isConnected } = useAccount();
  const { switchChain } = useSwitchChain();

  // Don't show if not connected
  if (!isConnected) {
    return null;
  }

  const isOnGravityChain = chain?.id === gravityChain.id;

  const handleNetworkSwitch = () => {
    if (switchChain && !isOnGravityChain) {
      switchChain({ chainId: gravityChain.id });
    }
  };

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleNetworkSwitch}
            className={`h-10 w-10 p-0 rounded-full transition-all duration-300 ${
              isOnGravityChain
                ? 'ring-2 ring-green-500 hover:ring-green-400'
                : 'ring-2 ring-yellow-500 hover:ring-yellow-400 animate-pulse'
            }`}
          >
            {isOnGravityChain ? (
              <img
                src={gravityLogo}
                alt="Gravity Chain"
                className="h-6 w-6 rounded-full"
              />
            ) : (
              <div className="relative">
                <AlertCircle className="h-6 w-6 text-yellow-500" />
              </div>
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="bg-background border border-border">
          <p className="text-sm">
            {isOnGravityChain ? (
              <span className="text-green-500 font-medium">Connected to Gravity Chain</span>
            ) : (
              <span className="text-yellow-500 font-medium">
                {chain?.name || 'Unknown Network'} - Click to switch to Gravity
              </span>
            )}
          </p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
