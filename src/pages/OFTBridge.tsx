import { useState, useEffect, useMemo } from 'react';
import { useAccount, useWriteContract, useWaitForTransactionReceipt, useReadContract, useChainId } from 'wagmi';
import { parseEther, formatEther, pad, numberToHex } from 'viem';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';
import { Loader2, ArrowRight, Flame, Coins, Shield, Zap, ExternalLink, Info, Globe } from 'lucide-react';
import { LZ_DESTINATION_CHAINS, LZ_ENDPOINTS, LUMIO_OFT_ABI } from '@/config/layerzero';
import { getChainById } from '@/config/chains';
import { Navbar } from '@/components/layout/navbar';
import { rewardSwapBridge } from '@/lib/swapBridgeRewards';
import { BridgeHistory } from '@/components/bridge/BridgeHistory';

// Deployed OFT contracts per chain
const OFT_CONTRACTS: Record<number, `0x${string}`> = {
  1625: '0x2bd0F7dFF50Fc8AAc488A2FFA9306a301F4f9D1A', // Gravity
  8453: '0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc', // Base
  10143: '0x3ce111684E1d168cedd1C2EF4259591b7c357FD7', // Monad
};


export default function OFTBridge() {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const [amount, setAmount] = useState('');
  const [recipient, setRecipient] = useState('');
  const [selectedChain, setSelectedChain] = useState<string>(String(LZ_DESTINATION_CHAINS[0].eid));
  const [quotedFee, setQuotedFee] = useState<bigint | null>(null);
  const [isQuoting, setIsQuoting] = useState(false);

  // Resolve OFT contract for current chain
  const OFT_CONTRACT_ADDRESS = useMemo(() => {
    return (OFT_CONTRACTS[chainId] ?? '0x0000000000000000000000000000000000000000') as `0x${string}`;
  }, [chainId]);

  const selectedDst = LZ_DESTINATION_CHAINS.find(c => String(c.eid) === selectedChain);
  const recipientAddr = (recipient || address || '') as `0x${string}`;

  // Read token info
  const { data: tokenName } = useReadContract({
    address: OFT_CONTRACT_ADDRESS,
    abi: LUMIO_OFT_ABI,
    functionName: 'name',
  });

  const { data: tokenSymbol } = useReadContract({
    address: OFT_CONTRACT_ADDRESS,
    abi: LUMIO_OFT_ABI,
    functionName: 'symbol',
  });

  const { data: tokenBalance } = useReadContract({
    address: OFT_CONTRACT_ADDRESS,
    abi: LUMIO_OFT_ABI,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
  });

  const { data: totalSupply } = useReadContract({
    address: OFT_CONTRACT_ADDRESS,
    abi: LUMIO_OFT_ABI,
    functionName: 'totalSupply',
  });

  const { data: isPeerSet } = useReadContract({
    address: OFT_CONTRACT_ADDRESS,
    abi: LUMIO_OFT_ABI,
    functionName: 'isPeerSet',
    args: selectedDst ? [selectedDst.eid] : undefined,
  });

  // Write contract for send
  const { writeContract, data: sendHash, isPending: isSending, error: sendError } = useWriteContract();
  const { isLoading: isConfirming, isSuccess: isSendSuccess } = useWaitForTransactionReceipt({ hash: sendHash });

  useEffect(() => {
    if (isSendSuccess && sendHash) {
      toast.success('Cross-chain transfer initiated!', {
        description: `Track on LayerZero Scan: https://layerzeroscan.com/tx/${sendHash}`,
      });

      // Award LP — flat Tier 1 (no reliable USD price for LUMIO yet)
      if (address) {
        rewardSwapBridge({
          kind: 'oft_bridge',
          walletAddress: address,
          txHash: sendHash,
          label: 'LUMIO OFT bridge',
        }).then((lp) => {
          if (lp > 0) {
            toast.success(`+${lp} LP earned`, { description: 'Reward for bridging LUMIO.' });
          }
        });
      }

      setAmount('');
      setQuotedFee(null);
    }
  }, [isSendSuccess, sendHash]);

  useEffect(() => {
    if (sendError) {
      const msg = sendError.message || '';
      if (msg.includes('User rejected') || msg.includes('user rejected')) {
        toast.info('Transaction cancelled');
      } else {
        toast.error('Transfer failed', { description: msg.slice(0, 200) });
      }
    }
  }, [sendError]);

  // Quote fee
  const handleQuote = async () => {
    if (!amount || !selectedDst || !recipientAddr) return;
    setIsQuoting(true);

    try {
      const amountWei = parseEther(amount);
      const toBytes32 = pad(recipientAddr as `0x${string}`, { size: 32 });
      const minAmount = (amountWei * 95n) / 100n; // 5% slippage

      // Use wagmi's readContract directly for quote
      const sendParam = {
        dstEid: selectedDst.eid,
        to: toBytes32,
        amountLD: amountWei,
        minAmountLD: minAmount,
        extraOptions: '0x' as `0x${string}`,
        composeMsg: '0x' as `0x${string}`,
        oftCmd: '0x' as `0x${string}`,
      };

      // We'll simulate the quote by reading from contract
      // In production, use the quoteSend view function
      toast.info('Quote functionality requires deployed contract', {
        description: 'Deploy the OFT contract first, then quotes will work automatically.',
      });
      setQuotedFee(parseEther('0.01')); // Placeholder fee
    } catch (err: any) {
      toast.error('Quote failed', { description: err.message?.slice(0, 200) });
    } finally {
      setIsQuoting(false);
    }
  };

  // Send tokens
  const handleSend = async () => {
    if (!amount || !selectedDst || !recipientAddr || !quotedFee) return;

    const amountWei = parseEther(amount);
    const toBytes32 = pad(recipientAddr as `0x${string}`, { size: 32 });
    const minAmount = (amountWei * 95n) / 100n;

    const currentChain = getChainById(chainId);
    writeContract({
      address: OFT_CONTRACT_ADDRESS,
      abi: LUMIO_OFT_ABI,
      functionName: 'send',
      account: address!,
      chain: currentChain as any,
      args: [
        {
          dstEid: selectedDst.eid,
          to: toBytes32,
          amountLD: amountWei,
          minAmountLD: minAmount,
          extraOptions: '0x' as `0x${string}`,
          composeMsg: '0x' as `0x${string}`,
          oftCmd: '0x' as `0x${string}`,
        },
        {
          nativeFee: quotedFee,
          lzTokenFee: 0n,
        },
        recipientAddr,
      ],
      value: quotedFee,
    });
  };

  const isContractDeployed = OFT_CONTRACT_ADDRESS !== '0x0000000000000000000000000000000000000000';

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-3 mb-3">
            <Globe className="h-8 w-8 text-primary" />
            <h1 className="text-3xl font-bold">LayerZero OFT Bridge</h1>
          </div>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            Cross-chain token transfers using LayerZero V2 burn-and-mint pattern.
            Burn tokens on Gravity, mint on the destination chain.
          </p>
        </div>

        {/* Contract Status */}
        {!isContractDeployed && (
          <Card className="mb-6 border-destructive/30 bg-destructive/5">
            <CardContent className="pt-6">
              <div className="flex items-start gap-3">
                <Info className="h-5 w-5 text-destructive mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-semibold text-destructive">Contract Not Deployed</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Deploy <code className="text-xs bg-muted px-1 py-0.5 rounded">LumioOFTToken</code> on Gravity using Remix or Hardhat with the Endpoint V2
                    address: <code className="text-xs bg-muted px-1 py-0.5 rounded">0x1a44...728c</code>, then update the contract address in this page.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="grid gap-6 md:grid-cols-2">
          {/* Token Info Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Coins className="h-5 w-5 text-primary" />
                Token Info
              </CardTitle>
              <CardDescription>OFT token details on Gravity</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-muted/50 rounded-lg p-3">
                  <p className="text-xs text-muted-foreground">Name</p>
                  <p className="font-semibold text-sm">{tokenName as string || '—'}</p>
                </div>
                <div className="bg-muted/50 rounded-lg p-3">
                  <p className="text-xs text-muted-foreground">Symbol</p>
                  <p className="font-semibold text-sm">{tokenSymbol as string || '—'}</p>
                </div>
                <div className="bg-muted/50 rounded-lg p-3">
                  <p className="text-xs text-muted-foreground">Your Balance</p>
                  <p className="font-semibold text-sm">
                    {tokenBalance ? formatEther(tokenBalance as bigint) : '0'}
                  </p>
                </div>
                <div className="bg-muted/50 rounded-lg p-3">
                  <p className="text-xs text-muted-foreground">Total Supply</p>
                  <p className="font-semibold text-sm">
                    {totalSupply ? formatEther(totalSupply as bigint) : '0'}
                  </p>
                </div>
              </div>

              <Separator />

              <div>
                <p className="text-xs text-muted-foreground mb-2">LayerZero Gravity Config</p>
                <div className="space-y-1 text-xs font-mono">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Endpoint ID</span>
                    <span>{LZ_ENDPOINTS.gravity.eid}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Chain ID</span>
                    <span>{LZ_ENDPOINTS.gravity.chainId}</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* How It Works Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Zap className="h-5 w-5 text-primary" />
                How It Works
              </CardTitle>
              <CardDescription>Burn & Mint OFT Pattern</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive text-xs font-bold">1</div>
                  <div>
                    <p className="font-medium text-sm flex items-center gap-1">
                      <Flame className="h-3.5 w-3.5" /> Burn on Gravity
                    </p>
                    <p className="text-xs text-muted-foreground">Tokens are burned from your wallet on source chain</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold">2</div>
                  <div>
                    <p className="font-medium text-sm flex items-center gap-1">
                      <ArrowRight className="h-3.5 w-3.5" /> LayerZero Message
                    </p>
                    <p className="text-xs text-muted-foreground">DVNs verify and relay the cross-chain message</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent/50 text-accent-foreground text-xs font-bold">3</div>
                  <div>
                    <p className="font-medium text-sm flex items-center gap-1">
                      <Coins className="h-3.5 w-3.5" /> Mint on Destination
                    </p>
                    <p className="text-xs text-muted-foreground">Equal tokens are minted on the destination chain</p>
                  </div>
                </div>
              </div>

              <Separator />

              <div className="bg-muted/50 rounded-lg p-3">
                <p className="text-xs font-medium mb-1">🔒 Security Features</p>
                <ul className="text-xs text-muted-foreground space-y-0.5">
                  <li>• Peer verification (only registered OFTs)</li>
                  <li>• Rate limiting per destination chain</li>
                  <li>• Slippage protection (5% default)</li>
                  <li>• Pausable emergency stop</li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Send Card */}
        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ArrowRight className="h-5 w-5 text-primary" />
              Send Tokens Cross-Chain
            </CardTitle>
            <CardDescription>
              Burn tokens on Gravity and mint on the destination chain
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {/* Destination Chain */}
            <div className="space-y-2">
              <Label>Destination Chain</Label>
              <Select value={selectedChain} onValueChange={setSelectedChain}>
                <SelectTrigger>
                  <SelectValue placeholder="Select chain" />
                </SelectTrigger>
                <SelectContent>
                  {LZ_DESTINATION_CHAINS.map(chain => (
                    <SelectItem key={chain.eid} value={String(chain.eid)}>
                      <div className="flex items-center gap-2">
                        <span>{chain.name}</span>
                        <Badge variant="outline" className="text-[10px]">EID: {chain.eid}</Badge>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedDst && isPeerSet !== undefined && (
                <div className="flex items-center gap-1 text-xs">
                  <Shield className={`h-3 w-3 ${isPeerSet ? 'text-green-500' : 'text-destructive'}`} />
                  <span className={isPeerSet ? 'text-green-500' : 'text-destructive'}>
                    {isPeerSet ? 'Peer configured ✓' : 'Peer not set — owner must call setPeer()'}
                  </span>
                </div>
              )}
            </div>

            {/* Amount */}
            <div className="space-y-2">
              <Label>Amount</Label>
              <Input
                type="number"
                placeholder="e.g. 1000"
                value={amount}
                onChange={(e) => { setAmount(e.target.value); setQuotedFee(null); }}
                min="0"
              />
              {tokenBalance && (
                <p className="text-xs text-muted-foreground">
                  Balance: {formatEther(tokenBalance as bigint)} {tokenSymbol as string || 'tokens'}
                  <button
                    className="ml-2 text-primary hover:underline"
                    onClick={() => setAmount(formatEther(tokenBalance as bigint))}
                  >
                    Max
                  </button>
                </p>
              )}
            </div>

            {/* Recipient */}
            <div className="space-y-2">
              <Label>Recipient Address (optional, defaults to your wallet)</Label>
              <Input
                placeholder={address || '0x...'}
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
              />
            </div>

            {/* Quote & Fee */}
            {quotedFee !== null && (
              <div className="bg-muted/50 rounded-lg p-3 flex justify-between items-center">
                <span className="text-sm text-muted-foreground">LayerZero Fee</span>
                <span className="font-mono text-sm font-semibold">
                  {formatEther(quotedFee)} G
                </span>
              </div>
            )}

            {/* Actions */}
            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={handleQuote}
                disabled={!isConnected || !amount || isQuoting || !isContractDeployed}
                className="flex-1"
              >
                {isQuoting ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Quoting...</>
                ) : (
                  'Get Quote'
                )}
              </Button>
              <Button
                onClick={handleSend}
                disabled={!isConnected || !amount || !quotedFee || isSending || isConfirming || !isContractDeployed}
                className="flex-1"
              >
                {isSending || isConfirming ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> {isSending ? 'Sending...' : 'Confirming...'}</>
                ) : (
                  <>
                    <Flame className="mr-2 h-4 w-4" />
                    Burn & Send
                  </>
                )}
              </Button>
            </div>

            {!isConnected && (
              <p className="text-sm text-center text-muted-foreground">
                Connect your wallet to send tokens cross-chain
              </p>
            )}
          </CardContent>
        </Card>

        {/* Deployment Guide */}
        <Card className="mt-6 border-primary/20">
          <CardHeader>
            <CardTitle className="text-lg">Deployment Guide</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="space-y-2">
              <p className="font-medium">1. Deploy on Gravity (Source Chain)</p>
              <pre className="bg-muted rounded-lg p-3 text-xs overflow-x-auto">
{`// In Remix or Hardhat, deploy LumioOFTToken:
constructor(
  "MyToken",             // name
  "MTK",                 // symbol
  18,                    // decimals
  "${LZ_ENDPOINTS.gravity.endpointV2}",  // LZ Endpoint V2
  deployer_address,      // owner
  1000000                // initial supply (1M tokens)
)`}
              </pre>
            </div>

            <div className="space-y-2">
              <p className="font-medium">2. Deploy on Destination (e.g. Base)</p>
              <pre className="bg-muted rounded-lg p-3 text-xs overflow-x-auto">
{`// Same contract, deployed on Base with Base's LZ Endpoint:
constructor(
  "MyToken",
  "MTK",
  18,
  "${LZ_ENDPOINTS.base.endpointV2}",  // Base LZ Endpoint V2
  deployer_address,
  0                      // No initial supply on destination
)`}
              </pre>
            </div>

            <div className="space-y-2">
              <p className="font-medium">3. Set Peers (Both Chains)</p>
              <pre className="bg-muted rounded-lg p-3 text-xs overflow-x-auto">
{`// On Gravity contract:
setPeer(${LZ_ENDPOINTS.base.eid}, bytes32(base_contract_address))

// On Base contract:
setPeer(${LZ_ENDPOINTS.gravity.eid}, bytes32(gravity_contract_address))`}
              </pre>
            </div>

            <div className="space-y-2">
              <p className="font-medium">4. Test Transfer</p>
              <p className="text-muted-foreground text-xs">
                Use this page to burn tokens on Gravity → they'll be minted on the destination chain.
                Track via{' '}
                <a
                  href="https://layerzeroscan.com"
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary hover:underline inline-flex items-center gap-1"
                >
                  LayerZero Scan <ExternalLink className="h-3 w-3" />
                </a>
              </p>
            </div>
          </CardContent>
        </Card>

        <div className="mt-6 max-w-2xl mx-auto">
          <BridgeHistory walletAddress={address} kind="oft_bridge" />
        </div>
      </div>
    </div>
  );
}
