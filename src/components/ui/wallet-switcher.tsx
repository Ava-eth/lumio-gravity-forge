import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { ChevronDown, Wallet, Smartphone, Globe } from "lucide-react";
import { useWallet } from "@/hooks/useWallet";

interface WalletSwitcherProps {
  variant?: "default" | "outline" | "ghost";
  size?: "default" | "sm" | "lg";
}

export function WalletSwitcher({ variant = "outline", size = "sm" }: WalletSwitcherProps) {
  const { isConnected, connectWallet, disconnectWallet, loading, connectors } = useWallet();
  const [isOpen, setIsOpen] = useState(false);

  const getConnectorIcon = (connectorName: string) => {
    switch (connectorName.toLowerCase()) {
      case 'metamask':
        return <Wallet className="w-4 h-4" />;
      case 'walletconnect':
        return <Smartphone className="w-4 h-4" />;
      case 'injected':
        return <Globe className="w-4 h-4" />;
      default:
        return <Wallet className="w-4 h-4" />;
    }
  };

  const handleConnectorSelect = async (connectorId: string) => {
    if (isConnected) {
      disconnectWallet();
      // Wait a moment before connecting to new wallet
      setTimeout(() => {
        connectWallet(connectorId);
      }, 100);
    } else {
      await connectWallet(connectorId);
    }
    setIsOpen(false);
  };

  if (!isConnected) {
    return (
      <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
        <DropdownMenuTrigger asChild>
          <Button 
            variant={variant} 
            size={size} 
            disabled={loading}
            className="flex items-center gap-2"
          >
            <Wallet className="w-4 h-4" />
            {loading ? 'Connecting...' : 'Connect Wallet'}
            <ChevronDown className="w-3 h-3" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48 bg-background border-border z-[100]">
          {connectors.map((connector) => (
            <DropdownMenuItem
              key={connector.id}
              onClick={() => handleConnectorSelect(connector.id)}
              className="flex items-center gap-2 cursor-pointer"
            >
              {getConnectorIcon(connector.name)}
              {connector.name}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button 
          variant={variant} 
          size={size}
          className="flex items-center gap-2"
        >
          <Wallet className="w-4 h-4" />
          Switch Wallet
          <ChevronDown className="w-3 h-3" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48 bg-background border-border z-[100]">
        {connectors.map((connector) => (
          <DropdownMenuItem
            key={connector.id}
            onClick={() => handleConnectorSelect(connector.id)}
            className="flex items-center gap-2 cursor-pointer"
          >
            {getConnectorIcon(connector.name)}
            Switch to {connector.name}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => {
            disconnectWallet();
            setIsOpen(false);
          }}
          className="flex items-center gap-2 cursor-pointer text-destructive"
        >
          <Wallet className="w-4 h-4" />
          Disconnect Wallet
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}