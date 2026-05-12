import { useEffect, useState } from 'react';
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt, useChainId, useSwitchChain } from 'wagmi';
import { parseUnits, formatEther, isAddress, type Address, formatUnits } from 'viem';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2, Power, PauseCircle, PlayCircle, Trash2, TrendingUp, AlertTriangle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { gravityChain, monadChain } from '@/config/chains';
import { getQuickSwapConfigForChain, QUICKSWAP_ABI } from '@/config/quickswap';
import { getQuickSwapTokenLogo } from '@/utils/quickswapTokenLogos';
import { getMultipleTokenPrices } from '@/services/tokenPriceApi';

interface PairData {
  token: Address;
  stable: Address;
  reserveToken: bigint;
  reserveStable: bigint;
  totalShares: bigint;
  active: boolean;
  creator: Address;
  createdAt: bigint;
}

function ChainPanel({ chainId, currency }: { chainId: number; currency: string }) {
  const { address: account } = useAccount();
  const { toast } = useToast();
  const activeChainId = useChainId();
  const { switchChainAsync } = useSwitchChain();
  const cfg = getQuickSwapConfigForChain(chainId);
  const contract = { address: cfg.address as `0x${string}`, abi: QUICKSWAP_ABI, chainId } as const;
  const wrongChain = activeChainId !== chainId;

  // Reads
  const { data: owner } = useReadContract({ ...contract, functionName: 'owner' });
  const { data: treasury, refetch: refetchTreasury } = useReadContract({ ...contract, functionName: 'treasury' });
  const { data: swapFeeBps, refetch: refetchFee } = useReadContract({ ...contract, functionName: 'swapFeeBps' });
  const { data: protocolShareBps, refetch: refetchShare } = useReadContract({ ...contract, functionName: 'protocolFeeShareBps' });
  const { data: paused, refetch: refetchPaused } = useReadContract({ ...contract, functionName: 'paused' });
  const { data: pairCount } = useReadContract({ ...contract, functionName: 'pairCount' });
  const { data: pairsData, refetch: refetchPairs } = useReadContract({
    ...contract,
    functionName: 'getPairsPaginated',
    args: [BigInt(0), BigInt(200)],
  });

  // Writes
  const { writeContractAsync, isPending } = useWriteContract();
  const [hash, setHash] = useState<`0x${string}` | undefined>();
  const { isLoading: isConfirming } = useWaitForTransactionReceipt({ hash });
  const busy = isPending || isConfirming;

  const tx = async (functionName: string, args: any[], successMsg: string, opts?: { confirm?: string }) => {
    try {
      if (opts?.confirm && !window.confirm(opts.confirm)) return;
      if (wrongChain) {
        await switchChainAsync({ chainId });
      }
      const h = await writeContractAsync({ ...contract, functionName, args } as unknown as Parameters<typeof writeContractAsync>[0]);
      setHash(h);
      toast({ title: successMsg, description: `Tx: ${h.slice(0, 10)}...` });
      setTimeout(() => {
        refetchTreasury(); refetchFee(); refetchShare(); refetchPaused(); refetchPairs();
      }, 5000);
    } catch (e: any) {
      toast({ variant: 'destructive', title: 'Transaction failed', description: e?.shortMessage || e?.message });
    }
  };

  // Form state
  const [stableAddr, setStableAddr] = useState('');
  const [stableAllowed, setStableAllowed] = useState(true);
  const [adminAddr, setAdminAddr] = useState('');
  const [adminAllowed, setAdminAllowed] = useState(true);
  const [newSwapFee, setNewSwapFee] = useState('30');
  const [newProtoShare, setNewProtoShare] = useState('1666');
  const [newTreasury, setNewTreasury] = useState('');
  const [pairToken, setPairToken] = useState('');
  const [pairStable, setPairStable] = useState('');
  const [pairTokenAmt, setPairTokenAmt] = useState('');
  const [pairStableAmt, setPairStableAmt] = useState('');
  const [pairStableDecimals, setPairStableDecimals] = useState('6');
  const [deactivatePairId, setDeactivatePairId] = useState('');

  const isOwner = account && owner && (owner as string).toLowerCase() === account.toLowerCase();
  const pairs = (pairsData as unknown as [PairData[], `0x${string}`[]] | undefined);

  // Live token prices (Lumio API → LI.FI fallback) for all pair tokens & stables
  const [prices, setPrices] = useState<Record<string, number>>({});
  useEffect(() => {
    const tokens = (pairs?.[0] || []).flatMap((p) => [p.token, p.stable]);
    const unique = Array.from(new Set(tokens.map((t) => t.toLowerCase())));
    if (unique.length === 0) return;
    let cancelled = false;
    getMultipleTokenPrices(chainId, unique).then((p) => { if (!cancelled) setPrices(p); });
    const id = setInterval(() => {
      getMultipleTokenPrices(chainId, unique).then((p) => { if (!cancelled) setPrices((prev) => ({ ...prev, ...p })); });
    }, 60_000);
    return () => { cancelled = true; clearInterval(id); };
  }, [chainId, pairs]);

  return (
    <div className="space-y-6">
      {wrongChain && (
        <div className="p-3 rounded-md border border-yellow-500/30 bg-yellow-500/10 text-sm flex items-center justify-between gap-3">
          <span className="text-yellow-600 dark:text-yellow-400 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            Wallet is on chain {activeChainId}. Switch to {chainId === monadChain.id ? 'Monad' : 'Gravity'} ({chainId}).
          </span>
          <Button size="sm" variant="outline" onClick={() => switchChainAsync({ chainId }).catch(() => {})}>
            Switch network
          </Button>
        </div>
      )}
      <Card>
        <CardHeader>
          <CardTitle>QuickSwap — {chainId === monadChain.id ? 'Monad' : 'Gravity'}</CardTitle>
          <CardDescription>
            Contract: <code className="text-xs">{cfg.address}</code><br/>
            Owner: <code className="text-xs">{owner as string}</code> {isOwner && <Badge>You</Badge>}<br/>
            Status: {paused ? <Badge variant="destructive">PAUSED</Badge> : <Badge variant="default">ACTIVE</Badge>}
            {' · '}Pairs: {pairCount ? Number(pairCount) : 0}
            {' · '}Swap fee: {swapFeeBps ? Number(swapFeeBps) / 100 : 0}%
            {' · '}Protocol share: {protocolShareBps ? (Number(protocolShareBps) / 100).toFixed(2) : 0}%
            {' · '}Treasury: <code className="text-xs">{treasury as string}</code>
          </CardDescription>
        </CardHeader>
        <CardContent className="flex gap-2">
          <Button disabled={busy || !!paused} variant="outline" onClick={() => tx('pause', [], 'Paused')}>
            <PauseCircle className="w-4 h-4 mr-2" /> Pause
          </Button>
          <Button disabled={busy || !paused} variant="outline" onClick={() => tx('unpause', [], 'Unpaused')}>
            <PlayCircle className="w-4 h-4 mr-2" /> Unpause
          </Button>
        </CardContent>
      </Card>

      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <CardHeader><CardTitle>Allowed Stablecoin</CardTitle><CardDescription>Whitelist USDT/USDC addresses</CardDescription></CardHeader>
          <CardContent className="space-y-2">
            <Input placeholder="0x… stablecoin address" value={stableAddr} onChange={(e) => setStableAddr(e.target.value)} />
            <div className="flex gap-2">
              <Button size="sm" variant={stableAllowed ? 'default' : 'outline'} onClick={() => setStableAllowed(true)}>Allow</Button>
              <Button size="sm" variant={!stableAllowed ? 'default' : 'outline'} onClick={() => setStableAllowed(false)}>Revoke</Button>
            </div>
            <Button disabled={busy || !isAddress(stableAddr)} onClick={() => tx('setAllowedStable', [stableAddr as Address, stableAllowed], 'Stable updated')}>
              {busy ? <Loader2 className="w-4 h-4 animate-spin"/> : 'Update'}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Listing Admin</CardTitle><CardDescription>Grant pair-creation rights</CardDescription></CardHeader>
          <CardContent className="space-y-2">
            <Input placeholder="0x… admin wallet" value={adminAddr} onChange={(e) => setAdminAddr(e.target.value)} />
            <div className="flex gap-2">
              <Button size="sm" variant={adminAllowed ? 'default' : 'outline'} onClick={() => setAdminAllowed(true)}>Grant</Button>
              <Button size="sm" variant={!adminAllowed ? 'default' : 'outline'} onClick={() => setAdminAllowed(false)}>Revoke</Button>
            </div>
            <Button disabled={busy || !isAddress(adminAddr)} onClick={() => tx('setListingAdmin', [adminAddr as Address, adminAllowed], 'Listing admin updated')}>
              {busy ? <Loader2 className="w-4 h-4 animate-spin"/> : 'Update'}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Swap Fee</CardTitle><CardDescription>bps (max 1000 = 10%)</CardDescription></CardHeader>
          <CardContent className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Swap fee bps</Label><Input value={newSwapFee} onChange={(e) => setNewSwapFee(e.target.value)} /></div>
              <div><Label>Protocol share bps</Label><Input value={newProtoShare} onChange={(e) => setNewProtoShare(e.target.value)} /></div>
            </div>
            <Button disabled={busy} onClick={() => tx('setSwapFee', [BigInt(newSwapFee || '0'), BigInt(newProtoShare || '0')], 'Fee updated')}>Update Fee</Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Treasury</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <Input placeholder="0x… new treasury" value={newTreasury} onChange={(e) => setNewTreasury(e.target.value)} />
            <Button disabled={busy || !isAddress(newTreasury)} onClick={() => tx('setTreasury', [newTreasury as Address], 'Treasury updated')}>Update Treasury</Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Create Pair</CardTitle>
          <CardDescription>Seed initial liquidity. Approve token & stable to QuickSwap first.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="grid md:grid-cols-2 gap-2">
            <div><Label>Token address</Label><Input value={pairToken} onChange={(e) => setPairToken(e.target.value)} /></div>
            <div><Label>Stable address (USDT/USDC)</Label><Input value={pairStable} onChange={(e) => setPairStable(e.target.value)} /></div>
            <div><Label>Token amount (18 dec)</Label><Input value={pairTokenAmt} onChange={(e) => setPairTokenAmt(e.target.value)} /></div>
            <div><Label>Stable amount</Label><Input value={pairStableAmt} onChange={(e) => setPairStableAmt(e.target.value)} /></div>
            <div><Label>Stable decimals</Label><Input value={pairStableDecimals} onChange={(e) => setPairStableDecimals(e.target.value)} /></div>
          </div>
          <Button
            disabled={busy || !isAddress(pairToken) || !isAddress(pairStable) || !pairTokenAmt || !pairStableAmt}
            onClick={() => tx(
              'createPair',
              [
                pairToken as Address,
                pairStable as Address,
                parseUnits(pairTokenAmt || '0', 18),
                parseUnits(pairStableAmt || '0', Number(pairStableDecimals) || 6),
              ],
              'Pair created'
            )}
          >Create Pair</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4" /> Pairs & Live Prices ({pairs?.[1]?.length ?? 0})
          </CardTitle>
          <CardDescription>Live token prices via Lumio API (LI.FI fallback). Refreshes every 60s.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {pairs?.[0]?.map((p, i) => {
            const tokenLogo = getQuickSwapTokenLogo(chainId, p.token);
            const stableSymbol = prices[p.stable.toLowerCase()] !== undefined ? 'USDC' : 'USDT';
            const stableLogo = getQuickSwapTokenLogo(chainId, p.stable, stableSymbol);
            const tokenPrice = prices[p.token.toLowerCase()] ?? 0;
            const stablePrice = prices[p.stable.toLowerCase()] ?? 1;
            const reserveT = Number(formatEther(p.reserveToken));
            const reserveS = Number(formatUnits(p.reserveStable, 6));
            // Derived spot price from reserves (token in stable units)
            const spot = reserveT > 0 ? reserveS / reserveT : 0;
            const tvlUsd = reserveT * tokenPrice + reserveS * stablePrice;
            return (
              <div key={pairs[1][i]} className="border rounded-lg p-3 flex items-center justify-between gap-3 hover:bg-muted/30 transition-colors">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="flex -space-x-2">
                    <img src={tokenLogo} alt="token" className="w-8 h-8 rounded-full ring-2 ring-background bg-muted" onError={(e) => ((e.target as HTMLImageElement).style.visibility = 'hidden')} />
                    <img src={stableLogo} alt="stable" className="w-8 h-8 rounded-full ring-2 ring-background bg-muted" onError={(e) => ((e.target as HTMLImageElement).style.visibility = 'hidden')} />
                  </div>
                  <div className="font-mono text-xs flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate">id: {pairs[1][i].slice(0, 10)}…</span>
                      {p.active ? <Badge>active</Badge> : <Badge variant="destructive">inactive</Badge>}
                    </div>
                    <div className="truncate text-muted-foreground">token: {p.token}</div>
                    <div className="truncate text-muted-foreground">stable: {p.stable}</div>
                  </div>
                  <div className="text-xs text-right whitespace-nowrap">
                    <div className="font-semibold text-sm">${spot.toFixed(6)}</div>
                    <div className="text-muted-foreground">spot · TVL ${tvlUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
                    <div className="text-muted-foreground">oracle ${tokenPrice.toFixed(6)}</div>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={busy || !p.active}
                  onClick={() => tx('deactivatePair', [pairs[1][i]], 'Pair deactivated', { confirm: 'Deactivate this pair? Trading will stop immediately.' })}
                >
                  <Trash2 className="w-3 h-3 mr-1"/>Deactivate
                </Button>
              </div>
            );
          })}
          {!pairs?.[0]?.length && <p className="text-sm text-muted-foreground">No pairs yet.</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Manual: Deactivate Pair by ID</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <Input placeholder="0x… pairId (bytes32)" value={deactivatePairId} onChange={(e) => setDeactivatePairId(e.target.value)} />
          <Button variant="destructive" disabled={busy || !deactivatePairId.startsWith('0x')} onClick={() => tx('deactivatePair', [deactivatePairId as `0x${string}`], 'Pair deactivated', { confirm: 'Deactivate this pair? Trading will stop immediately.' })}>
            <Power className="w-4 h-4 mr-2"/>Deactivate
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

export function AdminQuickSwapManager() {
  return (
    <Tabs defaultValue="gravity" className="space-y-4">
      <TabsList>
        <TabsTrigger value="gravity">Gravity</TabsTrigger>
        <TabsTrigger value="monad">Monad</TabsTrigger>
      </TabsList>
      <TabsContent value="gravity"><ChainPanel chainId={gravityChain.id} currency="G" /></TabsContent>
      <TabsContent value="monad"><ChainPanel chainId={monadChain.id} currency="MON" /></TabsContent>
    </Tabs>
  );
}
