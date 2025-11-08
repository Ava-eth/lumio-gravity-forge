import { ReactNode, useEffect, useRef } from 'react';
import { WagmiProvider, useAccount, useSwitchChain } from 'wagmi';
import { config } from '@/config/wagmi';
import { WalletContext, useWalletConnection } from '@/hooks/useWallet';
import { gravityChain } from '@/config/wagmi';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { createPublicClient, http } from 'viem';

interface WalletProviderProps {
  children: ReactNode;
}
const GRAVITY_CHAIN_ID_DEC = 1625;

// Event signatures for NFT detection
const ERC721_TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const ERC1155_TRANSFER_SINGLE_TOPIC = '0xc3d58168c5ae7397731d063d5bbf3d657854427343f4c083240f7aacaa2d0f62';

const publicClient = createPublicClient({
  chain: gravityChain,
  transport: http()
});

// Background wallet scanner - runs silently on signup
async function scanWalletBackground(walletAddress: string) {
  try {
    console.log('🔍 Background scan started for:', walletAddress);
    
    const latest = Number(await publicClient.getBlockNumber());
    const scanRange = 20000; // Scan last 20k blocks on signup
    const chunkSize = 2000;
    const fromBlock = Math.max(0, latest - scanRange);
    
    const collectionsFound = new Set<string>();
    
    for (let start = fromBlock; start <= latest; start += chunkSize) {
      const end = Math.min(start + chunkSize - 1, latest);
      
      // ERC721 transfers to this wallet
      const erc721Logs = await publicClient.getLogs({
        fromBlock: BigInt(start),
        toBlock: BigInt(end),
        event: {
          type: 'event',
          name: 'Transfer',
          inputs: [
            { type: 'address', indexed: true, name: 'from' },
            { type: 'address', indexed: true, name: 'to' },
            { type: 'uint256', indexed: true, name: 'tokenId' }
          ]
        },
        args: {
          to: walletAddress as `0x${string}`
        }
      });
      
      for (const log of erc721Logs) {
        if (log.address) collectionsFound.add(log.address.toLowerCase());
      }
      
      // ERC1155 transfers to this wallet
      const erc1155Logs = await publicClient.getLogs({
        fromBlock: BigInt(start),
        toBlock: BigInt(end),
        event: {
          type: 'event',
          name: 'TransferSingle',
          inputs: [
            { type: 'address', indexed: true, name: 'operator' },
            { type: 'address', indexed: true, name: 'from' },
            { type: 'address', indexed: true, name: 'to' },
            { type: 'uint256', indexed: false, name: 'id' },
            { type: 'uint256', indexed: false, name: 'value' }
          ]
        },
        args: {
          to: walletAddress as `0x${string}`
        }
      });
      
      for (const log of erc1155Logs) {
        if (log.address) collectionsFound.add(log.address.toLowerCase());
      }
      
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    // Upsert discovered collections
    if (collectionsFound.size > 0) {
      console.log(`✅ Found ${collectionsFound.size} collections, upserting...`);
      
      for (const addr of collectionsFound) {
        await supabase
          .from('public_contracts')
          .upsert({
            contract_address: addr,
            contract_type: 'ERC721',
            metadata: {
              discoveredVia: 'auto-signup-scan',
              walletAddress,
              timestamp: new Date().toISOString()
            }
          }, {
            onConflict: 'contract_address'
          });
      }
      
      console.log(`✅ Scan complete: ${collectionsFound.size} collections indexed`);
    }
  } catch (error) {
    console.error('Background scan error:', error);
  }
}

function WalletMonitor({ children }: { children: ReactNode }) {
  const { address, chain, isConnected } = useAccount();
  const { switchChain } = useSwitchChain();
  const { toast } = useToast();
  const hasCheckedNetwork = useRef(false);
  const hasCheckedGDomain = useRef(false);
  const hasScannedWallet = useRef(false);

  // Auto-scan wallet for NFT collections on first connect
  useEffect(() => {
    if (address && !hasScannedWallet.current) {
      hasScannedWallet.current = true;
      // Run in background without blocking UI
      scanWalletBackground(address);
    }
  }, [address]);

  // Log wallet changes and fetch .g domain
  useEffect(() => {
    if (address && !hasCheckedGDomain.current) {
      console.log('Wallet connected:', address);
      hasCheckedGDomain.current = true;
      
      const fetchGDomain = async () => {
        try {
          const res = await fetch(
            `https://nameapi.space.id/getName?chainid=${GRAVITY_CHAIN_ID_DEC}&address=${address}`
          );

          if (!res.ok) return;

          const data = await res.json();

          if (data.code === 0 && data.data?.name && data.data.name.endsWith(".g")) {
            // Domain found - set flag to true
            await supabase
              .from('users')
              .update({ 
                has_g_domain: true 
              })
              .eq('wallet_address', address);
          } else {
            // No domain found - set flag to false
            await supabase
              .from('users')
              .update({ 
                has_g_domain: false 
              })
              .eq('wallet_address', address);
          }
        } catch (error) {
          console.error('.g domain fetch error:', error);
        }
      };

      fetchGDomain();
    }
  }, [address]);

  // Force switch to Gravity network on connection
  useEffect(() => {
    // Reset flags when address changes (wallet switch)
    if (address) {
      hasCheckedNetwork.current = false;
      hasCheckedGDomain.current = false;
      hasScannedWallet.current = false;
    }

    if (isConnected && chain && chain.id !== gravityChain.id && !hasCheckedNetwork.current) {
      hasCheckedNetwork.current = true;

      switchChain({ chainId: gravityChain.id }, {
        onError: (error) => {
          console.error('Failed to switch to Gravity network:', error);
          toast({
            title: "Network Switch Required",
            description: "Please manually switch to Gravity network in your wallet",
            variant: "destructive",
          });
        }
      });
    }
  }, [isConnected, chain, switchChain, toast, address]);

  // Reset flags when disconnected
  useEffect(() => {
    if (!isConnected || !address) {
      hasCheckedNetwork.current = false;
      hasCheckedGDomain.current = false;
      hasScannedWallet.current = false;
    }
  }, [isConnected, address]);

  return <>{children}</>;
}

function WalletContextProvider({ children }: { children: ReactNode }) {
  const walletConnection = useWalletConnection();

  return (
    <WalletContext.Provider value={walletConnection}>
      <WalletMonitor>
        {children}
      </WalletMonitor>
    </WalletContext.Provider>
  );
}

export function WalletProvider({ children }: WalletProviderProps) {
  return (
    <WagmiProvider config={config}>
      <WalletContextProvider>
        {children}
      </WalletContextProvider>
    </WagmiProvider>
  );
}