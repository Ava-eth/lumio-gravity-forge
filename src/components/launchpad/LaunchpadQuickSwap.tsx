import { useEffect, useMemo, useState } from 'react';
import { useReadContracts } from 'wagmi';
import { formatUnits } from 'viem';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowLeftRight, ExternalLink } from 'lucide-react';
import { gravityChain, monadChain } from '@/config/chains';
import { getQuickSwapConfigForChain, QUICKSWAP_ABI, SUPPORTED_QUICKSWAP_CHAINS } from '@/config/quickswap';
import { getQuickSwapTokenLogo } from '@/utils/quickswapTokenLogos';
import { getLumioTokenPrice } from '@/services/tokenPriceApi';

type PairRow = {
  chainId: number;
  chainName: string;
  pairId: string;
  token: `0x${string}`;
  stable: `0x${string}`;
  reserveToken: bigint;
  reserveStable: bigint;
  active: boolean;
};

const CHAINS = [
  { id: gravityChain.id, name: 'Gravity' },
  { id: monadChain.id, name: 'Monad' },
];

function PairCard({ row }: { row: PairRow }) {
  const [oracle, setOracle] = useState<number | null>(null);
  const tokenLogo = getQuickSwapTokenLogo(row.chainId, row.token);
  const stableLogo = getQuickSwapTokenLogo(row.chainId, row.stable, 'USDT');

  // Spot price from reserves: stable per token (assuming 18/6 dec normalised loosely)
  const spot = useMemo(() => {
    if (row.reserveToken === 0n) return 0;
    const t = Number(formatUnits(row.reserveToken, 18));
    const s = Number(formatUnits(row.reserveStable, 6));
    return t > 0 ? s / t : 0;
  }, [row]);

  useEffect(() => {
    let cancelled = false;
    getLumioTokenPrice(row.chainId, row.token)
      .then((r) => !cancelled && setOracle(r?.priceUSD ?? null))
      .catch(() => {});
    return () => { cancelled = true; };
  }, [row.chainId, row.token]);

  const tvl = Number(formatUnits(row.reserveStable, 6)) * 2;

  return (
    <Card className="hover:border-primary/40 transition-colors">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex -space-x-2">
              <img src={tokenLogo} alt="" className="h-8 w-8 rounded-full border-2 border-card bg-muted" />
              <img src={stableLogo} alt="" className="h-8 w-8 rounded-full border-2 border-card bg-muted" />
            </div>
            <div>
              <p className="text-sm font-semibold">
                {row.token.slice(0, 6)}…{row.token.slice(-4)}
              </p>
              <p className="text-xs text-muted-foreground">{row.chainName}</p>
            </div>
          </div>
          <Badge variant={row.active ? 'default' : 'outline'} className="text-[10px]">
            {row.active ? 'Active' : 'Paused'}
          </Badge>
        </div>

        <div className="grid grid-cols-3 gap-3 text-center pt-2 border-t border-border/50">
          <div>
            <p className="text-[10px] text-muted-foreground uppercase">Spot</p>
            <p className="text-sm font-bold">${spot.toFixed(spot < 0.01 ? 6 : 4)}</p>
          </div>
          <div>
            <p className="text-[10px] text-muted-foreground uppercase">Oracle</p>
            <p className="text-sm font-bold text-primary">
              {oracle != null ? `$${oracle.toFixed(oracle < 0.01 ? 6 : 4)}` : '—'}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-muted-foreground uppercase">TVL</p>
            <p className="text-sm font-bold">${tvl.toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function ChainPairs({ chainId, chainName }: { chainId: number; chainName: string }) {
  const cfg = getQuickSwapConfigForChain(chainId);
  const enabled = !!cfg?.address;

  const { data, isLoading } = useReadContracts({
    contracts: [
      {
        address: (cfg?.address ?? '0x0000000000000000000000000000000000000000') as `0x${string}`,
        abi: QUICKSWAP_ABI as any,
        chainId,
        functionName: 'getPairsPaginated',
        args: [0n, 50n],
      },
    ],
    query: { enabled, refetchInterval: 30_000 },
  } as any);

  const rows: PairRow[] = useMemo(() => {
    const res = data?.[0]?.result as any;
    if (!res) return [];
    const [pairs, ids] = res as [any[], string[]];
    return pairs.map((p, i) => ({
      chainId,
      chainName,
      pairId: ids[i],
      token: p.token,
      stable: p.stable,
      reserveToken: p.reserveToken,
      reserveStable: p.reserveStable,
      active: p.active,
    }));
  }, [data, chainId, chainName]);

  if (!enabled) return null;
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => <Skeleton key={i} className="h-32" />)}
      </div>
    );
  }
  if (rows.length === 0) {
    return (
      <Card className="p-8 text-center text-sm text-muted-foreground">
        No pairs listed on {chainName} yet.
      </Card>
    );
  }
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {rows.map((r) => <PairCard key={`${r.chainId}-${r.pairId}`} row={r} />)}
    </div>
  );
}

export default function LaunchpadQuickSwap() {
  return (
    <div className="space-y-8">
      <Card className="bg-gradient-to-br from-primary/10 to-transparent border-primary/30">
        <CardContent className="p-6 flex items-start gap-4">
          <div className="h-12 w-12 rounded-xl bg-primary/20 flex items-center justify-center">
            <ArrowLeftRight className="h-6 w-6 text-primary" />
          </div>
          <div className="flex-1">
            <h3 className="text-xl font-bold">QuickSwap</h3>
            <p className="text-sm text-muted-foreground mt-1">
              Curated AMM pairs for launchpad and verified external tokens, traded against USDT/USDC.
              Trading interface launches soon — preview live pairs and prices below.
            </p>
          </div>
          <Badge variant="outline" className="hidden md:inline-flex">
            <ExternalLink className="h-3 w-3 mr-1" /> Beta
          </Badge>
        </CardContent>
      </Card>

      {CHAINS.filter((c) => SUPPORTED_QUICKSWAP_CHAINS.includes(c.id as any)).map((c) => (
        <section key={c.id} className="space-y-3">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            {c.name} <span className="text-xs text-muted-foreground">Pairs</span>
          </h3>
          <ChainPairs chainId={c.id} chainName={c.name} />
        </section>
      ))}
    </div>
  );
}
