import { useState } from 'react';
import { useAccount } from 'wagmi';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Scan, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { createPublicClient, http } from 'viem';
import { gravityChain } from '@/config/wagmi';
import { supabase } from '@/integrations/supabase/client';

const ERC721_TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'
const ERC1155_TRANSFER_SINGLE_TOPIC = '0xc3d58168c5ae7397731d063d5bbf3d657854427343f4c083240f7aacaa2d0f62'

const publicClient = createPublicClient({
  chain: gravityChain,
  transport: http()
})

async function scanWalletForCollections(walletAddress: string) {
  const latest = Number(await publicClient.getBlockNumber())
  const scanRange = 10000 // Last 10k blocks
  const chunkSize = 2000 // RPC limit is 2K blocks per request
  const fromBlock = Math.max(0, latest - scanRange)
  
  const collectionsFound = new Set<string>()
  
  // Scan in chunks to avoid RPC limits
  for (let start = fromBlock; start <= latest; start += chunkSize) {
    const end = Math.min(start + chunkSize - 1, latest)
    
    // Query ERC721 Transfer events TO this wallet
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
    })
    
    for (const log of erc721Logs) {
      if (log.address) {
        collectionsFound.add(log.address.toLowerCase())
      }
    }
    
    // Query ERC1155 TransferSingle events TO this wallet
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
    })
    
    for (const log of erc1155Logs) {
      if (log.address) {
        collectionsFound.add(log.address.toLowerCase())
      }
    }
    
    // Small delay to avoid rate limiting
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  
  // Upsert to database
  let newCollections = 0
  for (const addr of collectionsFound) {
    const { data: existing } = await supabase
      .from('public_contracts')
      .select('contract_address')
      .eq('contract_address', addr)
      .single()
    
    const { error } = await supabase
      .from('public_contracts')
      .upsert({
        contract_address: addr,
        contract_type: 'ERC721',
        metadata: {
          discoveredVia: 'user-wallet-scan',
          walletAddress,
          timestamp: new Date().toISOString()
        }
      }, {
        onConflict: 'contract_address'
      })
    
    if (!error && !existing) {
      newCollections++
    }
  }
  
  return {
    totalCollections: collectionsFound.size,
    newCollections
  }
}

export function WalletScanButton() {
  const { address, isConnected } = useAccount();
  const { toast } = useToast();
  const [isScanning, setIsScanning] = useState(false);
  const [scanResult, setScanResult] = useState<{
    collections: number;
    newCollections: number;
  } | null>(null);

  const handleScan = async () => {
    if (!address) {
      toast({
        title: 'Wallet not connected',
        description: 'Please connect your wallet first',
        variant: 'destructive'
      });
      return;
    }

    setIsScanning(true);
    setScanResult(null);

    try {
      const result = await scanWalletForCollections(address);
      
      setScanResult({
        collections: result.totalCollections,
        newCollections: result.newCollections
      });

      toast({
        title: 'Wallet scan complete!',
        description: `Found ${result.totalCollections} collections, added ${result.newCollections} new ones to the indexer`,
      });
    } catch (error) {
      console.error('Error scanning wallet:', error);
      toast({
        title: 'Scan failed',
        description: 'There was an error scanning your wallet. Please try again.',
        variant: 'destructive'
      });
    } finally {
      setIsScanning(false);
    }
  };

  return (
    <Card className="border-green-500/20 bg-green-500/5">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Scan className="w-5 h-5 text-green-500" />
          Scan Your Wallet
        </CardTitle>
        <CardDescription>
          Discover all NFT collections in your wallet and add them to the marketplace
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg">
          <p className="text-sm text-blue-600 dark:text-blue-400">
            <strong>First time here?</strong> Click the button below to scan your wallet. 
            This will discover all your NFT collections and make them visible in the "Wallet NFTs" tab.
          </p>
        </div>

        <Button 
          onClick={handleScan} 
          disabled={!isConnected || isScanning}
          className="w-full"
          size="lg"
          variant={scanResult ? "outline" : "default"}
        >
          {isScanning ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Scanning your wallet...
            </>
          ) : (
            <>
              <Scan className="w-4 h-4 mr-2" />
              {scanResult ? 'Scan Again' : 'Scan My Wallet Now'}
            </>
          )}
        </Button>

        {scanResult && (
          <div className="mt-4 p-4 bg-green-500/10 border border-green-500/20 rounded-lg">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-green-500 mt-0.5" />
              <div className="flex-1 space-y-1">
                <p className="text-sm font-medium text-green-600 dark:text-green-400">
                  Scan successful!
                </p>
                <div className="text-xs text-muted-foreground space-y-1">
                  <div className="flex justify-between">
                    <span>Collections found:</span>
                    <span className="font-mono font-semibold">{scanResult.collections}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>New collections added:</span>
                    <span className="font-mono font-semibold text-green-600 dark:text-green-400">
                      {scanResult.newCollections}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {!isConnected && (
          <div className="flex items-start gap-2 p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-lg">
            <AlertCircle className="w-4 h-4 text-yellow-600 dark:text-yellow-400 mt-0.5" />
            <p className="text-xs text-yellow-600 dark:text-yellow-400">
              Connect your wallet to scan for NFT collections
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
