import { useState, useMemo, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Search,
  TrendingUp,
  TrendingDown,
  Flame,
  Clock,
  Zap,
  BarChart3,
  ArrowUpDown,
  ExternalLink,
  Copy,
  ChevronDown,
  ChevronUp,
  Activity,
  DollarSign,
  Layers,
  ArrowLeftRight,
  X,
} from "lucide-react";
import {
  useDegenTokens,
  useDegenDexStats,
  useDegenTrades,
  type DegenToken,
  type TokenCategory,
} from "@/hooks/useDegenTokens";
import { DegenPriceChart, PriceSparkline } from "@/components/launchpad/DegenPriceChart";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

// ── Helpers ──────────────────────────────────────────────────────

function formatUsd(value: number): string {
  if (value >= 1_000_000) return "$" + (value / 1_000_000).toFixed(2) + "M";
  if (value >= 1_000) return "$" + (value / 1_000).toFixed(2) + "K";
  if (value < 0.001) return "<$0.001";
  return "$" + value.toFixed(2);
}

function formatG(value: number): string {
  if (value >= 1_000_000) return (value / 1_000_000).toFixed(2) + "M G";
  if (value >= 1_000) return (value / 1_000).toFixed(2) + "K G";
  if (value < 0.0001) return value.toExponential(2) + " G";
  return value.toFixed(4) + " G";
}

function formatPrice(value: number): string {
  if (value >= 1) return "$" + value.toFixed(2);
  if (value >= 0.01) return "$" + value.toFixed(4);
  if (value >= 0.0001) return "$" + value.toFixed(6);
  if (value > 0) return "$" + value.toExponential(2);
  return "$0.00";
}

function formatChange(pct: number): string {
  return (pct >= 0 ? "+" : "") + pct.toFixed(2) + "%";
}

function shortenAddress(addr: string): string {
  if (!addr || addr.length < 10) return addr;
  return addr.slice(0, 6) + "..." + addr.slice(-4);
}

function timeSince(dateStr: string): string {
  const seconds = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (seconds < 60) return seconds + "s ago";
  if (seconds < 3600) return Math.floor(seconds / 60) + "m ago";
  if (seconds < 86400) return Math.floor(seconds / 3600) + "h ago";
  return Math.floor(seconds / 86400) + "d ago";
}

// ── Change Badge ─────────────────────────────────────────────────

function ChangeBadge({ value, className }: { value: number; className?: string }) {
  if (value === 0)
    return (
      <span className={cn("text-muted-foreground text-xs font-mono", className)}>0.00%</span>
    );
  const positive = value > 0;
  return (
    <Badge
      variant={positive ? "default" : "destructive"}
      className={cn("text-xs font-mono tabular-nums gap-0.5", className)}
    >
      {positive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
      {formatChange(value)}
    </Badge>
  );
}

// ── Stats Bar ────────────────────────────────────────────────────

function DexStatsBar() {
  const { stats, isLoading } = useDegenDexStats();

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="p-3">
              <div className="h-4 w-16 bg-muted animate-pulse rounded mb-1" />
              <div className="h-6 w-24 bg-muted animate-pulse rounded" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const items = [
    { label: "Total Pools", value: stats.totalPools.toString(), icon: Layers },
    { label: "TVL", value: formatUsd(stats.tvlUsd), icon: DollarSign },
    { label: "24h Volume", value: formatUsd(stats.volume24hUsd), icon: BarChart3 },
    { label: "24h Trades", value: stats.trades24h.toLocaleString(), icon: ArrowLeftRight },
    { label: "Total Trades", value: stats.tradesTotal.toLocaleString(), icon: Activity },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
      {items.map((item) => (
        <Card key={item.label}>
          <CardContent className="p-3">
            <div className="flex items-center gap-1.5 text-muted-foreground text-xs mb-0.5">
              <item.icon className="h-3.5 w-3.5" />
              {item.label}
            </div>
            <p className="text-lg font-bold tabular-nums">{item.value}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

// ── Token Row ────────────────────────────────────────────────────

interface TokenRowProps {
  token: DegenToken;
  rank: number;
  isExpanded: boolean;
  onToggle: () => void;
  onSwap: (address: string) => void;
}

function TokenRow({ token, rank, isExpanded, onToggle, onSwap }: TokenRowProps) {
  const { toast } = useToast();

  const copyAddress = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      navigator.clipboard.writeText(token.address);
      toast({ title: "Copied", description: "Token address copied to clipboard" });
    },
    [token.address, toast]
  );

  return (
    <>
      <TableRow
        className={cn(
          "cursor-pointer transition-colors hover:bg-accent/50",
          isExpanded && "bg-accent/30"
        )}
        onClick={onToggle}
      >
        {/* Rank */}
        <TableCell className="w-10 text-center text-muted-foreground font-mono text-xs">
          {rank}
        </TableCell>

        {/* Token Info */}
        <TableCell>
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-full bg-gradient-to-br from-primary/20 to-primary/40 flex items-center justify-center text-xs font-bold shrink-0 overflow-hidden">
              {token.logo ? (
                <img
                  src={token.logo}
                  alt={token.symbol}
                  className="h-full w-full object-cover"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = "none";
                  }}
                />
              ) : (
                token.symbol.slice(0, 2).toUpperCase()
              )}
            </div>
            <div className="min-w-0">
              <div className="font-medium text-sm truncate">{token.name}</div>
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <span className="font-mono">{token.symbol}</span>
                <button
                  onClick={copyAddress}
                  className="hover:text-foreground transition-colors"
                  title="Copy address"
                >
                  <Copy className="h-3 w-3" />
                </button>
              </div>
            </div>
          </div>
        </TableCell>

        {/* Price */}
        <TableCell className="text-right tabular-nums font-medium text-sm">
          <div>{formatPrice(token.priceUsd)}</div>
          <div className="text-xs text-muted-foreground">{formatG(token.priceG)}</div>
        </TableCell>

        {/* 1h Change */}
        <TableCell className="text-right hidden md:table-cell">
          <ChangeBadge value={token.change1h} />
        </TableCell>

        {/* 24h Change */}
        <TableCell className="text-right">
          <ChangeBadge value={token.change24h} />
        </TableCell>

        {/* Volume */}
        <TableCell className="text-right hidden lg:table-cell tabular-nums text-sm">
          <div>{formatUsd(token.volume24hUsd)}</div>
          <div className="text-xs text-muted-foreground">{formatG(token.volume24hG)}</div>
        </TableCell>

        {/* Liquidity */}
        <TableCell className="text-right hidden xl:table-cell tabular-nums text-sm">
          {formatUsd(token.liquidityUsd)}
        </TableCell>

        {/* Market Cap */}
        <TableCell className="text-right hidden xl:table-cell tabular-nums text-sm">
          {formatUsd(token.marketCapUsd)}
        </TableCell>

        {/* Actions */}
        <TableCell className="text-right w-16">
          <div className="flex items-center justify-end gap-1">
            <Button
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-xs"
              onClick={(e) => {
                e.stopPropagation();
                onSwap(token.address);
              }}
            >
              Swap
            </Button>
            {isExpanded ? (
              <ChevronUp className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            )}
          </div>
        </TableCell>
      </TableRow>

      {/* Expanded Detail */}
      {isExpanded && (
        <TableRow>
          <TableCell colSpan={9} className="p-0 bg-accent/10">
            <ExpandedTokenDetail token={token} onSwap={onSwap} />
          </TableCell>
        </TableRow>
      )}
    </>
  );
}

// ── Expanded Token Detail ────────────────────────────────────────

function ExpandedTokenDetail({
  token,
  onSwap,
}: {
  token: DegenToken;
  onSwap: (address: string) => void;
}) {
  const { trades, isLoading: tradesLoading } = useDegenTrades(token.address, 10);

  return (
    <div className="p-4 space-y-4">
      {/* Chart */}
      <DegenPriceChart tokenAddress={token.address} tokenSymbol={token.symbol} />

      <div className="grid md:grid-cols-2 gap-4">
        {/* Token Details */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Token Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Contract</span>
              <a
                href={`https://explorer.gravity.xyz/token/${token.address}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-xs hover:text-primary flex items-center gap-1"
              >
                {shortenAddress(token.address)}
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Price (USD)</span>
              <span className="font-mono">{formatPrice(token.priceUsd)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Price (G)</span>
              <span className="font-mono">{formatG(token.priceG)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Market Cap</span>
              <span className="font-mono">{formatUsd(token.marketCapUsd)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Liquidity</span>
              <span className="font-mono">{formatUsd(token.liquidityUsd)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total Trades</span>
              <span className="font-mono">{token.tradeCount.toLocaleString()}</span>
            </div>
            {token.creator && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Creator</span>
                <a
                  href={`https://explorer.gravity.xyz/address/${token.creator}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-xs hover:text-primary flex items-center gap-1"
                >
                  {shortenAddress(token.creator)}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-muted-foreground">Created</span>
              <span className="text-xs">{timeSince(token.createdAt)}</span>
            </div>
            <div className="pt-2">
              <Button
                className="w-full"
                size="sm"
                onClick={() => onSwap(token.address)}
              >
                <ArrowLeftRight className="h-4 w-4 mr-1.5" />
                Trade {token.symbol}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Recent Trades */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Recent Trades</CardTitle>
          </CardHeader>
          <CardContent>
            {tradesLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="h-6 bg-muted animate-pulse rounded" />
                ))}
              </div>
            ) : trades.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">No trades yet</p>
            ) : (
              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {trades.map((trade) => (
                  <div
                    key={trade.id}
                    className="flex items-center justify-between text-xs py-1 border-b border-border/40 last:border-0"
                  >
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={trade.type === "buy" ? "default" : "destructive"}
                        className="text-[10px] h-4 px-1.5"
                      >
                        {trade.type.toUpperCase()}
                      </Badge>
                      <span className="font-mono text-muted-foreground">
                        {shortenAddress(trade.trader)}
                      </span>
                    </div>
                    <div className="text-right">
                      <div className="font-mono">{formatPrice(trade.priceUsd)}</div>
                      <div className="text-muted-foreground">{timeSince(trade.timestamp)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// ── Loading Skeleton ─────────────────────────────────────────────

function TokenTableSkeleton() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="flex gap-3 items-center py-3 px-2">
          <div className="w-6 h-4 bg-muted animate-pulse rounded" />
          <div className="h-8 w-8 bg-muted animate-pulse rounded-full" />
          <div className="flex-1 space-y-1">
            <div className="h-4 w-24 bg-muted animate-pulse rounded" />
            <div className="h-3 w-16 bg-muted animate-pulse rounded" />
          </div>
          <div className="h-4 w-16 bg-muted animate-pulse rounded" />
          <div className="h-5 w-14 bg-muted animate-pulse rounded" />
          <div className="h-4 w-16 bg-muted animate-pulse rounded hidden md:block" />
        </div>
      ))}
    </div>
  );
}

// ── Empty State ──────────────────────────────────────────────────

function EmptyState({ category }: { category: TokenCategory }) {
  const messages: Record<TokenCategory, { title: string; desc: string }> = {
    all: { title: "No tokens listed yet", desc: "Be the first to create a token on Lumio Swap!" },
    gainers: { title: "No gainers right now", desc: "All tokens are crab-walking or down today" },
    losers: { title: "No losers today", desc: "Everything is pumping!" },
    hot: { title: "No hot tokens", desc: "Trading volume is quiet right now" },
    new: { title: "No new tokens", desc: "No tokens have been created recently" },
    memes: { title: "No meme tokens found", desc: "Time to launch one!" },
  };

  const { title, desc } = messages[category];

  return (
    <div className="text-center py-16">
      <Zap className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
      <h3 className="font-semibold text-lg">{title}</h3>
      <p className="text-muted-foreground text-sm mt-1">{desc}</p>
    </div>
  );
}

// ── Main Component ───────────────────────────────────────────────

interface DegenTokenExplorerProps {
  onNavigateToSwap?: (tokenAddress?: string) => void;
}

export function DegenTokenExplorer({ onNavigateToSwap }: DegenTokenExplorerProps) {
  const [category, setCategory] = useState<TokenCategory>("all");
  const [search, setSearch] = useState("");
  const [expandedToken, setExpandedToken] = useState<string | null>(null);

  const { tokens, isLoading, gPriceUsd } = useDegenTokens({
    category,
    search,
    limit: 200,
  });

  const handleSwap = useCallback(
    (address: string) => {
      onNavigateToSwap?.(address);
    },
    [onNavigateToSwap]
  );

  const handleToggleExpand = useCallback((address: string) => {
    setExpandedToken((prev) => (prev === address ? null : address));
  }, []);

  const categories: { value: TokenCategory; label: string; icon: React.ReactNode }[] = [
    { value: "all", label: "All Tokens", icon: <Layers className="h-3.5 w-3.5" /> },
    { value: "hot", label: "Hot", icon: <Flame className="h-3.5 w-3.5" /> },
    { value: "gainers", label: "Gainers", icon: <TrendingUp className="h-3.5 w-3.5" /> },
    { value: "losers", label: "Losers", icon: <TrendingDown className="h-3.5 w-3.5" /> },
    { value: "new", label: "New", icon: <Clock className="h-3.5 w-3.5" /> },
    { value: "memes", label: "Memes", icon: <Zap className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Activity className="h-6 w-6 text-primary" />
            Token Explorer
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Discover tokens on Lumio Swap
            {gPriceUsd ? (
              <span className="ml-2 text-xs">
                G = {formatPrice(gPriceUsd)}
              </span>
            ) : null}
          </p>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name, symbol, or address..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-9"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Global Stats */}
      <DexStatsBar />

      {/* Category Tabs */}
      <Tabs value={category} onValueChange={(v) => setCategory(v as TokenCategory)}>
        <TabsList className="grid grid-cols-3 sm:grid-cols-6 h-auto gap-1 bg-transparent p-0">
          {categories.map((cat) => (
            <TabsTrigger
              key={cat.value}
              value={cat.value}
              className="flex items-center gap-1.5 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground text-xs"
            >
              {cat.icon}
              {cat.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {categories.map((cat) => (
          <TabsContent key={cat.value} value={cat.value} className="mt-4">
            {isLoading ? (
              <Card>
                <CardContent className="p-4">
                  <TokenTableSkeleton />
                </CardContent>
              </Card>
            ) : tokens.length === 0 ? (
              <Card>
                <CardContent>
                  <EmptyState category={cat.value} />
                </CardContent>
              </Card>
            ) : (
              <Card className="overflow-hidden">
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="hover:bg-transparent">
                          <TableHead className="w-10 text-center">#</TableHead>
                          <TableHead>Token</TableHead>
                          <TableHead className="text-right">Price</TableHead>
                          <TableHead className="text-right hidden md:table-cell">1h</TableHead>
                          <TableHead className="text-right">24h</TableHead>
                          <TableHead className="text-right hidden lg:table-cell">
                            Volume (24h)
                          </TableHead>
                          <TableHead className="text-right hidden xl:table-cell">
                            Liquidity
                          </TableHead>
                          <TableHead className="text-right hidden xl:table-cell">
                            Market Cap
                          </TableHead>
                          <TableHead className="text-right w-16" />
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {tokens.map((token, idx) => (
                          <TokenRow
                            key={token.address}
                            token={token}
                            rank={idx + 1}
                            isExpanded={expandedToken === token.address}
                            onToggle={() => handleToggleExpand(token.address)}
                            onSwap={handleSwap}
                          />
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        ))}
      </Tabs>

      {/* API Notice */}
      <Card className="bg-muted/30">
        <CardContent className="p-3 flex items-center gap-3 text-xs text-muted-foreground">
          <Zap className="h-4 w-4 shrink-0" />
          <span>
            Lumio DEX data available via public API at{" "}
            <code className="bg-background px-1 py-0.5 rounded text-[10px]">
              /functions/v1/degen-swap-api?action=tokens
            </code>{" "}
            — use Lumio as your data source for DeFi integrations.
          </span>
        </CardContent>
      </Card>
    </div>
  );
}
